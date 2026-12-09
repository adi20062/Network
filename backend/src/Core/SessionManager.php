<?php

declare(strict_types=1);

namespace App\Core;

use App\Services\AuditService;
use App\Services\AuthService;
use PDO;

/**
 * Hardened PHP session manager synchronized with user_sessions table, idle timeout, and CSRF token lifecycle.
 */
final class SessionManager
{
    private static array $config = [];

    public static function start(array $sessionConfig): void
    {
        self::$config = $sessionConfig;
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.cookie_httponly', '1');

        $isSecure = (bool) ($sessionConfig['secure'] ?? false) || Request::isHttps();
        session_name($sessionConfig['name'] ?? 'NETPROTOCOL_SID');
        session_set_cookie_params([
            'lifetime' => (int) ($sessionConfig['lifetime'] ?? 86400),
            'path' => '/',
            'domain' => '',
            'secure' => $isSecure,
            'httponly' => true,
            'samesite' => (string) ($sessionConfig['samesite'] ?? 'Lax'),
        ]);

        session_start();
    }

    public static function config(): array
    {
        return self::$config;
    }

    public static function csrfToken(): string
    {
        if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf_token'];
    }

    public static function rotateCsrfToken(): string
    {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        return $_SESSION['csrf_token'];
    }

    public static function createUserSession(int $userId, Request $request, int $lifetimeSeconds = 86400): void
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            self::start(self::$config);
        }
        session_regenerate_id(true);
        self::rotateCsrfToken();
        $sid = session_id();

        $_SESSION['user_id'] = $userId;
        $_SESSION['authenticated_at'] = time();
        $_SESSION['last_activity'] = time();
        unset($_SESSION['pending_2fa_user_id'], $_SESSION['pending_2fa_remember']);

        $device = AuditService::touchUserDevice($userId, $request);

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO user_sessions (session_id, user_id, ip_address, user_agent, device_label, browser_name, os_name, is_active, last_activity_at, expires_at, revoked_at)
             VALUES (:sid, :uid, :ip, :ua, :dlabel, :bname, :osname, 1, NOW(), DATE_ADD(NOW(), INTERVAL :ttl SECOND), NULL)
             ON DUPLICATE KEY UPDATE
               user_id = VALUES(user_id),
               ip_address = VALUES(ip_address),
               user_agent = VALUES(user_agent),
               device_label = VALUES(device_label),
               browser_name = VALUES(browser_name),
               os_name = VALUES(os_name),
               is_active = 1,
               revoked_at = NULL,
               last_activity_at = NOW(),
               expires_at = VALUES(expires_at)'
        );
        $stmt->execute([
            'sid' => $sid,
            'uid' => $userId,
            'ip' => $request->ip(),
            'ua' => $request->userAgent(),
            'dlabel' => $device['device_label'],
            'bname' => $device['browser'],
            'osname' => $device['os'],
            'ttl' => $lifetimeSeconds,
        ]);
    }

    public static function touchCurrentSession(): void
    {
        $sid = session_id();
        if ($sid === '' || empty($_SESSION['user_id'])) {
            return;
        }

        $_SESSION['last_activity'] = time();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE user_sessions SET last_activity_at = NOW() WHERE session_id = :sid AND is_active = 1'
        );
        $stmt->execute(['sid' => $sid]);
    }

    public static function isSessionValidInDb(int $userId): bool
    {
        $sid = session_id();
        if ($sid === '') {
            return false;
        }

        $idleTimeout = (int) (self::$config['idle_timeout'] ?? 1800);
        $absLifetime = (int) (self::$config['lifetime'] ?? 86400);
        $now = time();

        if (!empty($_SESSION['last_activity']) && ($now - (int) $_SESSION['last_activity']) > $idleTimeout) {
            return false;
        }
        if (!empty($_SESSION['authenticated_at']) && ($now - (int) $_SESSION['authenticated_at']) > $absLifetime) {
            return false;
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id FROM user_sessions
             WHERE session_id = :sid AND user_id = :uid AND is_active = 1 AND revoked_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute(['sid' => $sid, 'uid' => $userId]);
        return (bool) $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public static function listUserSessions(int $userId): array
    {
        $currentSid = session_id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, session_id, ip_address, device_label, browser_name, os_name, is_active, last_activity_at, expires_at, created_at
             FROM user_sessions
             WHERE user_id = :uid AND is_active = 1 AND revoked_at IS NULL AND expires_at > NOW()
             ORDER BY last_activity_at DESC'
        );
        $stmt->execute(['uid' => $userId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $out = [];
        foreach ($rows as $row) {
            // Never expose raw session_id to frontend!
            $out[] = [
                'id' => (int) $row['id'],
                'ip_address' => $row['ip_address'],
                'device_label' => $row['device_label'] ?: 'Web Browser',
                'browser_name' => $row['browser_name'] ?: 'Unknown',
                'os_name' => $row['os_name'] ?: 'Unknown',
                'is_current' => hash_equals($currentSid, (string) $row['session_id']),
                'last_activity_at' => $row['last_activity_at'],
                'expires_at' => $row['expires_at'],
                'created_at' => $row['created_at'],
            ];
        }
        return $out;
    }

    public static function revokeSessionById(int $sessionRowId, int $userId): bool
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE user_sessions SET is_active = 0, revoked_at = NOW() WHERE id = :id AND user_id = :uid AND is_active = 1'
        );
        $stmt->execute(['id' => $sessionRowId, 'uid' => $userId]);
        return $stmt->rowCount() > 0;
    }

    public static function revokeOtherSessions(int $userId): int
    {
        $currentSid = session_id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE user_sessions SET is_active = 0, revoked_at = NOW() WHERE user_id = :uid AND session_id != :sid AND is_active = 1'
        );
        $stmt->execute(['uid' => $userId, 'sid' => $currentSid]);
        AuthService::revokeAllRememberTokens($userId);
        return $stmt->rowCount();
    }

    public static function revokeAllUserSessions(int $userId): void
    {
        $pdo = Database::connection();
        $pdo->prepare('UPDATE user_sessions SET is_active = 0, revoked_at = NOW() WHERE user_id = :uid AND is_active = 1')
            ->execute(['uid' => $userId]);
        AuthService::revokeAllRememberTokens($userId);
    }

    public static function destroy(): void
    {
        $sid = session_id();
        if ($sid !== '') {
            try {
                $pdo = Database::connection();
                $stmt = $pdo->prepare('UPDATE user_sessions SET is_active = 0, revoked_at = NOW() WHERE session_id = :sid');
                $stmt->execute(['sid' => $sid]);
            } catch (\Throwable) {
            }
        }

        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(
                session_name(),
                '',
                time() - 42000,
                $params['path'],
                $params['domain'],
                (bool) $params['secure'],
                (bool) $params['httponly']
            );
        }
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }
    }
}
