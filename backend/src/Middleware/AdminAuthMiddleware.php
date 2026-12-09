<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\AdminAuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use PDO;

/**
 * Enforces isolated Control Center administrator authentication & granular permissions.
 * Public user sessions ($_SESSION['user_id']) are NEVER accepted here.
 */
final class AdminAuthMiddleware
{
    public static function requireAdmin(): callable
    {
        return static function (Request $request): void {
            $adminId = isset($_SESSION['admin_account_id']) ? (int) $_SESSION['admin_account_id'] : 0;
            if ($adminId <= 0) {
                Response::error('Administrator authentication required.', 401);
            }

            $pdo = Database::connection();
            $sidHash = hash('sha256', session_id());

            $sessStmt = $pdo->prepare(
                'SELECT id, expires_at, revoked_at, last_seen_at
                 FROM admin_sessions
                 WHERE admin_id = :aid AND session_id_hash = :sid
                 LIMIT 1'
            );
            $sessStmt->execute(['aid' => $adminId, 'sid' => $sidHash]);
            $sess = $sessStmt->fetch(PDO::FETCH_ASSOC);

            if (!$sess || !empty($sess['revoked_at']) || strtotime((string) $sess['expires_at']) <= time()) {
                unset($_SESSION['admin_account_id'], $_SESSION['admin_last_activity']);
                Response::error('Administrator session expired or revoked.', 401);
            }

            $idleMins = self::getIntSetting($pdo, 'admin_session_idle_minutes', 30);
            $lastSeen = strtotime((string) $sess['last_seen_at']);
            if ($idleMins > 0 && (time() - $lastSeen) > ($idleMins * 60)) {
                $pdo->prepare('UPDATE admin_sessions SET revoked_at = NOW() WHERE id = :id')
                    ->execute(['id' => (int) $sess['id']]);
                unset($_SESSION['admin_account_id'], $_SESSION['admin_last_activity']);
                Response::error('Administrator session timed out due to inactivity.', 401);
            }

            $admin = self::loadAdminWithPermissions($pdo, $adminId);
            if (!$admin || ($admin['status'] ?? '') !== 'active') {
                unset($_SESSION['admin_account_id']);
                Response::error('Administrator account is inactive or unavailable.', 401);
            }

            $pdo->prepare('UPDATE admin_sessions SET last_seen_at = NOW() WHERE id = :id')
                ->execute(['id' => (int) $sess['id']]);

            AdminAuthContext::set($admin);
        };
    }

    public static function requirePermission(string $permission): callable
    {
        return static function (Request $request) use ($permission): void {
            if (!AdminAuthContext::id()) {
                Response::error('Administrator authentication required.', 401);
            }
            if (!AdminAuthContext::hasPermission($permission)) {
                Response::error("Forbidden: Missing '{$permission}' permission.", 403);
            }
        };
    }

    public static function loadAdminWithPermissions(PDO $pdo, int $adminId): ?array
    {
        $stmt = $pdo->prepare(
            'SELECT a.id, a.uuid, a.full_name, a.username, a.email, a.status, a.last_login_at, a.created_at,
                    r.id AS role_id, r.name AS role_name, r.display_name AS role_display_name, r.hierarchy_level
             FROM admin_accounts a
             JOIN admin_roles r ON r.id = a.role_id
             WHERE a.id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $adminId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }

        $pStmt = $pdo->prepare(
            'SELECT p.name
             FROM admin_role_permissions rp
             JOIN admin_permissions p ON p.id = rp.permission_id
             WHERE rp.role_id = :rid
             ORDER BY p.name ASC'
        );
        $pStmt->execute(['rid' => (int) $row['role_id']]);
        $row['permissions'] = $pStmt->fetchAll(PDO::FETCH_COLUMN) ?: [];
        $row['id'] = (int) $row['id'];
        $row['role_id'] = (int) $row['role_id'];
        $row['hierarchy_level'] = (int) $row['hierarchy_level'];
        $row['is_super_admin'] = ($row['role_name'] === 'SUPER_ADMIN');

        return $row;
    }

    public static function getIntSetting(PDO $pdo, string $key, int $default): int
    {
        $stmt = $pdo->prepare('SELECT setting_value FROM admin_security_settings WHERE setting_key = :k LIMIT 1');
        $stmt->execute(['k' => $key]);
        $val = $stmt->fetchColumn();
        return $val !== false ? max(1, (int) $val) : $default;
    }
}
