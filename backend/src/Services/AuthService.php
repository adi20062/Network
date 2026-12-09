<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\Request;
use PDO;

/**
 * Handles password hashing (Argon2id/Default), RBAC resolution, tokens, and remember-me lifecycle.
 */
final class AuthService
{
    public const REMEMBER_COOKIE = 'NPE_REMEMBER';
    public const REMEMBER_DAYS = 30;

    public static function hashPassword(string $password): string
    {
        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT;
        return password_hash($password, $algo);
    }

    public static function validatePasswordStrength(string $password): ?string
    {
        if (mb_strlen($password) < 8) {
            return 'Password must be at least 8 characters long.';
        }
        if (!preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/[0-9]/', $password)) {
            return 'Password must include uppercase, lowercase, and at least one number.';
        }
        return null;
    }

    public static function getUserWithRbac(int $userId): ?array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, uuid, full_name, username, email, pending_email, avatar_url, bio, status, account_status,
                    email_verified_at, last_login_at, password_changed_at, two_factor_enabled, auth_provider,
                    (password_hash IS NOT NULL AND password_hash != "") AS has_password,
                    (google_sub IS NOT NULL AND google_sub != "") AS google_linked,
                    created_at
             FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $userId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user) {
            return null;
        }

        $roleStmt = $pdo->prepare(
            'SELECT r.id, r.name, r.display_name, r.hierarchy_level
             FROM roles r
             INNER JOIN user_roles ur ON ur.role_id = r.id
             WHERE ur.user_id = :uid
             ORDER BY r.hierarchy_level DESC'
        );
        $roleStmt->execute(['uid' => $userId]);
        $roleRows = $roleStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $roles = array_map(static fn ($r) => $r['name'], $roleRows);
        $maxLevel = !empty($roleRows) ? (int) $roleRows[0]['hierarchy_level'] : 0;

        $permStmt = $pdo->prepare(
            'SELECT DISTINCT p.name
             FROM permissions p
             INNER JOIN role_permissions rp ON rp.permission_id = p.id
             INNER JOIN user_roles ur ON ur.role_id = rp.role_id
             WHERE ur.user_id = :uid'
        );
        $permStmt->execute(['uid' => $userId]);
        $permissions = $permStmt->fetchAll(PDO::FETCH_COLUMN) ?: [];

        $user['id'] = (int) $user['id'];
        $user['two_factor_enabled'] = (bool) $user['two_factor_enabled'];
        $user['has_password'] = (bool) ($user['has_password'] ?? true);
        $user['google_linked'] = (bool) ($user['google_linked'] ?? false);
        $user['roles'] = $roles;
        $user['role_details'] = $roleRows;
        $user['permissions'] = $permissions;
        $user['hierarchy_level'] = $maxLevel;
        $user['is_super_admin'] = in_array('super_admin', $roles, true);
        $user['is_admin'] = in_array('admin', $roles, true) || $user['is_super_admin'];

        return $user;
    }

    public static function getAdminSettingBool(string $key, bool $default = false): bool
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT setting_value FROM admin_settings WHERE setting_key = :k LIMIT 1');
        $stmt->execute(['k' => $key]);
        $val = $stmt->fetchColumn();
        if ($val === false) {
            return $default;
        }
        return filter_var($val, FILTER_VALIDATE_BOOLEAN);
    }

    public static function generateUuidV4(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }

    public static function createVerificationToken(int $userId, string $targetEmail): string
    {
        $rawToken = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $rawToken);
        $pdo = Database::connection();

        $pdo->prepare('UPDATE email_verification_tokens SET verified_at = NOW() WHERE user_id = :uid AND verified_at IS NULL')
            ->execute(['uid' => $userId]);

        $stmt = $pdo->prepare(
            'INSERT INTO email_verification_tokens (user_id, target_email, token_hash, expires_at)
             VALUES (:uid, :email, :hash, DATE_ADD(NOW(), INTERVAL 24 HOUR))'
        );
        $stmt->execute(['uid' => $userId, 'email' => $targetEmail, 'hash' => $tokenHash]);

        return $rawToken;
    }

    public static function createPasswordResetToken(int $userId): string
    {
        $rawToken = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $rawToken);
        $pdo = Database::connection();

        $pdo->prepare('UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = :uid AND used_at IS NULL')
            ->execute(['uid' => $userId]);

        $stmt = $pdo->prepare(
            'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
             VALUES (:uid, :hash, DATE_ADD(NOW(), INTERVAL 15 MINUTE))'
        );
        $stmt->execute(['uid' => $userId, 'hash' => $tokenHash]);

        return $rawToken;
    }

    public static function createAccountRecoveryToken(int $userId, string $email, Request $request): string
    {
        $rawToken = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $rawToken);
        $pdo = Database::connection();

        $pdo->prepare("UPDATE account_recovery_requests SET status = 'expired' WHERE user_id = :uid AND status = 'pending'")
            ->execute(['uid' => $userId]);

        $stmt = $pdo->prepare(
            'INSERT INTO account_recovery_requests (user_id, email, token_hash, status, ip_address, expires_at)
             VALUES (:uid, :email, :hash, "pending", :ip, DATE_ADD(NOW(), INTERVAL 1 HOUR))'
        );
        $stmt->execute([
            'uid' => $userId,
            'email' => $email,
            'hash' => $tokenHash,
            'ip' => $request->ip(),
        ]);

        return $rawToken;
    }

    public static function issueRememberToken(int $userId, Request $request, array $sessionConfig): void
    {
        $selector = bin2hex(random_bytes(12)); // 24 hex chars
        $validator = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $validator);

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO remember_tokens (user_id, selector, token_hash, user_agent, ip_address, expires_at)
             VALUES (:uid, :sel, :hash, :ua, :ip, DATE_ADD(NOW(), INTERVAL :days DAY))'
        );
        $stmt->execute([
            'uid' => $userId,
            'sel' => $selector,
            'hash' => $tokenHash,
            'ua' => $request->userAgent(),
            'ip' => $request->ip(),
            'days' => self::REMEMBER_DAYS,
        ]);

        self::setRememberCookie("{$selector}.{$validator}", time() + (self::REMEMBER_DAYS * 86400), $sessionConfig);
    }

    public static function consumeAndRotateRememberCookie(Request $request, array $sessionConfig): ?int
    {
        $rawCookie = $_COOKIE[self::REMEMBER_COOKIE] ?? '';
        if (!is_string($rawCookie) || !str_contains($rawCookie, '.')) {
            return null;
        }
        [$selector, $validator] = explode('.', $rawCookie, 2);
        if (!preg_match('/^[a-f0-9]{24}$/', $selector) || !preg_match('/^[a-f0-9]{64}$/', $validator)) {
            self::clearRememberCookie($sessionConfig);
            return null;
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, user_id, token_hash FROM remember_tokens
             WHERE selector = :sel AND revoked_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute(['sel' => $selector]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            self::clearRememberCookie($sessionConfig);
            return null;
        }

        $userId = (int) $row['user_id'];
        if (!hash_equals((string) $row['token_hash'], hash('sha256', $validator))) {
            // Possible token theft/replay: revoke ALL remember tokens for this user!
            self::revokeAllRememberTokens($userId);
            self::clearRememberCookie($sessionConfig);
            AuditService::recordSecurityEvent($userId, 'auth.remember_token_mismatch', 'critical', 'Possible remember-me token theft detected; revoked all persistent tokens.', $request);
            return null;
        }

        // Rotate validator cleanly on every use
        $newValidator = bin2hex(random_bytes(32));
        $upd = $pdo->prepare('UPDATE remember_tokens SET token_hash = :hash, ip_address = :ip WHERE id = :id');
        $upd->execute([
            'hash' => hash('sha256', $newValidator),
            'ip' => $request->ip(),
            'id' => $row['id'],
        ]);

        self::setRememberCookie("{$selector}.{$newValidator}", time() + (self::REMEMBER_DAYS * 86400), $sessionConfig);
        return $userId;
    }

    public static function revokeAllRememberTokens(int $userId): void
    {
        $pdo = Database::connection();
        $pdo->prepare('UPDATE remember_tokens SET revoked_at = NOW() WHERE user_id = :uid AND revoked_at IS NULL')
            ->execute(['uid' => $userId]);
    }

    public static function clearRememberCookie(array $sessionConfig): void
    {
        if (isset($_COOKIE[self::REMEMBER_COOKIE])) {
            self::setRememberCookie('', time() - 42000, $sessionConfig);
            unset($_COOKIE[self::REMEMBER_COOKIE]);
        }
    }

    private static function setRememberCookie(string $value, int $expires, array $sessionConfig): void
    {
        if (headers_sent()) {
            return;
        }
        setcookie(self::REMEMBER_COOKIE, $value, [
            'expires' => $expires,
            'path' => '/',
            'domain' => '',
            'secure' => (bool) ($sessionConfig['secure'] ?? false),
            'httponly' => true,
            'samesite' => (string) ($sessionConfig['samesite'] ?? 'Lax'),
        ]);
    }

    public static function parseUserAgent(string $ua): array
    {
        $browser = 'Unknown Browser';
        if (str_contains($ua, 'Edg/')) $browser = 'Microsoft Edge';
        elseif (str_contains($ua, 'Chrome/')) $browser = 'Google Chrome';
        elseif (str_contains($ua, 'Firefox/')) $browser = 'Mozilla Firefox';
        elseif (str_contains($ua, 'Safari/')) $browser = 'Apple Safari';
        elseif (str_contains($ua, 'curl/')) $browser = 'cURL CLI';

        $os = 'Unknown OS';
        if (str_contains($ua, 'Windows')) $os = 'Windows';
        elseif (str_contains($ua, 'Mac OS')) $os = 'macOS';
        elseif (str_contains($ua, 'Android')) $os = 'Android';
        elseif (str_contains($ua, 'iPhone') || str_contains($ua, 'iPad')) $os = 'iOS';
        elseif (str_contains($ua, 'Linux')) $os = 'Linux';

        return [
            'browser' => $browser,
            'os' => $os,
            'device_label' => "{$browser} on {$os}",
        ];
    }
}
