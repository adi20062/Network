<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * Strict Pending Registration & OTP Verification Service (Part 20.1).
 * Unverified registrations live exclusively in `pending_registrations` and
 * NEVER touch the main `users` table until cryptographic OTP verification succeeds.
 */
final class PendingRegistrationService
{
    public const EXPIRY_MINUTES = 10;
    public const MAX_ATTEMPTS = 5;
    public const RESEND_COOLDOWN_SECONDS = 60;
    public const MAX_RESENDS_PER_HOUR = 5;
    public const ABANDONED_GRACE_SECONDS = 86400; // 24 hours past OTP expiry before auto-purge

    public static function normalizeEmail(string $email): string
    {
        return strtolower(trim($email));
    }

    public static function hashOtp(string $normalizedEmail, string $otp, string $appKey): string
    {
        $pepper = $appKey !== '' ? $appKey : 'npe_otp_fallback_key';
        return hash_hmac('sha256', "pending_reg|{$normalizedEmail}|{$otp}", $pepper);
    }

    public static function generateOtp(): string
    {
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }

    /**
     * Deletes expired temporary registration records without ever touching `users`
     * or accepting untrusted user filters.
     */
    public static function cleanupExpired(int $graceSeconds = self::ABANDONED_GRACE_SECONDS): int
    {
        $pdo = Database::connection();
        $safeGrace = max(0, $graceSeconds);

        if ($safeGrace === 0) {
            $stmt = $pdo->prepare('DELETE FROM pending_registrations WHERE expires_at <= NOW()');
            $stmt->execute();
            return $stmt->rowCount();
        }

        $stmt = $pdo->prepare(
            'DELETE FROM pending_registrations WHERE expires_at <= DATE_SUB(NOW(), INTERVAL :grace SECOND)'
        );
        $stmt->bindValue(':grace', $safeGrace, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->rowCount();
    }

    /**
     * Deletes a specific pending registration (used internally when initial SMTP dispatch fails).
     */
    public static function deleteByEmail(string $email): void
    {
        $normEmail = self::normalizeEmail($email);
        if ($normEmail === '') {
            return;
        }
        $pdo = Database::connection();
        $pdo->prepare('DELETE FROM pending_registrations WHERE normalized_email = :email')
            ->execute(['email' => $normEmail]);
    }

    public static function getCooldownRemaining(string $email): int
    {
        $normEmail = self::normalizeEmail($email);
        if ($normEmail === '') {
            return 0;
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT TIMESTAMPDIFF(SECOND, last_sent_at, NOW()) AS secs_ago
             FROM pending_registrations
             WHERE normalized_email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => $normEmail]);
        $secsAgo = $stmt->fetchColumn();
        if ($secsAgo === false) {
            return 0;
        }
        return max(0, self::RESEND_COOLDOWN_SECONDS - (int) $secsAgo);
    }

    public static function findByEmail(string $email): ?array
    {
        $normEmail = self::normalizeEmail($email);
        if ($normEmail === '') {
            return null;
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, name, username, normalized_email, password_hash, expires_at, attempts, max_attempts,
                    resend_count, resend_window_start, last_sent_at, created_at,
                    (expires_at <= NOW()) AS is_expired,
                    TIMESTAMPDIFF(SECOND, last_sent_at, NOW()) AS secs_ago
             FROM pending_registrations
             WHERE normalized_email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => $normEmail]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /**
     * Stores a pending registration in `pending_registrations` ONLY (never inserts into `users`).
     * Enforces uniqueness against verified `users` and active `pending_registrations`.
     */
    public static function createOrRefresh(
        string $name,
        string $username,
        string $email,
        string $passwordHash,
        string $appKey
    ): array {
        self::cleanupExpired(self::ABANDONED_GRACE_SECONDS);

        $pdo = Database::connection();
        $normEmail = self::normalizeEmail($email);
        $cleanName = trim(strip_tags($name));
        $cleanUsername = trim($username);

        $otp = self::generateOtp();
        $otpHash = self::hashOtp($normEmail, $otp, $appKey);

        $pdo->beginTransaction();
        try {
            // 1. Verify email & username do not exist in verified `users`
            $uStmt = $pdo->prepare(
                'SELECT email, username FROM users
                 WHERE normalized_email = :email OR LOWER(username) = LOWER(:uname)
                 LIMIT 1 FOR UPDATE'
            );
            $uStmt->execute(['email' => $normEmail, 'uname' => $cleanUsername]);
            if ($existingUser = $uStmt->fetch(PDO::FETCH_ASSOC)) {
                $pdo->rollBack();
                $dupErrors = [];
                if (self::normalizeEmail((string) $existingUser['email']) === $normEmail) {
                    $dupErrors['email'][] = 'Email address is already registered.';
                }
                if (strtolower((string) $existingUser['username']) === strtolower($cleanUsername)) {
                    $dupErrors['username'][] = 'Username is already taken.';
                }
                return [
                    'ok' => false,
                    'status' => 409,
                    'error' => 'An account with that email or username already exists.',
                    'errors' => $dupErrors,
                ];
            }

            // 2. Check existing pending_registrations (locked row)
            $pStmt = $pdo->prepare(
                'SELECT id, normalized_email, username, resend_count, resend_window_start,
                        (expires_at <= NOW()) AS is_expired,
                        TIMESTAMPDIFF(SECOND, last_sent_at, NOW()) AS secs_ago,
                        (resend_window_start >= DATE_SUB(NOW(), INTERVAL 1 HOUR)) AS within_hour
                 FROM pending_registrations
                 WHERE normalized_email = :email OR LOWER(username) = LOWER(:uname)
                 LIMIT 1 FOR UPDATE'
            );
            $pStmt->execute(['email' => $normEmail, 'uname' => $cleanUsername]);
            $existingPending = $pStmt->fetch(PDO::FETCH_ASSOC);

            if ($existingPending) {
                if ((string) $existingPending['normalized_email'] !== $normEmail) {
                    // Different email holds this username
                    if (empty($existingPending['is_expired'])) {
                        $pdo->rollBack();
                        return [
                            'ok' => false,
                            'status' => 409,
                            'error' => 'An account with that username has a pending verification.',
                            'errors' => ['username' => ['Username is already taken.']],
                        ];
                    }
                    // Safe to release expired pending username reservation
                    $pdo->prepare('DELETE FROM pending_registrations WHERE id = :id')
                        ->execute(['id' => (int) $existingPending['id']]);
                    $existingPending = false;
                }
            }

            if ($existingPending) {
                if (empty($existingPending['is_expired'])) {
                    $pdo->rollBack();
                    return [
                        'ok' => false,
                        'status' => 409,
                        'error' => 'A pending registration already exists for this email. Please verify your email address.',
                        'errors' => ['email' => ['Verification already pending for this email.'], 'pending_verification' => true],
                    ];
                }

                // Expired pending registration for same email: enforce cooldown & hourly cap, then refresh
                $secsAgo = (int) $existingPending['secs_ago'];
                if ($secsAgo < self::RESEND_COOLDOWN_SECONDS) {
                    $wait = self::RESEND_COOLDOWN_SECONDS - $secsAgo;
                    $pdo->rollBack();
                    return [
                        'ok' => false,
                        'status' => 429,
                        'error' => "Please wait {$wait} seconds before requesting another verification code.",
                        'errors' => ['retry_after' => $wait],
                    ];
                }

                $withinHour = !empty($existingPending['within_hour']);
                $nextCount = $withinHour ? ((int) $existingPending['resend_count'] + 1) : 1;
                if ($withinHour && (int) $existingPending['resend_count'] >= self::MAX_RESENDS_PER_HOUR) {
                    $pdo->rollBack();
                    return [
                        'ok' => false,
                        'status' => 429,
                        'error' => 'Hourly verification code limit reached (5 per hour). Please try again later.',
                        'errors' => ['retry_after' => 3600],
                    ];
                }

                $windowSql = $withinHour ? 'resend_window_start' : 'NOW()';
                $pdo->prepare(
                    "UPDATE pending_registrations
                     SET name = :name,
                         username = :uname,
                         password_hash = :phash,
                         otp_hash = :ohash,
                         expires_at = DATE_ADD(NOW(), INTERVAL :mins MINUTE),
                         attempts = 0,
                         max_attempts = :maxatt,
                         resend_count = :rc,
                         resend_window_start = {$windowSql},
                         last_sent_at = NOW(),
                         terms_accepted_at = NOW()
                     WHERE id = :id"
                )->execute([
                    'name' => $cleanName,
                    'uname' => $cleanUsername,
                    'phash' => $passwordHash,
                    'ohash' => $otpHash,
                    'mins' => self::EXPIRY_MINUTES,
                    'maxatt' => self::MAX_ATTEMPTS,
                    'rc' => $nextCount,
                    'id' => (int) $existingPending['id'],
                ]);
            } else {
                $pdo->prepare(
                    'INSERT INTO pending_registrations
                     (name, username, normalized_email, password_hash, otp_hash, expires_at, attempts, max_attempts, resend_count, resend_window_start, last_sent_at, terms_accepted_at)
                     VALUES
                     (:name, :uname, :email, :phash, :ohash, DATE_ADD(NOW(), INTERVAL :mins MINUTE), 0, :maxatt, 1, NOW(), NOW(), NOW())'
                )->execute([
                    'name' => $cleanName,
                    'uname' => $cleanUsername,
                    'email' => $normEmail,
                    'phash' => $passwordHash,
                    'ohash' => $otpHash,
                    'mins' => self::EXPIRY_MINUTES,
                    'maxatt' => self::MAX_ATTEMPTS,
                ]);
            }

            $pdo->commit();
        } catch (\PDOException $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ((string) $e->getCode() === '23000') {
                return [
                    'ok' => false,
                    'status' => 409,
                    'error' => 'A registration for this email already exists.',
                    'errors' => ['email' => ['Email address already registered or pending verification.']],
                ];
            }
            throw $e;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        return [
            'ok' => true,
            'status' => 201,
            'otp' => $otp,
            'email' => $normEmail,
            'name' => $cleanName,
        ];
    }

    /**
     * Generates a fresh OTP for a pending registration, immediately invalidating any previous OTP hash.
     */
    public static function resendOtp(string $email, string $appKey): array
    {
        self::cleanupExpired(self::ABANDONED_GRACE_SECONDS);

        $pdo = Database::connection();
        $normEmail = self::normalizeEmail($email);

        $pdo->beginTransaction();
        try {
            // Do not disclose or resend if account already promoted to `users`
            $uStmt = $pdo->prepare('SELECT id FROM users WHERE normalized_email = :email LIMIT 1');
            $uStmt->execute(['email' => $normEmail]);
            if ($uStmt->fetchColumn()) {
                $pdo->rollBack();
                return ['ok' => true, 'found' => false, 'otp' => null, 'status' => 200];
            }

            $pStmt = $pdo->prepare(
                'SELECT id, name, normalized_email, resend_count, resend_window_start,
                        TIMESTAMPDIFF(SECOND, last_sent_at, NOW()) AS secs_ago,
                        (resend_window_start >= DATE_SUB(NOW(), INTERVAL 1 HOUR)) AS within_hour
                 FROM pending_registrations
                 WHERE normalized_email = :email
                 LIMIT 1 FOR UPDATE'
            );
            $pStmt->execute(['email' => $normEmail]);
            $row = $pStmt->fetch(PDO::FETCH_ASSOC);

            if (!$row) {
                $pdo->rollBack();
                return ['ok' => true, 'found' => false, 'otp' => null, 'status' => 200];
            }

            $secsAgo = (int) $row['secs_ago'];
            if ($secsAgo < self::RESEND_COOLDOWN_SECONDS) {
                $wait = self::RESEND_COOLDOWN_SECONDS - $secsAgo;
                $pdo->rollBack();
                return [
                    'ok' => false,
                    'found' => true,
                    'otp' => null,
                    'error' => "Please wait {$wait} seconds before requesting another verification code.",
                    'retry_after' => $wait,
                    'status' => 429,
                ];
            }

            $withinHour = !empty($row['within_hour']);
            $nextCount = $withinHour ? ((int) $row['resend_count'] + 1) : 1;
            if ($withinHour && (int) $row['resend_count'] >= self::MAX_RESENDS_PER_HOUR) {
                $pdo->rollBack();
                return [
                    'ok' => false,
                    'found' => true,
                    'otp' => null,
                    'error' => 'Hourly verification code limit reached (5 per hour). Please try again later.',
                    'retry_after' => 3600,
                    'status' => 429,
                ];
            }

            $otp = self::generateOtp();
            $otpHash = self::hashOtp($normEmail, $otp, $appKey);
            $windowSql = $withinHour ? 'resend_window_start' : 'NOW()';

            $pdo->prepare(
                "UPDATE pending_registrations
                 SET otp_hash = :hash,
                     expires_at = DATE_ADD(NOW(), INTERVAL :mins MINUTE),
                     attempts = 0,
                     resend_count = :rc,
                     resend_window_start = {$windowSql},
                     last_sent_at = NOW()
                 WHERE id = :id"
            )->execute([
                'hash' => $otpHash,
                'mins' => self::EXPIRY_MINUTES,
                'rc' => $nextCount,
                'id' => (int) $row['id'],
            ]);

            $pdo->commit();

            return [
                'ok' => true,
                'found' => true,
                'otp' => $otp,
                'email' => $normEmail,
                'name' => (string) $row['name'],
                'status' => 200,
            ];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Atomically verifies OTP against `pending_registrations` (FOR UPDATE), inserts the verified user
     * into `users`, deletes the temporary pending registration, and commits in a single MySQL transaction.
     *
     * @param callable|null $beforeCommitHook Optional hook executed right before DELETE+COMMIT (e.g., transactional rollback testing).
     */
    public static function verifyAndPromote(
        string $email,
        string $otpInput,
        string $appKey,
        ?callable $beforeCommitHook = null
    ): array {
        $cleanOtp = trim($otpInput);
        if (!preg_match('/^\d{6}$/', $cleanOtp)) {
            return ['ok' => false, 'error' => 'Please enter a valid 6-digit verification code.', 'status' => 422];
        }

        self::cleanupExpired(self::ABANDONED_GRACE_SECONDS);

        $normEmail = self::normalizeEmail($email);
        $pdo = Database::connection();

        $pdo->beginTransaction();
        try {
            $pStmt = $pdo->prepare(
                'SELECT *, (expires_at <= NOW()) AS is_expired
                 FROM pending_registrations
                 WHERE normalized_email = :email
                 LIMIT 1 FOR UPDATE'
            );
            $pStmt->execute(['email' => $normEmail]);
            $pending = $pStmt->fetch(PDO::FETCH_ASSOC);

            if (!$pending) {
                $pdo->rollBack();
                return ['ok' => false, 'error' => 'Incorrect verification code. Please try again.', 'status' => 400];
            }

            if (!empty($pending['is_expired'])) {
                $pdo->rollBack();
                return ['ok' => false, 'error' => 'Your verification code has expired. Request a new code.', 'status' => 400];
            }

            $maxAttempts = max(1, (int) ($pending['max_attempts'] ?? self::MAX_ATTEMPTS));
            if ((int) $pending['attempts'] >= $maxAttempts) {
                $pdo->rollBack();
                return ['ok' => false, 'error' => 'Too many incorrect attempts. Please request a new code after cooldown.', 'status' => 429];
            }

            $expectedHash = self::hashOtp($normEmail, $cleanOtp, $appKey);
            if (!hash_equals((string) $pending['otp_hash'], $expectedHash)) {
                $newAttempts = (int) $pending['attempts'] + 1;
                $invalidateSql = $newAttempts >= $maxAttempts ? ', expires_at = NOW()' : '';
                $pdo->prepare("UPDATE pending_registrations SET attempts = :att {$invalidateSql} WHERE id = :id")
                    ->execute(['att' => $newAttempts, 'id' => (int) $pending['id']]);
                $pdo->commit();

                $remaining = max(0, $maxAttempts - $newAttempts);
                return [
                    'ok' => false,
                    'error' => $remaining > 0
                        ? "Incorrect verification code. Please try again. ({$remaining} attempt(s) remaining)"
                        : 'Too many incorrect attempts. This code is now invalid; please request a new code.',
                    'status' => $remaining > 0 ? 400 : 429,
                ];
            }

            // Double-check `users` uniqueness inside the active transaction before promoting
            $dupUser = $pdo->prepare('SELECT id FROM users WHERE normalized_email = :email LIMIT 1 FOR UPDATE');
            $dupUser->execute(['email' => $normEmail]);
            if ($dupUser->fetchColumn()) {
                $pdo->rollBack();
                return ['ok' => false, 'error' => 'An account with this email already exists.', 'status' => 409];
            }

            // Ensure username does not collide with an account created while pending
            $candidateUsername = (string) $pending['username'];
            $uCheck = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(:uname) LIMIT 1 FOR UPDATE');
            $uCheck->execute(['uname' => $candidateUsername]);
            if ($uCheck->fetchColumn()) {
                $base = substr($candidateUsername, 0, 50);
                $candidateUsername = $base . '_' . bin2hex(random_bytes(2));
            }

            $uuid = AuthService::generateUuidV4();
            $ins = $pdo->prepare(
                "INSERT INTO users
                 (uuid, full_name, username, email, password_hash, status, account_status, email_verified_at, terms_accepted_at, password_changed_at)
                 VALUES
                 (:uuid, :full_name, :username, :email, :hash, 'active', 'active', NOW(), :terms_at, :pw_at)"
            );
            $ins->execute([
                'uuid' => $uuid,
                'full_name' => (string) $pending['name'],
                'username' => $candidateUsername,
                'email' => $normEmail,
                'hash' => (string) $pending['password_hash'],
                'terms_at' => (string) ($pending['terms_accepted_at'] ?? date('Y-m-d H:i:s')),
                'pw_at' => (string) ($pending['created_at'] ?? date('Y-m-d H:i:s')),
            ]);
            $newUserId = (int) $pdo->lastInsertId();

            $roleId = (int) ($pdo->query("SELECT id FROM roles WHERE name = 'student' LIMIT 1")->fetchColumn() ?: 2);
            $pdo->prepare('INSERT INTO user_roles (user_id, role_id) VALUES (:uid, :rid)')
                ->execute(['uid' => $newUserId, 'rid' => $roleId]);

            $pdo->prepare('INSERT INTO user_settings (user_id) VALUES (:uid)')->execute(['uid' => $newUserId]);

            $pdo->prepare(
                'INSERT INTO notifications (user_id, title, message, type, action_url)
                 VALUES (:uid, :title, :msg, :type, :url)'
            )->execute([
                'uid' => $newUserId,
                'title' => 'Welcome to NETPROTOCOL EXPLORER PRO',
                'msg' => 'Your email is verified and your learner account is active. Configure 2FA anytime in Security Settings.',
                'type' => 'success',
                'url' => '/protocols',
            ]);

            if ($beforeCommitHook !== null) {
                $beforeCommitHook($pdo, $newUserId, $pending);
            }

            $pdo->prepare('DELETE FROM pending_registrations WHERE id = :id')
                ->execute(['id' => (int) $pending['id']]);

            $pdo->commit();

            return [
                'ok' => true,
                'status' => 200,
                'user_id' => $newUserId,
                'email' => $normEmail,
            ];
        } catch (\PDOException $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            if ((string) $e->getCode() === '23000') {
                return ['ok' => false, 'error' => 'An account with this email already exists.', 'status' => 409];
            }
            throw $e;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
