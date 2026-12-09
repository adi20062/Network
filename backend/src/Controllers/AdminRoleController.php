<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Services\AuditService;
use PDO;

/**
 * RBAC Role & Permission management with strict anti-escalation & last-Super-Admin guards.
 */
final class AdminRoleController
{
    public static function listRoles(Request $request): void
    {
        $pdo = Database::connection();
        $roles = $pdo->query(
            'SELECT r.id, r.name, r.display_name, r.description, r.hierarchy_level, r.is_system, r.created_at,
                    COUNT(DISTINCT ur.user_id) AS user_count
             FROM roles r
             LEFT JOIN user_roles ur ON ur.role_id = r.id
             GROUP BY r.id
             ORDER BY r.hierarchy_level DESC, r.id ASC'
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $rpRows = $pdo->query(
            'SELECT rp.role_id, p.id AS permission_id, p.name, p.module
             FROM role_permissions rp
             INNER JOIN permissions p ON p.id = rp.permission_id
             ORDER BY p.module ASC, p.name ASC'
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $permsByRole = [];
        foreach ($rpRows as $rp) {
            $permsByRole[(int) $rp['role_id']][] = [
                'id' => (int) $rp['permission_id'],
                'name' => $rp['name'],
                'module' => $rp['module'],
            ];
        }

        foreach ($roles as &$r) {
            $rid = (int) $r['id'];
            $r['id'] = $rid;
            $r['hierarchy_level'] = (int) $r['hierarchy_level'];
            $r['is_system'] = (bool) $r['is_system'];
            $r['user_count'] = (int) $r['user_count'];
            $r['permissions'] = $permsByRole[$rid] ?? [];
        }

        Response::ok('Roles retrieved.', ['items' => $roles]);
    }

    public static function createRole(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, [
            'name' => 'required|min:2|max:50',
            'display_name' => 'required|min:2|max:100',
            'description' => 'max:255',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $name = strtolower(preg_replace('/[^a-zA-Z0-9_]/', '_', trim((string) $data['name'])) ?? '');
        $level = max(1, min(90, (int) ($data['hierarchy_level'] ?? 25)));
        if (!AuthContext::hasRole('super_admin') && $level >= 80) {
            Response::error('Only Super Admin can create high-privilege roles.', 403);
        }

        $pdo = Database::connection();
        $dup = $pdo->prepare('SELECT id FROM roles WHERE name = :name LIMIT 1');
        $dup->execute(['name' => $name]);
        if ($dup->fetch()) {
            Response::error('A role with that name already exists.', 409);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO roles (name, display_name, description, hierarchy_level, is_system)
             VALUES (:name, :dname, :desc, :lvl, 0)'
        );
        $stmt->execute([
            'name' => $name,
            'dname' => trim((string) $data['display_name']),
            'desc' => $data['description'] ?? null,
            'lvl' => $level,
        ]);
        $rid = (int) $pdo->lastInsertId();

        AuditService::recordAudit(AuthContext::id(), null, 'role.created', "Created role {$name}", 'success', $request);
        Response::created('Role created.', ['id' => $rid, 'name' => $name]);
    }

    public static function updateRole(Request $request): void
    {
        $roleId = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM roles WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $roleId]);
        $role = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$role) {
            Response::error('Role not found.', 404);
        }

        if ($role['name'] === 'super_admin' && !AuthContext::hasRole('super_admin')) {
            Response::error('Forbidden: only Super Admin may modify Super Admin role.', 403);
        }

        $data = $request->body();
        $pdo->prepare(
            'UPDATE roles SET display_name = COALESCE(:dname, display_name), description = COALESCE(:desc, description) WHERE id = :id'
        )->execute([
            'dname' => isset($data['display_name']) ? trim((string) $data['display_name']) : null,
            'desc' => $data['description'] ?? null,
            'id' => $roleId,
        ]);

        AuditService::recordAudit(AuthContext::id(), null, 'role.updated', "Updated role {$role['name']}", 'success', $request);
        Response::ok('Role updated.');
    }

    public static function deleteRole(Request $request): void
    {
        $roleId = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT name, is_system FROM roles WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $roleId]);
        $role = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$role) {
            Response::error('Role not found.', 404);
        }
        if (!empty($role['is_system'])) {
            Response::error('System roles cannot be deleted.', 403);
        }

        $pdo->prepare('DELETE FROM roles WHERE id = :id')->execute(['id' => $roleId]);
        AuditService::recordAudit(AuthContext::id(), null, 'role.deleted', "Deleted custom role {$role['name']}", 'success', $request);
        Response::ok('Role deleted.');
    }

    public static function listPermissions(Request $request): void
    {
        $pdo = Database::connection();
        $items = $pdo->query('SELECT id, name, module, description FROM permissions ORDER BY module ASC, name ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$p) {
            $p['id'] = (int) $p['id'];
        }
        Response::ok('Permissions retrieved.', ['items' => $items]);
    }

    public static function assignPermission(Request $request): void
    {
        $roleId = (int) $request->param('id');
        $permId = (int) $request->input('permission_id', 0);
        if ($permId <= 0) {
            Response::error('permission_id is required.', 422);
        }

        $pdo = Database::connection();
        $role = self::fetchRoleOrFail($pdo, $roleId);

        if ($role['name'] === 'super_admin' && !AuthContext::hasRole('super_admin')) {
            AuditService::recordAudit(AuthContext::id(), null, 'role.escalation_blocked', 'Attempted modifying super_admin permissions', 'denied', $request);
            Response::error('Forbidden: Admins cannot modify Super Admin permissions.', 403);
        }

        $permStmt = $pdo->prepare('SELECT name FROM permissions WHERE id = :pid LIMIT 1');
        $permStmt->execute(['pid' => $permId]);
        $permName = $permStmt->fetchColumn();
        if (!$permName) {
            Response::error('Permission not found.', 404);
        }

        $restrictedForNonSuper = ['settings.security', 'roles.create', 'roles.delete'];
        if (in_array($permName, $restrictedForNonSuper, true) && !AuthContext::hasRole('super_admin')) {
            AuditService::recordAudit(AuthContext::id(), null, 'permission.escalation_blocked', "Blocked assigning {$permName}", 'denied', $request);
            Response::error("Only Super Admin may grant '{$permName}' permission.", 403);
        }

        $pdo->prepare('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (:rid, :pid)')
            ->execute(['rid' => $roleId, 'pid' => $permId]);

        AuditService::recordAudit(AuthContext::id(), null, 'permission.assigned', "Assigned {$permName} to {$role['name']}", 'success', $request);
        Response::ok("Permission '{$permName}' assigned to '{$role['name']}'.");
    }

    public static function revokePermission(Request $request): void
    {
        $roleId = (int) $request->param('id');
        $permId = (int) $request->param('permissionId');
        $pdo = Database::connection();
        $role = self::fetchRoleOrFail($pdo, $roleId);

        if ($role['name'] === 'super_admin') {
            Response::error('Super Admin core permissions cannot be stripped.', 403);
        }

        $pdo->prepare('DELETE FROM role_permissions WHERE role_id = :rid AND permission_id = :pid')
            ->execute(['rid' => $roleId, 'pid' => $permId]);

        AuditService::recordAudit(AuthContext::id(), null, 'permission.revoked', "Revoked permission #{$permId} from {$role['name']}", 'success', $request);
        Response::ok('Permission revoked.');
    }

    private static function fetchRoleOrFail(PDO $pdo, int $roleId): array
    {
        $stmt = $pdo->prepare('SELECT * FROM roles WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $roleId]);
        $role = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$role) {
            Response::error('Role not found.', 404);
        }
        return $role;
    }
}
