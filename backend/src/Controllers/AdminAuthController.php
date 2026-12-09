<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AdminAuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\SessionManager;
use App\Core\Validator;
use App\Middleware\AdminAuthMiddleware;
use App\Services\EmailService;
use PDO;

/**
 * Dedicated authentication controller for the isolated Control Center admin portal.
 */
final class AdminAuthController
{
    private static array $config = [];

    public static function init(array $config): void
    {
        self::$config = $config;
    }

    public static function login(Request $request): void
    {
        $data = $request->body();
        $identifier = strtolower(trim((string) ($data['identifier'] ?? $data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');

        if ($identifier === '' || $password === '') {
            Response::error('Email/username and password are required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, email, username, password_hash, status, failed_login_attempts, locked_until
             FROM admin_accounts
             WHERE LOWER(email) = :email OR LOWER(username) = :uname
             LIMIT 1'
        );
        $stmt->execute(['email' => $identifier, 'uname' => $identifier]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            self::recordAttempt($pdo, null, $identifier, false, 'unknown_admin', $request);
            Response::error('Invalid administrator credentials.', 401);
        }

        $adminId = (int) $row['id'];
        if (!empty($row['locked_until']) && strtotime((string) $row['locked_until']) > time()) {
            $wait = strtotime((string) $row['locked_until']) - time();
            self::recordAttempt($pdo, $adminId, $identifier, false, 'locked_out', $request);
            Response::error("Administrator account temporarily locked. Try again in {$wait} seconds.", 429);
        }

        if (($row['status'] ?? '') !== 'active') {
            self::recordAttempt($pdo, $adminId, $identifier, false, 'inactive_status', $request);
            Response::error('Invalid administrator credentials.', 401);
        }

        if (!password_verify($password, (string) $row['password_hash'])) {
            $maxAttempts = AdminAuthMiddleware::getIntSetting($pdo, 'admin_max_failed_attempts', 5);
            $lockMins = AdminAuthMiddleware::getIntSetting($pdo, 'admin_lockout_minutes', 15);
            $attempts = (int) $row['failed_login_attempts'] + 1;
            $lockExpr = $attempts >= $maxAttempts ? "DATE_ADD(NOW(), INTERVAL {$lockMins} MINUTE)" : 'NULL';

            $pdo->prepare("UPDATE admin_accounts SET failed_login_attempts = :att, locked_until = {$lockExpr} WHERE id = :id")
                ->execute(['att' => $attempts, 'id' => $adminId]);

            self::recordAttempt($pdo, $adminId, $identifier, false, 'bad_password', $request);
            self::recordAudit($pdo, $adminId, 'admin.login_failed', 'auth', 'admin_account', (string) $adminId, 'Invalid password attempt', $request);
            Response::error('Invalid administrator credentials.', 401);
        }

        if (session_status() !== PHP_SESSION_ACTIVE) {
            SessionManager::start(self::$config['session'] ?? []);
        }
        session_regenerate_id(true);
        $csrf = SessionManager::rotateCsrfToken();
        $sidHash = hash('sha256', session_id());
        $lifetimeHours = AdminAuthMiddleware::getIntSetting($pdo, 'admin_session_lifetime_hours', 12);

        $_SESSION['admin_account_id'] = $adminId;
        $_SESSION['admin_last_activity'] = time();

        $pdo->prepare('UPDATE admin_accounts SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_login_ip = :ip WHERE id = :id')
            ->execute(['ip' => $request->ip(), 'id' => $adminId]);

        $pdo->prepare(
            'INSERT INTO admin_sessions (admin_id, session_id_hash, ip_address, user_agent, expires_at)
             VALUES (:aid, :sid, :ip, :ua, DATE_ADD(NOW(), INTERVAL :hrs HOUR))
             ON DUPLICATE KEY UPDATE revoked_at = NULL, expires_at = VALUES(expires_at), last_seen_at = NOW()'
        )->execute([
            'aid' => $adminId,
            'sid' => $sidHash,
            'ip' => $request->ip(),
            'ua' => substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
            'hrs' => $lifetimeHours,
        ]);

        self::recordAttempt($pdo, $adminId, $identifier, true, 'success', $request);
        self::recordAudit($pdo, $adminId, 'admin.login', 'auth', 'admin_account', (string) $adminId, 'Administrator signed in', $request);

        $admin = AdminAuthMiddleware::loadAdminWithPermissions($pdo, $adminId);
        Response::ok('Administrator authenticated.', [
            'admin' => $admin,
            'csrf_token' => $csrf,
        ]);
    }

    public static function me(Request $request): void
    {
        Response::ok('Administrator session active.', [
            'admin' => AdminAuthContext::admin(),
            'csrf_token' => SessionManager::csrfToken(),
        ]);
    }

    public static function logout(Request $request): void
    {
        $adminId = AdminAuthContext::id();
        $pdo = Database::connection();
        $sidHash = hash('sha256', session_id());

        $pdo->prepare('UPDATE admin_sessions SET revoked_at = NOW() WHERE session_id_hash = :sid')
            ->execute(['sid' => $sidHash]);

        if ($adminId !== null) {
            self::recordAudit($pdo, $adminId, 'admin.logout', 'auth', 'admin_account', (string) $adminId, 'Administrator signed out', $request);
        }

        unset($_SESSION['admin_account_id'], $_SESSION['admin_last_activity']);
        Response::ok('Administrator signed out.');
    }

    public static function forgotPassword(Request $request): void
    {
        $email = strtolower(trim((string) $request->input('email', '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please provide a valid email address.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare("SELECT id, full_name FROM admin_accounts WHERE email = :email AND status = 'active' LIMIT 1");
        $stmt->execute(['email' => $email]);
        $admin = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($admin) {
            $aid = (int) $admin['id'];
            $rawToken = bin2hex(random_bytes(32));
            $tokenHash = hash('sha256', $rawToken);
            $pdo->prepare(
                'INSERT INTO admin_password_resets (admin_id, token_hash, expires_at)
                 VALUES (:aid, :th, DATE_ADD(NOW(), INTERVAL 15 MINUTE))'
            )->execute(['aid' => $aid, 'th' => $tokenHash]);

            $adminBase = rtrim((string) (self::$config['app']['frontend_url'] ?? 'http://localhost:5173'), '/') . '/control-center';
            $resetUrl = $adminBase . '/reset-password?token=' . urlencode($rawToken);
            EmailService::sendTemplate(
                self::$config['mail'] ?? [],
                $email,
                'Admin Password Reset — NETPROTOCOL EXPLORER',
                'Reset Administrator Password',
                '<p>A password reset was requested for your administrator account. This single-use link expires in 15 minutes.</p>',
                'Reset Admin Password',
                $resetUrl
            );
            self::recordAudit($pdo, $aid, 'admin.password_reset_requested', 'auth', 'admin_account', (string) $aid, 'Password reset token issued', $request);
        }

        Response::ok('If an active administrator account matches that email, reset instructions have been issued.');
    }

    public static function resetPassword(Request $request): void
    {
        $data = $request->body();
        $token = trim((string) ($data['token'] ?? ''));
        $password = (string) ($data['password'] ?? '');

        $pdo = Database::connection();
        $minLen = AdminAuthMiddleware::getIntSetting($pdo, 'admin_password_min_length', 12);
        if (strlen($token) < 20 || strlen($password) < $minLen || !preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/\d/', $password)) {
            Response::error("Valid reset token and strong password (min {$minLen} chars with upper, lower, and digit) are required.", 422);
        }

        $tokenHash = hash('sha256', $token);
        $stmt = $pdo->prepare(
            'SELECT id, admin_id FROM admin_password_resets
             WHERE token_hash = :th AND used_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute(['th' => $tokenHash]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            Response::error('Invalid or expired password reset token.', 400);
        }

        $aid = (int) $row['admin_id'];
        $hash = password_hash($password, PASSWORD_DEFAULT);

        $pdo->beginTransaction();
        try {
            $pdo->prepare('UPDATE admin_accounts SET password_hash = :h, password_changed_at = NOW(), failed_login_attempts = 0, locked_until = NULL WHERE id = :id')
                ->execute(['h' => $hash, 'id' => $aid]);
            $pdo->prepare('UPDATE admin_password_resets SET used_at = NOW() WHERE id = :id')
                ->execute(['id' => (int) $row['id']]);
            $pdo->prepare('UPDATE admin_sessions SET revoked_at = NOW() WHERE admin_id = :aid AND revoked_at IS NULL')
                ->execute(['aid' => $aid]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        self::recordAudit($pdo, $aid, 'admin.password_reset_completed', 'auth', 'admin_account', (string) $aid, 'Password reset completed and sessions revoked', $request);
        Response::ok('Administrator password has been reset. You may now sign in.');
    }

    public static function recordAttempt(PDO $pdo, ?int $adminId, string $identifier, bool $success, string $reason, Request $request): void
    {
        $pdo->prepare(
            'INSERT INTO admin_login_attempts (admin_id, identifier, success, reason, ip_address, user_agent)
             VALUES (:aid, :ident, :ok, :reason, :ip, :ua)'
        )->execute([
            'aid' => $adminId,
            'ident' => substr($identifier, 0, 191),
            'ok' => $success ? 1 : 0,
            'reason' => substr($reason, 0, 80),
            'ip' => $request->ip(),
            'ua' => substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
        ]);
    }

    public static function recordAudit(
        PDO $pdo,
        ?int $adminId,
        string $action,
        string $module,
        ?string $targetType,
        ?string $targetId,
        string $details,
        Request $request
    ): void {
        $pdo->prepare(
            'INSERT INTO admin_audit_logs (admin_id, action, module, target_type, target_id, details, ip_address, user_agent)
             VALUES (:aid, :act, :mod, :tt, :tid, :det, :ip, :ua)'
        )->execute([
            'aid' => $adminId,
            'act' => substr($action, 0, 100),
            'mod' => substr($module, 0, 64),
            'tt' => $targetType ? substr($targetType, 0, 64) : null,
            'tid' => $targetId ? substr($targetId, 0, 64) : null,
            'det' => substr($details, 0, 500),
            'ip' => $request->ip(),
            'ua' => substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
        ]);
    }
}
