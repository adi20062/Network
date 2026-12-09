<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AdminAuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Middleware\AdminAuthMiddleware;
use App\Services\SecurityMonitoringService;
use PDO;

/**
 * Isolated Control Center backend APIs for admin dashboard, users, admins, RBAC, protocols, audit logs, and settings.
 */
final class ControlCenterController
{
    public static function dashboard(Request $request): void
    {
        $pdo = Database::connection();

        $totalUsers = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE account_status != 'deleted'")->fetchColumn();
        $activeUsers = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE account_status = 'active'")->fetchColumn();
        $suspendedUsers = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE account_status = 'suspended'")->fetchColumn();
        $newUsers7d = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND account_status != 'deleted'")->fetchColumn();

        $protocolsTotal = (int) $pdo->query('SELECT COUNT(*) FROM protocols')->fetchColumn();
        $protocolsPublished = (int) $pdo->query('SELECT COUNT(*) FROM protocols WHERE is_published = 1')->fetchColumn();
        $languagesCount = (int) $pdo->query('SELECT COUNT(*) FROM programming_languages WHERE is_published = 1')->fetchColumn();
        $technologiesCount = (int) $pdo->query('SELECT COUNT(*) FROM api_technologies WHERE is_published = 1')->fetchColumn();
        $examsCount = (int) $pdo->query('SELECT COUNT(*) FROM exam_questions')->fetchColumn();
        $failedLogins24h = (int) $pdo->query('SELECT COUNT(*) FROM login_attempts WHERE success = 0 AND attempted_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)')->fetchColumn();
        $adminAccountsCount = (int) $pdo->query("SELECT COUNT(*) FROM admin_accounts WHERE status = 'active'")->fetchColumn();
        $simAttemptsCount = (int) $pdo->query('SELECT COUNT(*) FROM protocol_simulator_attempts')->fetchColumn();

        $dailyRegs = $pdo->query(
            "SELECT DATE(created_at) AS day, COUNT(*) AS count
             FROM users
             WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) AND account_status != 'deleted'
             GROUP BY DATE(created_at)
             ORDER BY day ASC"
        )->fetchAll(PDO::FETCH_ASSOC);

        $recentAudits = $pdo->query(
            'SELECT l.id, l.action, l.module, l.target_type, l.target_id, l.details, l.ip_address, l.created_at,
                    a.username AS admin_username, a.email AS admin_email
             FROM admin_audit_logs l
             LEFT JOIN admin_accounts a ON a.id = l.admin_id
             ORDER BY l.id DESC LIMIT 12'
        )->fetchAll(PDO::FETCH_ASSOC);

        Response::ok('Control Center dashboard metrics retrieved.', [
            'metrics' => [
                'total_users' => $totalUsers,
                'active_users' => $activeUsers,
                'suspended_users' => $suspendedUsers,
                'new_users_7d' => $newUsers7d,
                'protocols_total' => $protocolsTotal,
                'protocols_published' => $protocolsPublished,
                'languages_count' => $languagesCount,
                'technologies_count' => $technologiesCount,
                'exam_questions_count' => $examsCount,
                'failed_logins_24h' => $failedLogins24h,
                'active_admins' => $adminAccountsCount,
                'simulator_attempts' => $simAttemptsCount,
            ],
            'daily_registrations' => $dailyRegs,
            'recent_audit_logs' => $recentAudits,
            'system_health' => [
                'db_connected' => true,
                'php_version' => PHP_VERSION,
                'server_time_utc' => gmdate('Y-m-d H:i:s'),
            ],
        ]);
    }

    public static function users(Request $request): void
    {
        $pdo = Database::connection();
        $pag = $request->pagination();
        $search = $request->queryString('search', '');
        $status = $request->queryString('status', '');

        $where = ["u.account_status != 'deleted'"];
        $params = [];
        if ($search !== '') {
            $where[] = '(u.full_name LIKE :s1 OR u.email LIKE :s2 OR u.username LIKE :s3)';
            $like = '%' . $search . '%';
            $params['s1'] = $like;
            $params['s2'] = $like;
            $params['s3'] = $like;
        }
        if (in_array($status, ['active', 'suspended', 'disabled', 'pending_verification'], true)) {
            $where[] = 'u.account_status = :st';
            $params['st'] = $status;
        }

        $whereSql = 'WHERE ' . implode(' AND ', $where);
        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM users u {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT u.id, u.uuid, u.full_name, u.username, u.email, u.account_status, u.auth_provider,
                       u.email_verified_at, u.last_login_at, u.created_at
                FROM users u {$whereSql}
                ORDER BY u.id DESC
                LIMIT :lim OFFSET :off";
        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':lim', (int) $pag['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':off', (int) $pag['offset'], PDO::PARAM_INT);
        $stmt->execute();

        Response::ok('Users retrieved.', [
            'items' => $stmt->fetchAll(PDO::FETCH_ASSOC),
            'meta' => ['page' => $pag['page'], 'limit' => $pag['limit'], 'total' => $total],
        ]);
    }

    public static function updateUserStatus(Request $request): void
    {
        $uid = (int) $request->param('id');
        $newStatus = strtolower(trim((string) $request->input('account_status', '')));
        if (!in_array($newStatus, ['active', 'suspended', 'disabled'], true)) {
            Response::error('Invalid account_status. Expected active, suspended, or disabled.', 422);
        }

        $pdo = Database::connection();
        $chk = $pdo->prepare('SELECT id, email, account_status FROM users WHERE id = :id LIMIT 1');
        $chk->execute(['id' => $uid]);
        $target = $chk->fetch(PDO::FETCH_ASSOC);
        if (!$target || $target['account_status'] === 'deleted') {
            Response::error('User not found.', 404);
        }

        $sysStatus = $newStatus === 'active' ? 'active' : 'inactive';
        $pdo->prepare('UPDATE users SET account_status = :as, status = :st WHERE id = :id')
            ->execute(['as' => $newStatus, 'st' => $sysStatus, 'id' => $uid]);

        AdminAuthController::recordAudit(
            $pdo,
            AdminAuthContext::id(),
            'user.status_updated',
            'users',
            'user',
            (string) $uid,
            "Changed status of {$target['email']} from {$target['account_status']} to {$newStatus}",
            $request
        );

        Response::ok("User status updated to {$newStatus}.");
    }

    public static function deleteUser(Request $request): void
    {
        $uid = (int) $request->param('id');
        $pdo = Database::connection();
        $chk = $pdo->prepare('SELECT id, email, account_status FROM users WHERE id = :id LIMIT 1');
        $chk->execute(['id' => $uid]);
        $target = $chk->fetch(PDO::FETCH_ASSOC);
        if (!$target || $target['account_status'] === 'deleted') {
            Response::error('User not found.', 404);
        }

        $pdo->prepare("UPDATE users SET account_status = 'deleted', status = 'inactive' WHERE id = :id")
            ->execute(['id' => $uid]);

        AdminAuthController::recordAudit(
            $pdo,
            AdminAuthContext::id(),
            'user.deleted',
            'users',
            'user',
            (string) $uid,
            "Soft-deleted user {$target['email']}",
            $request
        );

        Response::ok('User account soft-deleted.');
    }

    public static function admins(Request $request): void
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT a.id, a.uuid, a.full_name, a.username, a.email, a.status, a.last_login_at, a.created_at,
                    r.id AS role_id, r.name AS role_name, r.display_name AS role_display_name
             FROM admin_accounts a
             JOIN admin_roles r ON r.id = a.role_id
             ORDER BY r.hierarchy_level DESC, a.id ASC'
        )->fetchAll(PDO::FETCH_ASSOC);

        Response::ok('Administrator accounts retrieved.', ['items' => $rows]);
    }

    public static function createAdmin(Request $request): void
    {
        $data = $request->body();
        $fullName = trim((string) ($data['full_name'] ?? ''));
        $username = trim((string) ($data['username'] ?? ''));
        $email = strtolower(trim((string) ($data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');
        $roleId = (int) ($data['role_id'] ?? 0);

        $pdo = Database::connection();
        $minLen = AdminAuthMiddleware::getIntSetting($pdo, 'admin_password_min_length', 12);

        if (strlen($fullName) < 2 || !preg_match('/^[a-zA-Z0-9_]{3,40}$/', $username) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Valid full_name, username (3-40 chars), and email are required.', 422);
        }
        if (strlen($password) < $minLen || !preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/\d/', $password)) {
            Response::error("Password must be at least {$minLen} chars with uppercase, lowercase, and numeric characters.", 422);
        }

        $roleStmt = $pdo->prepare('SELECT id, name FROM admin_roles WHERE id = :id LIMIT 1');
        $roleStmt->execute(['id' => $roleId]);
        $role = $roleStmt->fetch(PDO::FETCH_ASSOC);
        if (!$role) {
            Response::error('Invalid admin role_id.', 422);
        }

        if ($role['name'] === 'SUPER_ADMIN' && !AdminAuthContext::isSuperAdmin()) {
            Response::error('Forbidden: Only SUPER_ADMIN can provision another SUPER_ADMIN.', 403);
        }

        $dup = $pdo->prepare('SELECT id FROM admin_accounts WHERE email = :e OR LOWER(username) = LOWER(:u) LIMIT 1');
        $dup->execute(['e' => $email, 'u' => $username]);
        if ($dup->fetch()) {
            Response::error('An administrator account with that email or username already exists.', 409);
        }

        $uuidBytes = random_bytes(16);
        $uuidBytes[6] = chr((ord($uuidBytes[6]) & 0x0f) | 0x40);
        $uuidBytes[8] = chr((ord($uuidBytes[8]) & 0x3f) | 0x80);
        $uuid = vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($uuidBytes), 4));

        $pdo->prepare(
            "INSERT INTO admin_accounts (uuid, full_name, username, email, password_hash, role_id, status, password_changed_at)
             VALUES (:uuid, :fn, :un, :em, :ph, :rid, 'active', NOW())"
        )->execute([
            'uuid' => $uuid,
            'fn' => $fullName,
            'un' => $username,
            'em' => $email,
            'ph' => password_hash($password, PASSWORD_DEFAULT),
            'rid' => $roleId,
        ]);
        $newId = (int) $pdo->lastInsertId();

        AdminAuthController::recordAudit(
            $pdo,
            AdminAuthContext::id(),
            'admin.created',
            'admins',
            'admin_account',
            (string) $newId,
            "Provisioned {$role['name']} account for {$email}",
            $request
        );

        Response::created('Administrator account created.', ['id' => $newId]);
    }

    public static function updateAdmin(Request $request): void
    {
        $targetId = (int) $request->param('id');
        $actorId = (int) AdminAuthContext::id();
        $data = $request->body();

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT a.id, a.email, a.status, a.role_id, r.name AS role_name
             FROM admin_accounts a JOIN admin_roles r ON r.id = a.role_id
             WHERE a.id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $targetId]);
        $target = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$target) {
            Response::error('Administrator account not found.', 404);
        }

        $nextRoleId = isset($data['role_id']) ? (int) $data['role_id'] : (int) $target['role_id'];
        $nextStatus = isset($data['status']) ? strtolower(trim((string) $data['status'])) : (string) $target['status'];
        if (!in_array($nextStatus, ['active', 'suspended', 'disabled'], true)) {
            Response::error('Invalid status value.', 422);
        }

        if ($targetId === $actorId && ($nextRoleId !== (int) $target['role_id'] || $nextStatus !== 'active')) {
            Response::error('Administrators cannot modify their own role or deactivate themselves.', 403);
        }

        $roleStmt = $pdo->prepare('SELECT id, name FROM admin_roles WHERE id = :id LIMIT 1');
        $roleStmt->execute(['id' => $nextRoleId]);
        $nextRole = $roleStmt->fetch(PDO::FETCH_ASSOC);
        if (!$nextRole) {
            Response::error('Invalid target role_id.', 422);
        }

        if (($target['role_name'] === 'SUPER_ADMIN' || $nextRole['name'] === 'SUPER_ADMIN') && !AdminAuthContext::isSuperAdmin()) {
            Response::error('Forbidden: Only SUPER_ADMIN can modify SUPER_ADMIN privileges.', 403);
        }

        // Prevent demoting or disabling the last active SUPER_ADMIN
        if ($target['role_name'] === 'SUPER_ADMIN' && ($nextRole['name'] !== 'SUPER_ADMIN' || $nextStatus !== 'active')) {
            $activeSupers = (int) $pdo->query(
                "SELECT COUNT(*) FROM admin_accounts a
                 JOIN admin_roles r ON r.id = a.role_id
                 WHERE r.name = 'SUPER_ADMIN' AND a.status = 'active'"
            )->fetchColumn();
            if ($activeSupers <= 1) {
                Response::error('Cannot demote or deactivate the last active SUPER_ADMIN account.', 409);
            }
        }

        $pdo->prepare('UPDATE admin_accounts SET role_id = :rid, status = :st WHERE id = :id')
            ->execute(['rid' => $nextRoleId, 'st' => $nextStatus, 'id' => $targetId]);

        if ($nextStatus !== 'active') {
            $pdo->prepare('UPDATE admin_sessions SET revoked_at = NOW() WHERE admin_id = :aid AND revoked_at IS NULL')
                ->execute(['aid' => $targetId]);
        }

        AdminAuthController::recordAudit(
            $pdo,
            $actorId,
            'admin.updated',
            'admins',
            'admin_account',
            (string) $targetId,
            "Updated {$target['email']} -> role={$nextRole['name']}, status={$nextStatus}",
            $request
        );

        Response::ok('Administrator account updated.');
    }

    public static function roles(Request $request): void
    {
        $pdo = Database::connection();
        $roles = $pdo->query('SELECT * FROM admin_roles ORDER BY hierarchy_level DESC')->fetchAll(PDO::FETCH_ASSOC);
        $perms = $pdo->query('SELECT * FROM admin_permissions ORDER BY module ASC, name ASC')->fetchAll(PDO::FETCH_ASSOC);
        $maps = $pdo->query('SELECT role_id, permission_id FROM admin_role_permissions')->fetchAll(PDO::FETCH_ASSOC);

        $rolePerms = [];
        foreach ($maps as $m) {
            $rolePerms[(int) $m['role_id']][] = (int) $m['permission_id'];
        }
        foreach ($roles as &$r) {
            $r['permission_ids'] = $rolePerms[(int) $r['id']] ?? [];
        }

        Response::ok('Admin roles and permissions retrieved.', [
            'roles' => $roles,
            'permissions' => $perms,
        ]);
    }

    public static function protocols(Request $request): void
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT p.id, p.slug, p.name, p.osi_layer, p.default_port, p.is_published, p.updated_at,
                    c.name AS category_name,
                    (SELECT COUNT(*) FROM learning_progress lp WHERE lp.protocol_id = p.id) AS learners_count
             FROM protocols p
             LEFT JOIN categories c ON c.id = p.category_id
             ORDER BY p.id ASC'
        )->fetchAll(PDO::FETCH_ASSOC);

        Response::ok('Control Center protocols retrieved.', ['items' => $rows]);
    }

    public static function toggleProtocol(Request $request): void
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id, slug, is_published FROM protocols WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Protocol not found.', 404);
        }

        $next = !empty($row['is_published']) ? 0 : 1;
        $pdo->prepare('UPDATE protocols SET is_published = :pub WHERE id = :id')->execute(['pub' => $next, 'id' => $id]);

        AdminAuthController::recordAudit(
            $pdo,
            AdminAuthContext::id(),
            'protocol.visibility_toggled',
            'protocols',
            'protocol',
            (string) $id,
            "Set {$row['slug']} is_published={$next}",
            $request
        );

        Response::ok('Protocol publication status updated.', ['is_published' => (bool) $next]);
    }

    public static function auditLogs(Request $request): void
    {
        $pdo = Database::connection();
        $pag = $request->pagination();
        $module = trim((string) $request->query('module', ''));

        $whereSql = '';
        $params = [];
        if ($module !== '') {
            $whereSql = 'WHERE l.module = :mod';
            $params['mod'] = $module;
        }

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM admin_audit_logs l {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT l.*, a.username AS admin_username, a.email AS admin_email
             FROM admin_audit_logs l
             LEFT JOIN admin_accounts a ON a.id = l.admin_id
             {$whereSql}
             ORDER BY l.id DESC
             LIMIT :lim OFFSET :off"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':lim', (int) $pag['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':off', (int) $pag['offset'], PDO::PARAM_INT);
        $stmt->execute();

        Response::ok('Audit logs retrieved.', [
            'items' => $stmt->fetchAll(PDO::FETCH_ASSOC),
            'meta' => ['page' => $pag['page'], 'limit' => $pag['limit'], 'total' => $total],
        ]);
    }

    public static function settings(Request $request): void
    {
        $pdo = Database::connection();
        $rows = $pdo->query('SELECT setting_key, setting_value, updated_at FROM admin_security_settings ORDER BY setting_key ASC')->fetchAll(PDO::FETCH_ASSOC);
        $map = [];
        foreach ($rows as $r) {
            $map[$r['setting_key']] = $r['setting_value'];
        }
        Response::ok('Admin security settings retrieved.', ['settings' => $map]);
    }

    public static function updateSettings(Request $request): void
    {
        $data = $request->body();
        $bounds = [
            'admin_session_idle_minutes' => [5, 240],
            'admin_session_lifetime_hours' => [1, 72],
            'admin_max_failed_attempts' => [3, 15],
            'admin_lockout_minutes' => [5, 120],
            'admin_password_min_length' => [10, 64],
        ];

        $pdo = Database::connection();
        $adminId = AdminAuthContext::id();
        $stmt = $pdo->prepare(
            'INSERT INTO admin_security_settings (setting_key, setting_value, updated_by_admin_id)
             VALUES (:k, :v, :aid)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by_admin_id = VALUES(updated_by_admin_id)'
        );

        foreach ($bounds as $key => [$min, $max]) {
            if (array_key_exists($key, $data)) {
                $val = max($min, min($max, (int) $data[$key]));
                $stmt->execute(['k' => $key, 'v' => (string) $val, 'aid' => $adminId]);
            }
        }

        AdminAuthController::recordAudit($pdo, $adminId, 'settings.updated', 'settings', 'admin_security_settings', null, 'Updated security settings', $request);
        Response::ok('Security settings updated.');
    }

    public static function security(Request $request): void
    {
        $limit = (int) $request->query('limit', 25);
        Response::ok('Security monitoring telemetry retrieved.', SecurityMonitoringService::getAnalytics($limit));
    }
}
