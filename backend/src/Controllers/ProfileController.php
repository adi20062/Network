<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\SessionManager;
use App\Core\Validator;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\EmailService;
use App\Services\PendingRegistrationService;
use PDO;

/**
 * Handles user profile lifecycle, safe avatar upload, email-change verification, security events, and account deletion.
 */
final class ProfileController
{
    private static array $config = [];

    public static function setConfig(array $config): void
    {
        self::$config = $config;
    }

    public static function show(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $user = AuthService::getUserWithRbac($userId);

        $pdo = Database::connection();
        $settingsStmt = $pdo->prepare('SELECT * FROM user_settings WHERE user_id = :uid LIMIT 1');
        $settingsStmt->execute(['uid' => $userId]);
        $settings = $settingsStmt->fetch(PDO::FETCH_ASSOC) ?: null;

        $secStmt = $pdo->prepare(
            'SELECT id, event_type, severity, description, ip_address, created_at
             FROM security_events WHERE user_id = :uid ORDER BY created_at DESC LIMIT 20'
        );
        $secStmt->execute(['uid' => $userId]);
        $securityEvents = $secStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        Response::ok('Profile retrieved.', [
            'user' => $user,
            'settings' => $settings,
            'security_events' => $securityEvents,
        ]);
    }

    public static function update(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $errors = Validator::validate($data, [
            'full_name' => 'required|min:2|max:120',
            'username' => 'username',
            'bio' => 'max:500',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $pdo = Database::connection();
        $newUsername = isset($data['username']) ? trim((string) $data['username']) : null;
        if ($newUsername !== null && $newUsername !== '') {
            $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(:u) AND id != :id LIMIT 1');
            $dup->execute(['u' => $newUsername, 'id' => $userId]);
            if ($dup->fetch()) {
                Response::error('Username is already in use.', 409, ['username' => ['Username already taken.']]);
            }
        } else {
            $newUsername = null;
        }

        $stmt = $pdo->prepare(
            'UPDATE users
             SET full_name = :name,
                 username = COALESCE(:uname, username),
                 bio = :bio
             WHERE id = :id'
        );
        $stmt->execute([
            'name' => trim((string) $data['full_name']),
            'uname' => $newUsername,
            'bio' => isset($data['bio']) ? trim((string) $data['bio']) : null,
            'id' => $userId,
        ]);

        AuditService::recordAudit($userId, $userId, 'profile.updated', 'Profile details updated', 'success', $request);
        Response::ok('Profile updated.', ['user' => AuthService::getUserWithRbac($userId)]);
    }

    public static function uploadAvatar(Request $request): void
    {
        $userId = (int) AuthContext::id();
        if (empty($_FILES['avatar']) || !is_uploaded_file($_FILES['avatar']['tmp_name'])) {
            Response::error('Valid avatar image file is required.', 422);
        }

        $file = $_FILES['avatar'];
        if (($file['size'] ?? 0) > 2 * 1024 * 1024) {
            Response::error('Avatar file must be 2 MB or smaller.', 422);
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']);
        $allowed = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
        if (!isset($allowed[$mime])) {
            Response::error('Only PNG, JPEG, or WebP images are permitted.', 422);
        }

        if (@getimagesize($file['tmp_name']) === false) {
            Response::error('Uploaded file is not a valid image.', 422);
        }

        $uploadDir = __DIR__ . '/../../../uploads/avatars';
        if (!is_dir($uploadDir)) {
            @mkdir($uploadDir, 0755, true);
        }

        $safeName = 'avatar_' . $userId . '_' . bin2hex(random_bytes(8)) . '.' . $allowed[$mime];
        $destPath = $uploadDir . DIRECTORY_SEPARATOR . $safeName;
        if (!move_uploaded_file($file['tmp_name'], $destPath)) {
            Response::error('Failed to store uploaded avatar.', 500);
        }

        $scriptName = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? ''));
        $basePrefix = rtrim((string) preg_replace('#/api/index\.php$#', '', $scriptName), '/');
        $publicUrl = $basePrefix . '/uploads/avatars/' . $safeName;
        Database::connection()->prepare('UPDATE users SET avatar_url = :url WHERE id = :id')
            ->execute(['url' => $publicUrl, 'id' => $userId]);

        AuditService::recordAudit($userId, $userId, 'profile.avatar_updated', 'Avatar updated', 'success', $request);
        Response::ok('Avatar uploaded.', ['avatar_url' => $publicUrl]);
    }

    public static function requestEmailChange(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $errors = Validator::validate($data, [
            'new_email' => 'required|email|max:191',
            'password' => 'required',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $newEmail = PendingRegistrationService::normalizeEmail((string) $data['new_email']);
        $pdo = Database::connection();

        $uStmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
        $uStmt->execute(['id' => $userId]);
        if (!password_verify((string) $data['password'], (string) $uStmt->fetchColumn())) {
            Response::error('Current password is incorrect.', 401);
        }

        $dup = $pdo->prepare('SELECT id FROM users WHERE (normalized_email = :ne OR email = :email) AND id != :id LIMIT 1');
        $dup->execute(['ne' => $newEmail, 'email' => $newEmail, 'id' => $userId]);
        if ($dup->fetch()) {
            Response::error('That email address is already associated with another account.', 409);
        }

        $pdo->prepare('UPDATE users SET pending_email = :pe WHERE id = :id')->execute(['pe' => $newEmail, 'id' => $userId]);
        $token = AuthService::createVerificationToken($userId, $newEmail);

        $url = rtrim((string) (self::$config['app']['frontend_url'] ?? 'http://localhost:5173'), '/') . '/verify-email?token=' . urlencode($token);
        $mail = EmailService::sendTemplate(
            self::$config['mail'] ?? [],
            $newEmail,
            'Confirm Email Change — NETPROTOCOL EXPLORER',
            'Verify your new email address',
            '<p>Please verify your new email address to complete your profile update.</p>',
            'Confirm New Email',
            $url
        );

        AuditService::recordAudit($userId, $userId, 'profile.email_change_requested', 'Requested email change', 'success', $request);
        AuditService::recordSecurityEvent($userId, 'profile.email_change_requested', 'info', "Requested email update to {$newEmail}.", $request);

        $respData = ['pending_email' => $newEmail, 'mail_delivery' => $mail];
        Response::ok('Email verification sent to your new address.', $respData);
    }

    public static function deleteAccount(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $password = (string) $request->input('password', '');
        if ($password === '') {
            Response::error('Password reauthentication is required to delete your account.', 422);
        }

        if (AuthContext::hasRole('super_admin')) {
            $pdo = Database::connection();
            $countSuper = (int) $pdo->query(
                "SELECT COUNT(*) FROM users u INNER JOIN user_roles ur ON ur.user_id = u.id INNER JOIN roles r ON r.id = ur.role_id
                 WHERE r.name = 'super_admin' AND u.account_status = 'active'"
            )->fetchColumn();
            if ($countSuper <= 1) {
                Response::error('Cannot delete the last active Super Admin account.', 409);
            }
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        if (!password_verify($password, (string) $stmt->fetchColumn())) {
            Response::error('Incorrect password.', 401);
        }

        $pdo->beginTransaction();
        try {
            // Safe soft-deletion preserving immutable audit_logs while anonymizing personal credentials
            $anonSuffix = 'deleted_' . $userId . '_' . bin2hex(random_bytes(4));
            $pdo->prepare(
                "UPDATE users
                 SET status = 'inactive',
                     account_status = 'deleted',
                     email = :email,
                     username = :uname,
                     password_hash = :phash,
                     two_factor_enabled = 0,
                     two_factor_secret_enc = NULL,
                     deleted_at = NOW()
                 WHERE id = :id"
            )->execute([
                'email' => "{$anonSuffix}@deleted.local",
                'uname' => $anonSuffix,
                'phash' => AuthService::hashPassword(bin2hex(random_bytes(24))),
                'id' => $userId,
            ]);
            $pdo->prepare('DELETE FROM user_recovery_codes WHERE user_id = :id')->execute(['id' => $userId]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        SessionManager::revokeAllUserSessions($userId);
        AuditService::recordAudit($userId, $userId, 'profile.account_deleted', 'User account soft-deleted', 'success', $request);
        AuthService::clearRememberCookie(self::$config['session'] ?? []);
        SessionManager::destroy();

        Response::ok('Your account has been deleted and all sessions have been terminated.');
    }
}
