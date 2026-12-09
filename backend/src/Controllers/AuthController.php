<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\SessionManager;
use App\Core\Validator;
use App\Middleware\RateLimitMiddleware;
use App\Services\ActivityLogger;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\CryptoService;
use App\Services\EmailService;
use App\Services\GoogleOAuthService;
use App\Services\PendingRegistrationService;
use PDO;

final class AuthController
{
    private static array $config = [];

    public static function setConfig(array $config): void
    {
        self::$config = $config;
    }

    public static function csrf(Request $request): void
    {
        Response::ok('CSRF token retrieved.', ['csrf_token' => SessionManager::csrfToken()]);
    }

    public static function register(Request $request): void
    {
        if (!AuthService::getAdminSettingBool('registration_enabled', true)) {
            Response::error('New user registration is currently disabled by administrator.', 403);
        }

        $data = $request->body();
        if (isset($data['email']) && is_scalar($data['email'])) {
            $data['email'] = PendingRegistrationService::normalizeEmail((string) $data['email']);
        }
        if (isset($data['full_name']) && is_scalar($data['full_name'])) {
            $data['full_name'] = trim(strip_tags((string) $data['full_name']));
        }
        if (empty($data['username']) && !empty($data['email']) && is_scalar($data['email'])) {
            $baseUser = preg_replace('/[^a-zA-Z0-9_]/', '_', explode('@', (string) $data['email'])[0]);
            $baseUser = substr(trim($baseUser, '_') ?: 'learner', 0, 28);
            if (strlen($baseUser) < 3) {
                $baseUser = 'user_' . $baseUser;
            }
            $data['username'] = $baseUser . '_' . bin2hex(random_bytes(2));
        }

        $errors = Validator::validate($data, [
            'full_name' => 'required|min:2|max:120',
            'username' => 'required|username',
            'email' => 'required|email|max:191',
            'password' => 'required|min:8|max:128',
        ]);

        if (empty($data['terms_accepted'])) {
            $errors['terms_accepted'][] = 'You must accept the Terms and Conditions.';
        }
        if (isset($data['confirm_password']) && (string) $data['confirm_password'] !== (string) ($data['password'] ?? '')) {
            $errors['confirm_password'][] = 'Passwords do not match.';
        }
        $pwErr = AuthService::validatePasswordStrength((string) ($data['password'] ?? ''));
        if ($pwErr !== null) {
            $errors['password'][] = $pwErr;
        }

        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $email = PendingRegistrationService::normalizeEmail((string) $data['email']);
        $username = trim((string) $data['username']);
        $fullName = trim((string) $data['full_name']);
        $password = (string) $data['password'];
        $hash = AuthService::hashPassword($password);
        $appKey = (string) (self::$config['app']['key'] ?? '');

        // Store ONLY in `pending_registrations`; NEVER insert unverified users into `users`.
        $pendingResult = PendingRegistrationService::createOrRefresh($fullName, $username, $email, $hash, $appKey);
        if (!$pendingResult['ok']) {
            Response::error(
                (string) ($pendingResult['error'] ?? 'Registration could not be completed.'),
                (int) ($pendingResult['status'] ?? 409),
                $pendingResult['errors'] ?? []
            );
        }

        $mailResult = ['sent' => false, 'configured' => EmailService::isConfigured(self::$config['mail'] ?? [])];
        if (!empty($pendingResult['otp'])) {
            $mailResult = EmailService::sendOtpEmail(
                self::$config['mail'] ?? [],
                $email,
                $pendingResult['name'],
                (string) $pendingResult['otp'],
                'registration'
            );
        }

        if (!empty($mailResult['configured']) && empty($mailResult['sent'])) {
            PendingRegistrationService::deleteByEmail($email);
            AuditService::recordSecurityEvent(
                null,
                'auth.otp_delivery_failed',
                'warning',
                'SMTP OTP delivery failed during registration: ' . (string) ($mailResult['message'] ?? 'Unknown SMTP error'),
                $request,
                ['email' => $email]
            );
            Response::error(
                'Unable to deliver verification OTP email: ' . (string) ($mailResult['message'] ?? 'SMTP delivery failed.'),
                502,
                ['mail_delivery' => $mailResult]
            );
        }

        AuditService::recordSecurityEvent(
            null,
            'auth.pending_registration_created',
            'info',
            'Pending registration stored awaiting 6-digit email OTP verification.',
            $request,
            ['email' => $email, 'mail_sent' => (bool) ($mailResult['sent'] ?? false)]
        );

        Response::created('Registration successful. Please verify your email address.', [
            'email' => $email,
            'email_verification_required' => true,
            'mail_delivery' => $mailResult,
        ]);
    }

    public static function login(Request $request): void
    {
        $data = $request->body();
        if (empty($data['identifier']) && !empty($data['email'])) {
            $data['identifier'] = $data['email'];
        }
        $errors = Validator::validate($data, [
            'identifier' => 'required|max:191',
            'password' => 'required|max:128',
        ]);

        if (!empty($errors)) {
            Response::error('Please provide your email/username and password.', 422, $errors);
        }

        $identifier = strtolower(trim((string) $data['identifier']));
        $password = (string) $data['password'];
        $rememberMe = filter_var($data['remember_me'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, email, password_hash, status, account_status, email_verified_at, failed_login_attempts, locked_until, two_factor_enabled
             FROM users
             WHERE normalized_email = :email OR LOWER(username) = :username
             LIMIT 1'
        );
        $stmt->execute(['email' => $identifier, 'username' => $identifier]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            // Check temporary pending_registrations strictly after password match so unverified signups guide to OTP verification
            $pStmt = $pdo->prepare(
                'SELECT normalized_email, password_hash
                 FROM pending_registrations
                 WHERE normalized_email = :email OR LOWER(username) = :username
                 LIMIT 1'
            );
            $pStmt->execute(['email' => $identifier, 'username' => $identifier]);
            $pendingRow = $pStmt->fetch(PDO::FETCH_ASSOC);

            if ($pendingRow && !empty($pendingRow['password_hash']) && password_verify($password, (string) $pendingRow['password_hash'])) {
                AuditService::recordLoginAttempt(null, $identifier, false, 'pending_verification', $request);
                Response::error('Email verification is required before signing in.', 403, [
                    'verification_required' => true,
                    'email' => $pendingRow['normalized_email'],
                ]);
            }

            AuditService::recordLoginAttempt(null, $identifier, false, 'unknown_account', $request);
            AuditService::recordAudit(null, null, 'auth.login_failed', 'Failed login attempt', 'failure', $request, ['identifier' => $identifier]);
            Response::error('Invalid credentials or account unavailable.', 401);
        }

        $userId = (int) $row['id'];

        // Temporary progressive account lockout check (never permanent)
        if (!empty($row['locked_until']) && strtotime((string) $row['locked_until']) > time()) {
            $waitSecs = max(1, strtotime((string) $row['locked_until']) - time());
            AuditService::recordLoginAttempt($userId, $identifier, false, 'temporary_lockout', $request);
            AuditService::recordSecurityEvent($userId, 'auth.lockout_blocked', 'warning', 'Login attempted while temporary lockout active.', $request);
            if (!headers_sent()) {
                header("Retry-After: {$waitSecs}");
            }
            Response::json(
                false,
                "Too many failed attempts. Account temporarily locked for {$waitSecs} seconds.",
                null,
                429,
                [
                    'code' => 'RATE_LIMIT_EXCEEDED',
                    'error' => 'RATE_LIMIT_EXCEEDED',
                    'retry_after' => $waitSecs,
                    'errors' => ['retry_after' => $waitSecs],
                ]
            );
        }

        if (empty($row['password_hash']) || !password_verify($password, (string) $row['password_hash'])) {
            $priorExpiredLock = !empty($row['locked_until']) && strtotime((string) $row['locked_until']) <= time();
            $attempts = $priorExpiredLock ? 1 : ((int) $row['failed_login_attempts'] + 1);
            $lockMinutes = 0;
            if ($attempts >= 12) {
                $lockMinutes = 15;
            } elseif ($attempts >= 8) {
                $lockMinutes = 7;
            } elseif ($attempts >= 5) {
                $lockMinutes = 3;
            }
            $lockSql = $lockMinutes > 0 ? "DATE_ADD(NOW(), INTERVAL {$lockMinutes} MINUTE)" : 'NULL';
            $pdo->prepare("UPDATE users SET failed_login_attempts = :att, locked_until = {$lockSql} WHERE id = :id")
                ->execute(['att' => $attempts, 'id' => $userId]);

            AuditService::recordLoginAttempt($userId, $identifier, false, 'bad_password', $request);
            AuditService::recordSecurityEvent($userId, 'auth.login_failed', 'warning', "Failed password attempt (#{$attempts}).", $request);
            AuditService::recordAudit($userId, $userId, 'auth.login_failed', 'Invalid password', 'failure', $request);
            Response::error('Invalid credentials or account unavailable.', 401);
        }

        $acctStatus = $row['account_status'] ?? 'active';
        if ($acctStatus === 'pending_verification') {
            AuditService::recordLoginAttempt($userId, $identifier, false, 'unverified_email', $request);
            Response::error('Email verification is required before signing in.', 403, ['verification_required' => true, 'email' => $row['email']]);
        }
        if ($acctStatus !== 'active' || $row['status'] !== 'active') {
            AuditService::recordLoginAttempt($userId, $identifier, false, "account_{$acctStatus}", $request);
            AuditService::recordSecurityEvent($userId, 'auth.blocked_status', 'warning', "Blocked login on {$acctStatus} account.", $request);
            Response::error('Account is unavailable or suspended. Contact support.', 403);
        }

        // Mandatory Email OTP verification for all new registrations (never leaves new accounts unverified)
        $requireVerify = true;
        if ($requireVerify && empty($row['email_verified_at'])) {
            AuditService::recordLoginAttempt($userId, $identifier, false, 'email_unverified', $request);
            Response::error('Please verify your email address before signing in.', 403);
        }

        // Reset failed counter on password match
        $pdo->prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = :id')
            ->execute(['id' => $userId]);
        RateLimitMiddleware::clear('auth_login', $request->ip(), $identifier, $userId);

        // Check 2FA requirement before creating authenticated session
        if (!empty($row['two_factor_enabled'])) {
            session_regenerate_id(true);
            $_SESSION['pending_2fa_user_id'] = $userId;
            $_SESSION['pending_2fa_remember'] = $rememberMe;
            $_SESSION['pending_2fa_expires'] = time() + 300;
            AuditService::recordSecurityEvent($userId, 'auth.2fa_challenge', 'info', '2FA verification challenge issued.', $request);
            Response::ok('Two-factor authentication required.', [
                'requires_2fa' => true,
                'csrf_token' => SessionManager::csrfToken(),
            ]);
        }

        self::completeAuthenticatedLogin($userId, $rememberMe, $request);
    }

    public static function verifyTwoFactorLogin(Request $request): void
    {
        $pendingUid = $_SESSION['pending_2fa_user_id'] ?? null;
        $expires = (int) ($_SESSION['pending_2fa_expires'] ?? 0);
        if (!$pendingUid || time() > $expires) {
            unset($_SESSION['pending_2fa_user_id'], $_SESSION['pending_2fa_remember'], $_SESSION['pending_2fa_expires']);
            Response::error('Two-factor challenge expired. Please sign in again.', 401);
        }

        $userId = (int) $pendingUid;
        $rememberMe = (bool) ($_SESSION['pending_2fa_remember'] ?? false);
        $code = trim((string) $request->input('code', ''));
        $recoveryCode = trim((string) $request->input('recovery_code', ''));

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT two_factor_secret_enc FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        $encSecret = (string) $stmt->fetchColumn();

        $verified = false;
        if ($code !== '' && $encSecret !== '') {
            $secret = CryptoService::decryptSecret($encSecret, (string) (self::$config['app']['key'] ?? ''));
            $verified = CryptoService::verifyTotp($secret, $code);
        } elseif ($recoveryCode !== '') {
            $normalizedRc = strtoupper($recoveryCode);
            $shaRc = hash('sha256', $normalizedRc);
            $rcStmt = $pdo->prepare('SELECT id, code_hash FROM user_recovery_codes WHERE user_id = :uid AND used_at IS NULL');
            $rcStmt->execute(['uid' => $userId]);
            foreach ($rcStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $rc) {
                $stored = (string) $rc['code_hash'];
                $matches = str_starts_with($stored, '$')
                    ? password_verify($normalizedRc, $stored)
                    : hash_equals($stored, $shaRc);
                if ($matches) {
                    $pdo->prepare('UPDATE user_recovery_codes SET used_at = NOW() WHERE id = :id')->execute(['id' => $rc['id']]);
                    $verified = true;
                    AuditService::recordSecurityEvent($userId, 'auth.2fa_recovery_used', 'warning', 'Backup recovery code consumed during 2FA login.', $request);
                    break;
                }
            }
        }

        if (!$verified) {
            AuditService::recordLoginAttempt($userId, "2fa:#{$userId}", false, 'invalid_2fa_code', $request);
            AuditService::recordSecurityEvent($userId, 'auth.2fa_failed', 'warning', 'Invalid 2FA verification code.', $request);
            Response::error('Invalid authentication or recovery code.', 401);
        }

        self::completeAuthenticatedLogin($userId, $rememberMe, $request);
    }

    private static function completeAuthenticatedLogin(int $userId, bool $rememberMe, Request $request): never
    {
        $pdo = Database::connection();
        $pdo->prepare('UPDATE users SET last_login_at = NOW(), last_login_ip = :ip WHERE id = :id')
            ->execute(['ip' => $request->ip(), 'id' => $userId]);

        SessionManager::createUserSession($userId, $request, (int) (self::$config['session']['lifetime'] ?? 86400));
        if ($rememberMe) {
            AuthService::issueRememberToken($userId, $request, self::$config['session'] ?? []);
        }

        $user = AuthService::getUserWithRbac($userId);
        AuditService::recordLoginAttempt($userId, (string) ($user['email'] ?? $userId), true, null, $request);
        ActivityLogger::log($userId, 'auth.login', 'user', $userId, 'User signed in', $request);
        AuditService::recordAudit($userId, $userId, 'auth.login', 'Authenticated session started', 'success', $request);
        AuditService::recordSecurityEvent($userId, 'auth.login', 'info', 'Successful login.', $request);

        Response::ok('Login successful.', [
            'user' => $user,
            'csrf_token' => SessionManager::csrfToken(),
            'requires_2fa' => false,
        ]);
    }

    public static function logout(Request $request): void
    {
        $userId = AuthContext::id() ?? (isset($_SESSION['user_id']) ? (int) $_SESSION['user_id'] : null);
        if ($userId !== null) {
            AuthService::revokeAllRememberTokens($userId);
            ActivityLogger::log($userId, 'auth.logout', 'user', $userId, 'User signed out', $request);
            AuditService::recordAudit($userId, $userId, 'auth.logout', 'Session destroyed on logout', 'success', $request);
        }
        AuthService::clearRememberCookie(self::$config['session'] ?? []);
        SessionManager::destroy();
        Response::ok('Logged out successfully.');
    }

    public static function me(Request $request): void
    {
        $user = AuthContext::user();
        Response::ok('Authenticated user retrieved.', [
            'user' => $user,
            'csrf_token' => SessionManager::csrfToken(),
        ]);
    }

    public static function sessions(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $items = SessionManager::listUserSessions($userId);
        Response::ok('Active sessions retrieved.', [
            'sessions' => $items,
            'items' => $items,
        ]);
    }

    public static function revokeSession(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $sessionRowId = (int) $request->param('id');
        if (!SessionManager::revokeSessionById($sessionRowId, $userId)) {
            Response::error('Session not found or already revoked.', 404);
        }
        AuditService::recordAudit($userId, $userId, 'session.revoked', "Revoked session #{$sessionRowId}", 'success', $request);
        AuditService::recordSecurityEvent($userId, 'session.revoked', 'info', "Revoked active session #{$sessionRowId}.", $request);
        Response::ok('Session revoked.');
    }

    public static function logoutAllOther(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $count = SessionManager::revokeOtherSessions($userId);
        AuditService::recordAudit($userId, $userId, 'session.logout_all', "Revoked {$count} other session(s)", 'success', $request);
        AuditService::recordSecurityEvent($userId, 'session.logout_all', 'info', 'Logged out from all other devices.', $request);
        Response::ok("Signed out from {$count} other session(s).", ['revoked_count' => $count]);
    }

    public static function setupTwoFactor(Request $request): void
    {
        $user = AuthContext::user();
        $userId = (int) $user['id'];
        $secret = CryptoService::generateTotpSecret();
        $encSecret = CryptoService::encryptSecret($secret, (string) (self::$config['app']['key'] ?? ''));

        // Store pending secret temporarily until user verifies a live TOTP code!
        $_SESSION['pending_totp_secret_enc'] = $encSecret;

        $uri = CryptoService::buildOtpAuthUri('NETPROTOCOL EXPLORER', (string) $user['email'], $secret);
        Response::ok('2FA setup initiated. Scan or enter the secret, then verify a 6-digit code to activate.', [
            'secret' => $secret,
            'otpauth_uri' => $uri,
        ]);
    }

    public static function verifyTwoFactorSetup(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $code = trim((string) $request->input('code', ''));
        $encSecret = $_SESSION['pending_totp_secret_enc'] ?? '';

        if ($encSecret === '') {
            Response::error('No pending 2FA setup found. Start setup first.', 400);
        }

        $secret = CryptoService::decryptSecret($encSecret, (string) (self::$config['app']['key'] ?? ''));
        if (!CryptoService::verifyTotp($secret, $code)) {
            Response::error('Invalid 6-digit verification code. 2FA remains inactive.', 422);
        }

        $recoveryPlain = self::regenerateRecoveryCodesForUser($userId, $encSecret);
        unset($_SESSION['pending_totp_secret_enc']);

        AuditService::recordAudit($userId, $userId, 'auth.2fa_enabled', '2FA TOTP enabled', 'success', $request);
        AuditService::recordSecurityEvent($userId, 'auth.2fa_enabled', 'info', 'Two-factor authentication activated.', $request);

        Response::ok('Two-factor authentication is now active.', [
            'two_factor_enabled' => true,
            'recovery_codes' => $recoveryPlain,
        ]);
    }

    public static function disableTwoFactor(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $password = (string) $request->input('password', '');
        if ($password === '') {
            Response::error('Current password is required to disable 2FA.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        if (!password_verify($password, (string) $stmt->fetchColumn())) {
            Response::error('Incorrect password.', 401);
        }

        $pdo->beginTransaction();
        try {
            $pdo->prepare('UPDATE users SET two_factor_enabled = 0, two_factor_secret_enc = NULL WHERE id = :id')->execute(['id' => $userId]);
            $pdo->prepare('DELETE FROM user_recovery_codes WHERE user_id = :id')->execute(['id' => $userId]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        AuditService::recordAudit($userId, $userId, 'auth.2fa_disabled', '2FA TOTP disabled', 'success', $request);
        AuditService::recordSecurityEvent($userId, 'auth.2fa_disabled', 'warning', 'Two-factor authentication was disabled.', $request);

        Response::ok('Two-factor authentication disabled.', ['two_factor_enabled' => false]);
    }

    public static function regenerateRecoveryCodes(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $password = (string) $request->input('password', '');
        $pdo = Database::connection();

        $stmt = $pdo->prepare('SELECT password_hash, two_factor_enabled, two_factor_secret_enc FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row || empty($row['two_factor_enabled'])) {
            Response::error('2FA must be enabled before generating recovery codes.', 400);
        }
        if (!password_verify($password, (string) $row['password_hash'])) {
            Response::error('Current password is incorrect.', 401);
        }

        $codes = self::regenerateRecoveryCodesForUser($userId, (string) $row['two_factor_secret_enc']);
        AuditService::recordSecurityEvent($userId, 'auth.2fa_recovery_regenerated', 'info', 'Regenerated 2FA backup recovery codes.', $request);
        Response::ok('New backup recovery codes generated. Store them safely.', ['recovery_codes' => $codes]);
    }

    private static function regenerateRecoveryCodesForUser(int $userId, string $encSecret): array
    {
        $pdo = Database::connection();
        $plainCodes = [];
        $pdo->beginTransaction();
        try {
            $pdo->prepare('UPDATE users SET two_factor_enabled = 1, two_factor_secret_enc = :sec WHERE id = :id')
                ->execute(['sec' => $encSecret, 'id' => $userId]);
            $pdo->prepare('DELETE FROM user_recovery_codes WHERE user_id = :id')->execute(['id' => $userId]);

            $ins = $pdo->prepare('INSERT INTO user_recovery_codes (user_id, code_hash) VALUES (:uid, :hash)');
            for ($i = 0; $i < 8; $i++) {
                $raw = strtoupper(bin2hex(random_bytes(4)) . '-' . bin2hex(random_bytes(4)));
                $plainCodes[] = $raw;
                $ins->execute(['uid' => $userId, 'hash' => hash('sha256', $raw)]);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        return $plainCodes;
    }

    public static function forgotPassword(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, ['email' => 'required|email|max:191']);
        if (!empty($errors)) {
            Response::error('Please enter a valid email address.', 422, $errors);
        }

        $email = PendingRegistrationService::normalizeEmail((string) $data['email']);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id, account_status FROM users WHERE normalized_email = :email LIMIT 1');
        $stmt->execute(['email' => $email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        $responseData = ['mail_enabled' => EmailService::isConfigured(self::$config['mail'] ?? [])];

        if ($user && in_array($user['account_status'], ['active', 'pending_verification'], true)) {
            $uid = (int) $user['id'];
            $token = AuthService::createPasswordResetToken($uid);
            $resetUrl = rtrim((string) (self::$config['app']['frontend_url'] ?? 'http://localhost:5173'), '/') . '/reset-password?token=' . urlencode($token);
            $mail = EmailService::sendTemplate(
                self::$config['mail'] ?? [],
                $email,
                'Password Reset — NETPROTOCOL EXPLORER',
                'Reset your password',
                '<p>A password reset was requested for your account. This link expires in 15 minutes and can only be used once.</p>',
                'Reset Password',
                $resetUrl
            );
            $responseData['mail_delivery'] = $mail;
            AuditService::recordSecurityEvent($uid, 'auth.forgot_password', 'info', 'Password reset token generated.', $request);
            AuditService::recordAudit($uid, $uid, 'auth.forgot_password', 'Password reset requested', 'success', $request);
        }

        Response::ok('If an account matches that email, password reset instructions have been issued.', $responseData);
    }

    public static function resetPassword(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, [
            'token' => 'required|min:20|max:128',
            'password' => 'required|min:8|max:128',
        ]);
        $pwErr = AuthService::validatePasswordStrength((string) ($data['password'] ?? ''));
        if ($pwErr !== null) {
            $errors['password'][] = $pwErr;
        }
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $tokenHash = hash('sha256', trim((string) $data['token']));
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT id, user_id FROM password_reset_tokens
             WHERE token_hash = :hash AND used_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute(['hash' => $tokenHash]);
        $reset = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$reset) {
            Response::error('Invalid or expired password reset token.', 400);
        }

        $userId = (int) $reset['user_id'];
        $newHash = AuthService::hashPassword((string) $data['password']);

        $pdo->beginTransaction();
        try {
            $pdo->prepare('UPDATE users SET password_hash = :hash, password_changed_at = NOW(), failed_login_attempts = 0, locked_until = NULL WHERE id = :uid')
                ->execute(['hash' => $newHash, 'uid' => $userId]);
            $pdo->prepare('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = :id')
                ->execute(['id' => $reset['id']]);
            $pdo->prepare('INSERT INTO notifications (user_id, title, message, type, action_url) VALUES (:uid, :t, :m, "security", "/security-settings")')
                ->execute([
                    'uid' => $userId,
                    't' => 'Password Reset Completed',
                    'm' => 'Your password was reset and all previous active sessions were revoked.',
                ]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        SessionManager::revokeAllUserSessions($userId);
        AuditService::recordAudit($userId, $userId, 'auth.reset_password', 'Password reset completed', 'success', $request);
        AuditService::recordSecurityEvent($userId, 'auth.reset_password', 'warning', 'Password reset via token; all sessions revoked.', $request);

        Response::ok('Password has been reset successfully. You may now sign in.');
    }

    public static function verifyEmail(Request $request): void
    {
        $token = trim((string) ($request->input('token') ?? $request->query('token') ?? ''));
        if ($token === '') {
            Response::error('Verification token is required.', 422);
        }

        $tokenHash = hash('sha256', $token);
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, user_id, target_email FROM email_verification_tokens
             WHERE token_hash = :hash AND verified_at IS NULL AND expires_at > NOW()
             LIMIT 1'
        );
        $stmt->execute(['hash' => $tokenHash]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            Response::error('Invalid or expired verification token.', 400);
        }

        $uid = (int) $row['user_id'];
        $targetEmail = PendingRegistrationService::normalizeEmail((string) $row['target_email']);

        $pdo->beginTransaction();
        try {
            $pdo->prepare(
                "UPDATE users
                 SET email = :email,
                     normalized_email = :nemail,
                     pending_email = NULL,
                     email_verified_at = NOW(),
                     status = IF(status = 'inactive', 'active', status),
                     account_status = IF(account_status = 'pending_verification', 'active', account_status)
                 WHERE id = :uid"
            )->execute(['email' => $targetEmail, 'nemail' => $targetEmail, 'uid' => $uid]);
            $pdo->prepare('UPDATE email_verification_tokens SET verified_at = NOW() WHERE id = :id')->execute(['id' => $row['id']]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        AuditService::recordAudit($uid, $uid, 'auth.verify_email', 'Email address verified', 'success', $request);
        AuditService::recordSecurityEvent($uid, 'auth.verify_email', 'info', "Verified email {$targetEmail}.", $request);

        Response::ok('Email verified successfully.');
    }

    public static function resendVerification(Request $request): void
    {
        $email = PendingRegistrationService::normalizeEmail($request->inputString('email', ''));
        $errors = Validator::validate(['email' => $email], ['email' => 'required|email']);
        if (!empty($errors)) {
            Response::error('Please enter a valid email address.', 422, $errors);
        }

        $appKey = (string) (self::$config['app']['key'] ?? '');
        $data = ['mail_enabled' => EmailService::isConfigured(self::$config['mail'] ?? [])];

        $resend = PendingRegistrationService::resendOtp($email, $appKey);
        if (!$resend['ok']) {
            Response::error((string) $resend['error'], (int) $resend['status']);
        }
        if (!empty($resend['found']) && !empty($resend['otp'])) {
            $data['mail_delivery'] = EmailService::sendOtpEmail(
                self::$config['mail'] ?? [],
                $email,
                (string) ($resend['name'] ?? 'Learner'),
                (string) $resend['otp'],
                'registration'
            );
        }

        Response::ok('If that email is registered and unverified, a verification code has been sent.', $data);
    }

    public static function changePassword(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $errors = Validator::validate($data, [
            'current_password' => 'required',
            'new_password' => 'required|min:8|max:128',
        ]);
        $pwErr = AuthService::validatePasswordStrength((string) ($data['new_password'] ?? ''));
        if ($pwErr !== null) {
            $errors['new_password'][] = $pwErr;
        }
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT password_hash, email FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row || !password_verify((string) $data['current_password'], (string) $row['password_hash'])) {
            AuditService::recordSecurityEvent($userId, 'auth.change_password_failed', 'warning', 'Incorrect current password during password change.', $request);
            Response::error('Current password is incorrect.', 400);
        }

        $newHash = AuthService::hashPassword((string) $data['new_password']);
        $pdo->prepare('UPDATE users SET password_hash = :hash, password_changed_at = NOW() WHERE id = :id')
            ->execute(['hash' => $newHash, 'id' => $userId]);

        $revoked = SessionManager::revokeOtherSessions($userId);
        AuditService::recordAudit($userId, $userId, 'auth.change_password', "Password changed; {$revoked} other sessions revoked", 'success', $request);
        AuditService::recordSecurityEvent($userId, 'auth.change_password', 'info', 'User changed account password.', $request);

        Response::ok('Password updated successfully and other sessions were signed out.');
    }

    public static function requestAccountRecovery(Request $request): void
    {
        $email = strtolower(trim((string) ($request->input('email') ?? $request->input('identifier') ?? '')));
        $errors = Validator::validate(['email' => $email], ['email' => 'required|email']);
        if (!empty($errors)) {
            Response::error('Please enter a valid email address.', 422, $errors);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id, account_status FROM users WHERE email = :email LIMIT 1');
        $stmt->execute(['email' => $email]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        $data = ['mail_enabled' => EmailService::isConfigured(self::$config['mail'] ?? [])];
        if ($row && $row['account_status'] !== 'deleted') {
            $uid = (int) $row['id'];
            AuthService::createAccountRecoveryToken($uid, $email, $request);
            AuditService::recordAudit($uid, $uid, 'auth.recovery_requested', 'Account recovery initiated', 'success', $request);
            AuditService::recordSecurityEvent($uid, 'auth.recovery_requested', 'info', 'Account recovery workflow initiated.', $request);
        }

        Response::ok('If an eligible account exists for that email, recovery instructions have been issued.', $data);
    }

    public static function confirmAccountRecovery(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, [
            'token' => 'required|min:20',
            'new_password' => 'required|min:8|max:128',
        ]);
        $pwErr = AuthService::validatePasswordStrength((string) ($data['new_password'] ?? ''));
        if ($pwErr !== null) {
            $errors['new_password'][] = $pwErr;
        }
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $tokenHash = hash('sha256', trim((string) $data['token']));
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT id, user_id FROM account_recovery_requests
             WHERE token_hash = :hash AND status = 'pending' AND expires_at > NOW()
             LIMIT 1"
        );
        $stmt->execute(['hash' => $tokenHash]);
        $reqRow = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$reqRow) {
            Response::error('Invalid or expired recovery token.', 400);
        }

        $uid = (int) $reqRow['user_id'];
        $newHash = AuthService::hashPassword((string) $data['new_password']);

        $pdo->beginTransaction();
        try {
            $pdo->prepare('UPDATE users SET password_hash = :hash, password_changed_at = NOW(), failed_login_attempts = 0, locked_until = NULL WHERE id = :id')
                ->execute(['hash' => $newHash, 'id' => $uid]);
            $pdo->prepare("UPDATE account_recovery_requests SET status = 'completed', completed_at = NOW() WHERE id = :id")
                ->execute(['id' => $reqRow['id']]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        SessionManager::revokeAllUserSessions($uid);
        AuditService::recordAudit($uid, $uid, 'auth.recovery_completed', 'Account recovered and sessions revoked', 'success', $request);
        AuditService::recordSecurityEvent($uid, 'auth.recovery_completed', 'warning', 'Account recovery completed.', $request);

        Response::ok('Account recovery completed. You may now sign in with your new password.');
    }

    public static function sendVerificationOtp(Request $request): void
    {
        $email = PendingRegistrationService::normalizeEmail($request->inputString('email', ''));
        $errors = Validator::validate(['email' => $email], ['email' => 'required|email|max:191']);
        if (!empty($errors)) {
            Response::error('Please provide a valid email address.', 422, $errors);
        }

        $appKey = (string) (self::$config['app']['key'] ?? '');
        $mailEnabled = EmailService::isConfigured(self::$config['mail'] ?? []);
        $mailResult = ['sent' => false, 'configured' => $mailEnabled];

        $issue = PendingRegistrationService::resendOtp($email, $appKey);
        if (!$issue['ok']) {
            Response::error((string) $issue['error'], (int) $issue['status']);
        }

        if (!empty($issue['found']) && !empty($issue['otp'])) {
            $mailResult = EmailService::sendOtpEmail(
                self::$config['mail'] ?? [],
                $email,
                (string) ($issue['name'] ?? 'Learner'),
                (string) $issue['otp'],
                'registration'
            );
            if (!empty($mailResult['configured']) && empty($mailResult['sent'])) {
                AuditService::recordSecurityEvent(
                    null,
                    'auth.otp_delivery_failed',
                    'warning',
                    'SMTP OTP resend failed: ' . (string) ($mailResult['message'] ?? 'Unknown SMTP error'),
                    $request,
                    ['email' => $email]
                );
                Response::error(
                    'Failed to send verification email: ' . (string) ($mailResult['message'] ?? 'SMTP delivery failed.'),
                    502,
                    ['mail_delivery' => $mailResult]
                );
            }
            AuditService::recordSecurityEvent(null, 'auth.otp_sent', 'info', '6-digit email verification OTP issued for pending registration.', $request, ['email' => $email]);
        }

        Response::ok('If a pending registration matches that email, a 6-digit verification OTP has been dispatched.', [
            'mail_delivery' => $mailResult,
            'cooldown_seconds' => PendingRegistrationService::RESEND_COOLDOWN_SECONDS,
        ]);
    }

    public static function verificationStatus(Request $request): void
    {
        $email = PendingRegistrationService::normalizeEmail($request->queryString('email', ''));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Valid email query parameter is required.', 422);
        }

        $mailEnabled = EmailService::isConfigured(self::$config['mail'] ?? []);
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT account_status, email_verified_at FROM users WHERE normalized_email = :email LIMIT 1');
        $stmt->execute(['email' => $email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($user && ($user['account_status'] ?? '') !== 'deleted') {
            $verified = !empty($user['email_verified_at']) && ($user['account_status'] ?? '') === 'active';
            Response::ok('Verification status retrieved.', [
                'verified' => $verified,
                'pending' => false,
                'expired' => false,
                'cooldown_seconds' => 0,
                'mail_enabled' => $mailEnabled,
            ]);
        }

        $pending = PendingRegistrationService::findByEmail($email);
        if ($pending) {
            $cooldown = max(0, PendingRegistrationService::RESEND_COOLDOWN_SECONDS - (int) ($pending['secs_ago'] ?? 0));
            Response::ok('Verification status retrieved.', [
                'verified' => false,
                'pending' => true,
                'expired' => !empty($pending['is_expired']),
                'cooldown_seconds' => $cooldown,
                'mail_enabled' => $mailEnabled,
            ]);
        }

        Response::ok('Verification status retrieved.', [
            'verified' => false,
            'pending' => false,
            'expired' => false,
            'cooldown_seconds' => 0,
            'mail_enabled' => $mailEnabled,
        ]);
    }

    public static function verifyEmailOtp(Request $request): void
    {
        $data = $request->body();
        $email = PendingRegistrationService::normalizeEmail((string) ($data['email'] ?? ''));
        $otp = trim((string) ($data['otp'] ?? ''));

        $errors = Validator::validate(['email' => $email, 'otp' => $otp], [
            'email' => 'required|email|max:191',
            'otp' => 'required|min:6|max:6',
        ]);
        if (!empty($errors)) {
            Response::error('Valid email address and 6-digit OTP code are required.', 422, $errors);
        }

        $appKey = (string) (self::$config['app']['key'] ?? '');
        $check = PendingRegistrationService::verifyAndPromote($email, $otp, $appKey);
        if (!$check['ok']) {
            AuditService::recordSecurityEvent(null, 'auth.otp_failed', 'warning', 'Incorrect or expired pending registration OTP attempt.', $request, ['email' => $email]);
            Response::error((string) $check['error'], (int) $check['status']);
        }

        $uid = (int) $check['user_id'];
        SessionManager::createUserSession($uid, $request, (int) (self::$config['session']['lifetime'] ?? 86400));
        $fullUser = AuthService::getUserWithRbac($uid);

        ActivityLogger::log($uid, 'auth.register', 'user', $uid, 'Verified user registered account', $request);
        AuditService::recordAudit($uid, $uid, 'auth.verify_email_otp', 'Email verified via 6-digit OTP; verified account created', 'success', $request);
        AuditService::recordSecurityEvent($uid, 'auth.verify_email_otp', 'info', 'Verified email address via OTP.', $request);

        Response::ok('Email verified successfully. Your account is now active.', [
            'user' => $fullUser,
            'csrf_token' => SessionManager::csrfToken(),
        ]);
    }

    public static function googleStatus(Request $request): void
    {
        $gCfg = self::$config['google'] ?? [];
        Response::ok('Google OAuth availability.', [
            'google_enabled' => GoogleOAuthService::isConfigured($gCfg),
        ]);
    }

    public static function googleRedirect(Request $request): void
    {
        $gCfg = self::$config['google'] ?? [];
        $frontendUrl = rtrim((string) (self::$config['app']['frontend_url'] ?? 'http://localhost:5173'), '/');

        if (!GoogleOAuthService::isConfigured($gCfg)) {
            $accept = strtolower((string) ($_SERVER['HTTP_ACCEPT'] ?? ''));
            if (str_contains($accept, 'application/json')) {
                Response::error('Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.', 503);
            }
            header('Location: ' . $frontendUrl . '/auth/callback?error=' . urlencode('Google OAuth is not configured on this server.'));
            exit;
        }

        $authUrl = GoogleOAuthService::buildAuthorizationUrl($gCfg);
        header('Location: ' . $authUrl);
        exit;
    }

    public static function googleCallback(Request $request): void
    {
        $gCfg = self::$config['google'] ?? [];
        $frontendUrl = rtrim((string) (self::$config['app']['frontend_url'] ?? 'http://localhost:5173'), '/');

        $redirectError = static function (string $msg) use ($frontendUrl): never {
            header('Location: ' . $frontendUrl . '/auth/callback?error=' . urlencode($msg));
            exit;
        };

        $oauthErr = $request->query('error');
        if (!empty($oauthErr)) {
            $redirectError('Google authentication was cancelled or denied.');
        }

        $state = (string) ($request->query('state') ?? '');
        $code = (string) ($request->query('code') ?? '');
        $stored = $_SESSION['oauth_google'] ?? null;
        unset($_SESSION['oauth_google']);

        if (
            !is_array($stored) ||
            $state === '' ||
            $code === '' ||
            empty($stored['state']) ||
            time() > (int) ($stored['expires_at'] ?? 0) ||
            !hash_equals((string) $stored['state'], $state)
        ) {
            AuditService::recordSecurityEvent(null, 'oauth.invalid_state', 'warning', 'Google OAuth callback failed state/session validation.', $request);
            $redirectError('Invalid or expired Google OAuth state. Please try signing in again.');
        }

        try {
            $tokens = GoogleOAuthService::exchangeCodeForTokens($gCfg, $code, (string) $stored['code_verifier']);
            $profile = GoogleOAuthService::verifyIdToken(
                (string) $tokens['id_token'],
                (string) $gCfg['client_id'],
                (string) $stored['nonce']
            );
            $resolved = GoogleOAuthService::resolveOrProvisionUser($profile, $request);
            $uid = (int) $resolved['user_id'];

            $tfaStmt = Database::connection()->prepare('SELECT two_factor_enabled FROM users WHERE id = :id LIMIT 1');
            $tfaStmt->execute(['id' => $uid]);
            $has2fa = !empty($tfaStmt->fetchColumn());
            if ($has2fa) {
                session_regenerate_id(true);
                $_SESSION['pending_2fa_user_id'] = $uid;
                $_SESSION['pending_2fa_remember'] = false;
                $_SESSION['pending_2fa_expires'] = time() + 300;
                AuditService::recordSecurityEvent($uid, 'auth.2fa_challenge', 'info', '2FA verification challenge issued after Google OAuth.', $request);
                header('Location: ' . $frontendUrl . '/2fa-verify');
                exit;
            }

            SessionManager::createUserSession($uid, $request, (int) (self::$config['session']['lifetime'] ?? 86400));
            Database::connection()
                ->prepare('UPDATE users SET last_login_at = NOW(), last_login_ip = :ip WHERE id = :id')
                ->execute(['ip' => $request->ip(), 'id' => $uid]);

            AuditService::recordLoginAttempt($uid, $profile['email'], true, 'google_oauth', $request);
            AuditService::recordSecurityEvent($uid, 'auth.google_login', 'info', 'Signed in with Google OAuth 2.0.', $request);

            header('Location: ' . $frontendUrl . '/auth/callback?status=success');
            exit;
        } catch (\Throwable $e) {
            AuditService::recordSecurityEvent(null, 'oauth.callback_failed', 'warning', $e->getMessage(), $request);
            $safeErr = ($e instanceof \PDOException)
                ? 'Google sign-in could not be completed due to a temporary server error.'
                : $e->getMessage();
            $redirectError($safeErr);
        }
    }
}
