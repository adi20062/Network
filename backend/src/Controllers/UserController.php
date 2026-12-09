<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Services\ActivityLogger;
use App\Services\AuthService;
use PDO;

final class UserController
{
    public static function getProfile(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $user = AuthService::getUserWithRbac($userId);

        $pdo = Database::connection();
        $settingsStmt = $pdo->prepare('SELECT * FROM user_settings WHERE user_id = :uid LIMIT 1');
        $settingsStmt->execute(['uid' => $userId]);
        $settings = $settingsStmt->fetch(PDO::FETCH_ASSOC) ?: null;

        Response::ok('Profile retrieved.', [
            'user' => $user,
            'settings' => $settings,
        ]);
    }

    public static function updateProfile(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $errors = Validator::validate($data, [
            'full_name' => 'required|min:2|max:120',
            'bio' => 'max:500',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('UPDATE users SET full_name = :name, bio = :bio WHERE id = :id');
        $stmt->execute([
            'name' => trim((string) $data['full_name']),
            'bio' => isset($data['bio']) ? trim((string) $data['bio']) : null,
            'id' => $userId,
        ]);

        ActivityLogger::log($userId, 'user.profile_updated', 'user', $userId, 'Updated profile details', $request);
        Response::ok('Profile updated.', ['user' => AuthService::getUserWithRbac($userId)]);
    }

    public static function getSettings(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM user_settings WHERE user_id = :uid LIMIT 1');
        $stmt->execute(['uid' => $userId]);
        $settings = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$settings) {
            $pdo->prepare('INSERT INTO user_settings (user_id) VALUES (:uid)')->execute(['uid' => $userId]);
            $stmt->execute(['uid' => $userId]);
            $settings = $stmt->fetch(PDO::FETCH_ASSOC);
        }

        $settings['compact_sidebar'] = (bool) $settings['compact_sidebar'];
        $settings['email_notifications'] = (bool) $settings['email_notifications'];
        $settings['exam_reminders'] = (bool) $settings['exam_reminders'];
        $settings['daily_goal_minutes'] = (int) $settings['daily_goal_minutes'];

        Response::ok('User settings retrieved.', ['settings' => $settings]);
    }

    public static function updateSettings(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $errors = Validator::validate($data, [
            'theme' => 'in:light,dark,system',
            'preferred_code_language' => 'max:40',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO user_settings (user_id, theme, compact_sidebar, email_notifications, exam_reminders, preferred_code_language, daily_goal_minutes)
             VALUES (:uid, :theme, :compact, :email_notif, :exam_rem, :lang, :goal)
             ON DUPLICATE KEY UPDATE
               theme = VALUES(theme),
               compact_sidebar = VALUES(compact_sidebar),
               email_notifications = VALUES(email_notifications),
               exam_reminders = VALUES(exam_reminders),
               preferred_code_language = VALUES(preferred_code_language),
               daily_goal_minutes = VALUES(daily_goal_minutes)'
        );
        $stmt->execute([
            'uid' => $userId,
            'theme' => $data['theme'] ?? 'dark',
            'compact' => (int) filter_var($data['compact_sidebar'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'email_notif' => (int) filter_var($data['email_notifications'] ?? true, FILTER_VALIDATE_BOOLEAN),
            'exam_rem' => (int) filter_var($data['exam_reminders'] ?? true, FILTER_VALIDATE_BOOLEAN),
            'lang' => trim((string) ($data['preferred_code_language'] ?? 'python')),
            'goal' => max(5, min(480, (int) ($data['daily_goal_minutes'] ?? 30))),
        ]);

        self::getSettings($request);
    }

    public static function getNotifications(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, title, message, type, action_url, is_read, read_at, created_at
             FROM notifications WHERE user_id = :uid ORDER BY created_at DESC LIMIT 30'
        );
        $stmt->execute(['uid' => $userId]);
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $unreadCount = 0;
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['is_read'] = (bool) $item['is_read'];
            if (!$item['is_read']) {
                $unreadCount++;
            }
        }

        Response::ok('Notifications retrieved.', [
            'items' => $items,
            'unread_count' => $unreadCount,
        ]);
    }

    public static function markNotificationRead(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $id = $request->param('id');
        $pdo = Database::connection();

        if ($id === 'all') {
            $stmt = $pdo->prepare('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = :uid AND is_read = 0');
            $stmt->execute(['uid' => $userId]);
        } else {
            $stmt = $pdo->prepare('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = :id AND user_id = :uid');
            $stmt->execute(['id' => (int) $id, 'uid' => $userId]);
        }

        Response::ok('Notification updated.');
    }

    public static function getActivity(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, action, entity_type, entity_id, description, ip_address, created_at
             FROM activity_logs WHERE user_id = :uid ORDER BY created_at DESC LIMIT 25'
        );
        $stmt->execute(['uid' => $userId]);
        Response::ok('Recent activity retrieved.', ['items' => $stmt->fetchAll(PDO::FETCH_ASSOC) ?: []]);
    }
}
