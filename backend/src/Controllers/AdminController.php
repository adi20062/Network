<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\SessionManager;
use App\Core\Validator;
use App\Services\ActivityLogger;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\SecurityMonitoringService;
use PDO;

final class AdminController
{
    public static function overview(Request $request): void
    {
        $pdo = Database::connection();

        $counts = [
            'users' => (int) $pdo->query("SELECT COUNT(*) FROM users WHERE account_status != 'deleted'")->fetchColumn(),
            'active_users' => (int) $pdo->query("SELECT COUNT(*) FROM users WHERE account_status = 'active'")->fetchColumn(),
            'protocols' => (int) $pdo->query('SELECT COUNT(*) FROM protocols')->fetchColumn(),
            'categories' => (int) $pdo->query('SELECT COUNT(*) FROM categories')->fetchColumn(),
            'languages' => (int) $pdo->query('SELECT COUNT(*) FROM programming_languages')->fetchColumn(),
            'technologies' => (int) $pdo->query('SELECT COUNT(*) FROM api_technologies')->fetchColumn(),
            'tools' => (int) $pdo->query('SELECT COUNT(*) FROM network_tools')->fetchColumn(),
            'projects' => (int) $pdo->query('SELECT COUNT(*) FROM projects')->fetchColumn(),
            'exam_questions' => (int) $pdo->query('SELECT COUNT(*) FROM exam_questions')->fetchColumn(),
            'exam_attempts' => (int) $pdo->query('SELECT COUNT(*) FROM exam_attempts')->fetchColumn(),
        ];

        $categoryStats = $pdo->query(
            'SELECT c.name AS label, COUNT(p.id) AS value
             FROM categories c
             LEFT JOIN protocols p ON p.category_id = c.id
             GROUP BY c.id
             ORDER BY value DESC'
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $recentLogs = $pdo->query(
            'SELECT al.id, al.event_type AS action, al.action AS description, al.outcome, al.ip_address, al.created_at,
                    u.username, u.email
             FROM audit_logs al
             LEFT JOIN users u ON u.id = al.actor_user_id
             ORDER BY al.created_at DESC
             LIMIT 12'
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];

        Response::ok('Admin overview retrieved.', [
            'counts' => $counts,
            'category_breakdown' => $categoryStats,
            'recent_activity' => $recentLogs,
        ]);
    }

    public static function users(Request $request): void
    {
        $pagination = $request->pagination(15);
        $search = $request->queryString('search', '');
        $roleFilter = $request->queryString('role', '');
        $statusFilter = $request->queryString('status', '');

        $pdo = Database::connection();
        $where = ['1 = 1'];
        $params = [];

        if ($search !== '') {
            $where[] = '(u.full_name LIKE :q1 OR u.username LIKE :q2 OR u.email LIKE :q3)';
            $term = "%{$search}%";
            $params['q1'] = $term;
            $params['q2'] = $term;
            $params['q3'] = $term;
        }
        if ($statusFilter !== '') {
            $where[] = 'u.account_status = :astatus';
            $params['astatus'] = $statusFilter;
        }
        if ($roleFilter !== '') {
            $where[] = 'EXISTS (SELECT 1 FROM user_roles urf INNER JOIN roles rf ON rf.id = urf.role_id WHERE urf.user_id = u.id AND rf.name = :rfilter)';
            $params['rfilter'] = $roleFilter;
        }

        $whereSql = implode(' AND ', $where);
        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM users u WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT u.id, u.uuid, u.full_name, u.username, u.email, u.status, u.account_status,
                       u.email_verified_at, u.two_factor_enabled, u.last_login_at, u.created_at,
                       GROUP_CONCAT(r.name ORDER BY r.hierarchy_level DESC SEPARATOR ',') AS roles_csv
                FROM users u
                LEFT JOIN user_roles ur ON ur.user_id = u.id
                LEFT JOIN roles r ON r.id = ur.role_id
                WHERE {$whereSql}
                GROUP BY u.id
                ORDER BY u.created_at DESC
                LIMIT :limit OFFSET :offset";
        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':limit', (int) $pagination['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':offset', (int) $pagination['offset'], PDO::PARAM_INT);
        $stmt->execute();

        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['two_factor_enabled'] = (bool) $item['two_factor_enabled'];
            $item['roles'] = $item['roles_csv'] ? explode(',', (string) $item['roles_csv']) : [];
            unset($item['roles_csv']);
        }

        Response::ok('Users retrieved.', [
            'items' => $items,
            'pagination' => [
                'page' => $pagination['page'],
                'limit' => $pagination['limit'],
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $pagination['limit'])),
            ],
        ]);
    }

    public static function showUser(Request $request): void
    {
        $targetId = (int) $request->param('id');
        $user = AuthService::getUserWithRbac($targetId);
        if (!$user) {
            Response::error('User not found.', 404);
        }

        $pdo = Database::connection();
        $secStmt = $pdo->prepare(
            'SELECT id, event_type, severity, description, ip_address, created_at
             FROM security_events WHERE user_id = :uid ORDER BY created_at DESC LIMIT 20'
        );
        $secStmt->execute(['uid' => $targetId]);
        $securityEvents = $secStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $actStmt = $pdo->prepare(
            'SELECT id, action, entity_type, description, ip_address, created_at
             FROM activity_logs WHERE user_id = :uid ORDER BY created_at DESC LIMIT 20'
        );
        $actStmt->execute(['uid' => $targetId]);
        $activity = $actStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        Response::ok('User detail retrieved.', [
            'user' => $user,
            'security_events' => $securityEvents,
            'activity' => $activity,
        ]);
    }

    public static function updateUser(Request $request): void
    {
        $targetId = (int) $request->param('id');
        $target = AuthService::getUserWithRbac($targetId);
        if (!$target) {
            Response::error('User not found.', 404);
        }

        if (!empty($target['is_super_admin']) && !AuthContext::hasRole('super_admin')) {
            AuditService::recordAudit(AuthContext::id(), $targetId, 'admin.escalation_blocked', 'Admin attempted modifying Super Admin user', 'denied', $request);
            Response::error('Forbidden: Admins cannot modify Super Admin accounts.', 403);
        }

        $data = $request->body();
        $errors = Validator::validate($data, [
            'full_name' => 'min:2|max:120',
            'account_status' => 'in:pending_verification,active,suspended,disabled',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $pdo = Database::connection();
        $nextStatus = $data['account_status'] ?? null;
        $legacyStatus = null;
        if ($nextStatus !== null) {
            $legacyStatus = $nextStatus === 'active' ? 'active' : ($nextStatus === 'suspended' ? 'suspended' : 'inactive');
        }

        $pdo->prepare(
            'UPDATE users
             SET full_name = COALESCE(:fname, full_name),
                 account_status = COALESCE(:astatus, account_status),
                 status = COALESCE(:lstatus, status)
             WHERE id = :id'
        )->execute([
            'fname' => isset($data['full_name']) ? trim((string) $data['full_name']) : null,
            'astatus' => $nextStatus,
            'lstatus' => $legacyStatus,
            'id' => $targetId,
        ]);

        if ($nextStatus !== null && $nextStatus !== 'active') {
            SessionManager::revokeAllUserSessions($targetId);
        }

        AuditService::recordAudit(AuthContext::id(), $targetId, 'admin.user_updated', 'Updated user profile/status', 'success', $request);
        Response::ok('User updated.', ['user' => AuthService::getUserWithRbac($targetId)]);
    }

    public static function suspendUser(Request $request): void
    {
        $targetId = (int) $request->param('id');
        if ($targetId === (int) AuthContext::id()) {
            Response::error('You cannot suspend your own account.', 400);
        }

        $target = AuthService::getUserWithRbac($targetId);
        if (!$target) {
            Response::error('User not found.', 404);
        }
        if (!empty($target['is_super_admin']) && !AuthContext::hasRole('super_admin')) {
            AuditService::recordAudit(AuthContext::id(), $targetId, 'admin.escalation_blocked', 'Attempted suspending Super Admin', 'denied', $request);
            Response::error('Forbidden: Admins cannot suspend Super Admin accounts.', 403);
        }

        $pdo = Database::connection();
        $pdo->prepare("UPDATE users SET account_status = 'suspended', status = 'suspended' WHERE id = :id")
            ->execute(['id' => $targetId]);
        SessionManager::revokeAllUserSessions($targetId);

        AuditService::recordAudit(AuthContext::id(), $targetId, 'admin.user_suspended', 'Account suspended', 'success', $request);
        AuditService::recordSecurityEvent($targetId, 'account.suspended', 'critical', 'Account suspended by administrator.', $request);
        Response::ok('User suspended and all active sessions revoked.');
    }

    public static function restoreUser(Request $request): void
    {
        $targetId = (int) $request->param('id');
        $target = AuthService::getUserWithRbac($targetId);
        if (!$target) {
            Response::error('User not found.', 404);
        }
        if (($target['account_status'] ?? '') === 'deleted') {
            Response::error('Deleted accounts cannot be restored.', 409);
        }

        $pdo = Database::connection();
        $pdo->prepare("UPDATE users SET account_status = 'active', status = 'active', failed_login_attempts = 0, locked_until = NULL WHERE id = :id")
            ->execute(['id' => $targetId]);

        AuditService::recordAudit(AuthContext::id(), $targetId, 'admin.user_restored', 'Account restored to active', 'success', $request);
        AuditService::recordSecurityEvent($targetId, 'account.restored', 'info', 'Account restored by administrator/support.', $request);
        Response::ok('User account restored.');
    }

    public static function updateUserRole(Request $request): void
    {
        $targetUserId = (int) $request->param('id');
        $roleName = trim((string) $request->input('role', ''));
        if ($roleName === '') {
            Response::error('role is required.', 422);
        }

        $pdo = Database::connection();
        $roleStmt = $pdo->prepare('SELECT id, name, hierarchy_level FROM roles WHERE name = :name LIMIT 1');
        $roleStmt->execute(['name' => $roleName]);
        $targetRole = $roleStmt->fetch(PDO::FETCH_ASSOC);
        if (!$targetRole) {
            Response::error('Role not found.', 404);
        }

        $targetUser = AuthService::getUserWithRbac($targetUserId);
        if (!$targetUser) {
            Response::error('User not found.', 404);
        }

        // Privilege-escalation guards
        if (($targetRole['name'] === 'super_admin' || !empty($targetUser['is_super_admin'])) && !AuthContext::hasRole('super_admin')) {
            AuditService::recordAudit(AuthContext::id(), $targetUserId, 'role.escalation_blocked', "Blocked role change to {$roleName}", 'denied', $request);
            Response::error('Forbidden: only Super Admin can assign or modify Super Admin roles.', 403);
        }

        // Prevent self-escalation to higher privilege
        $actor = AuthContext::user();
        if ($targetUserId === (int) $actor['id'] && (int) $targetRole['hierarchy_level'] > (int) ($actor['hierarchy_level'] ?? 0)) {
            AuditService::recordAudit(AuthContext::id(), $targetUserId, 'role.self_escalation_blocked', "Blocked self-escalation to {$roleName}", 'denied', $request);
            Response::error('Forbidden: self-privilege escalation is not permitted.', 403);
        }

        // Prevent removing the last active Super Admin
        if (!empty($targetUser['is_super_admin']) && $roleName !== 'super_admin') {
            $superCount = (int) $pdo->query(
                "SELECT COUNT(*) FROM users u INNER JOIN user_roles ur ON ur.user_id = u.id INNER JOIN roles r ON r.id = ur.role_id
                 WHERE r.name = 'super_admin' AND u.account_status = 'active'"
            )->fetchColumn();
            if ($superCount <= 1) {
                Response::error('Cannot demote the last active Super Admin.', 409);
            }
        }

        $pdo->beginTransaction();
        try {
            $pdo->prepare('DELETE FROM user_roles WHERE user_id = :uid')->execute(['uid' => $targetUserId]);
            $pdo->prepare('INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES (:uid, :rid, :by)')
                ->execute(['uid' => $targetUserId, 'rid' => (int) $targetRole['id'], 'by' => AuthContext::id()]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        AuditService::recordAudit(AuthContext::id(), $targetUserId, 'role.assigned', "Assigned role {$roleName}", 'success', $request);
        ActivityLogger::log(AuthContext::id(), 'admin.user_role_updated', 'user', $targetUserId, "Changed user #{$targetUserId} role to {$roleName}", $request);
        Response::ok('User role updated.', ['user_id' => $targetUserId, 'role' => $roleName]);
    }

    public static function updateUserStatus(Request $request): void
    {
        $targetUserId = (int) $request->param('id');
        $status = trim((string) $request->input('status', ''));
        $errors = Validator::validate(['status' => $status], ['status' => 'required|in:active,inactive,suspended,disabled']);
        if (!empty($errors)) {
            Response::error('Invalid status.', 422, $errors);
        }

        if ($targetUserId === (int) AuthContext::id() && $status !== 'active') {
            Response::error('You cannot deactivate or suspend your own account.', 400);
        }

        $targetUser = AuthService::getUserWithRbac($targetUserId);
        if (!$targetUser) {
            Response::error('User not found.', 404);
        }
        if (!empty($targetUser['is_super_admin']) && !AuthContext::hasRole('super_admin')) {
            Response::error('Forbidden: Admins cannot change Super Admin status.', 403);
        }

        $acctStatus = $status === 'inactive' ? 'disabled' : $status;
        $legacyStatus = $status === 'disabled' ? 'inactive' : $status;

        $pdo = Database::connection();
        $pdo->prepare('UPDATE users SET status = :status, account_status = :astatus WHERE id = :id')
            ->execute(['status' => $legacyStatus, 'astatus' => $acctStatus, 'id' => $targetUserId]);

        if ($acctStatus !== 'active') {
            SessionManager::revokeAllUserSessions($targetUserId);
        }

        AuditService::recordAudit(AuthContext::id(), $targetUserId, 'admin.user_status_updated', "Status changed to {$acctStatus}", 'success', $request);
        Response::ok('User status updated.', ['user_id' => $targetUserId, 'status' => $acctStatus]);
    }

    public static function createCategory(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, ['name' => 'required|min:2|max:100', 'slug' => 'required|slug|max:120']);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare('INSERT INTO categories (name, slug, description, sort_order) VALUES (:name, :slug, :desc, :ord)');
        $stmt->execute([
            'name' => trim((string) $data['name']),
            'slug' => trim((string) $data['slug']),
            'desc' => $data['description'] ?? null,
            'ord' => (int) ($data['sort_order'] ?? 10),
        ]);
        Response::created('Category created.', ['id' => (int) $pdo->lastInsertId()]);
    }

    public static function deleteCategory(Request $request): void
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $inUse = $pdo->prepare('SELECT COUNT(*) FROM protocols WHERE category_id = :id');
        $inUse->execute(['id' => $id]);
        if ((int) $inUse->fetchColumn() > 0) {
            Response::error('Cannot delete category while protocols belong to it.', 409);
        }
        $pdo->prepare('DELETE FROM categories WHERE id = :id')->execute(['id' => $id]);
        Response::ok('Category deleted.');
    }

    public static function createLanguage(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, [
            'name' => 'required|min:1|max:80',
            'slug' => 'required|slug|max:100',
            'networking_strength' => 'required|max:160',
            'description' => 'required',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO programming_languages (name, slug, icon_code, paradigm, category, networking_strength, ecosystem_libraries, description, sample_code, difficulty)
             VALUES (:name, :slug, :icon, :paradigm, :cat, :strength, :libs, :desc, :code, :diff)'
        );
        $stmt->execute([
            'name' => trim((string) $data['name']),
            'slug' => trim((string) $data['slug']),
            'icon' => strtoupper(substr((string) ($data['icon_code'] ?? $data['slug']), 0, 5)),
            'paradigm' => $data['paradigm'] ?? 'Multi-paradigm',
            'cat' => $data['category'] ?? 'General Purpose',
            'strength' => trim((string) $data['networking_strength']),
            'libs' => $data['ecosystem_libraries'] ?? null,
            'desc' => trim((string) $data['description']),
            'code' => $data['sample_code'] ?? '',
            'diff' => $data['difficulty'] ?? 'Intermediate',
        ]);
        Response::created('Language created.', ['id' => (int) $pdo->lastInsertId()]);
    }

    public static function deleteLanguage(Request $request): void
    {
        $id = (int) $request->param('id');
        Database::connection()->prepare('DELETE FROM programming_languages WHERE id = :id')->execute(['id' => $id]);
        Response::ok('Language deleted.');
    }

    public static function createTechnology(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, [
            'name' => 'required|max:100',
            'slug' => 'required|slug|max:120',
            'architecture_style' => 'required|max:80',
            'transport_layer' => 'required|max:80',
            'data_format' => 'required|max:80',
            'summary' => 'required|max:500',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO api_technologies (name, slug, architecture_style, transport_layer, data_format, summary, definition, use_cases, security_considerations)
             VALUES (:name, :slug, :arch, :trans, :fmt, :summary, :def, :uc, :sec)'
        );
        $stmt->execute([
            'name' => trim((string) $data['name']),
            'slug' => trim((string) $data['slug']),
            'arch' => trim((string) $data['architecture_style']),
            'trans' => trim((string) $data['transport_layer']),
            'fmt' => trim((string) $data['data_format']),
            'summary' => trim((string) $data['summary']),
            'def' => $data['definition'] ?? $data['summary'],
            'uc' => $data['use_cases'] ?? null,
            'sec' => $data['security_considerations'] ?? null,
        ]);
        Response::created('API technology created.', ['id' => (int) $pdo->lastInsertId()]);
    }

    public static function deleteTechnology(Request $request): void
    {
        $id = (int) $request->param('id');
        Database::connection()->prepare('DELETE FROM api_technologies WHERE id = :id')->execute(['id' => $id]);
        Response::ok('API technology deleted.');
    }

    public static function createProject(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, [
            'title' => 'required|max:160',
            'slug' => 'required|slug|max:180',
            'protocols_covered' => 'required|max:255',
            'summary' => 'required|max:500',
            'objectives' => 'required',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO projects (title, slug, difficulty, estimated_hours, protocols_covered, summary, objectives)
             VALUES (:title, :slug, :diff, :hours, :protos, :summary, :obj)'
        );
        $stmt->execute([
            'title' => trim((string) $data['title']),
            'slug' => trim((string) $data['slug']),
            'diff' => $data['difficulty'] ?? 'Intermediate',
            'hours' => (float) ($data['estimated_hours'] ?? 4.0),
            'protos' => trim((string) $data['protocols_covered']),
            'summary' => trim((string) $data['summary']),
            'obj' => trim((string) $data['objectives']),
        ]);
        Response::created('Project created.', ['id' => (int) $pdo->lastInsertId()]);
    }

    public static function deleteProject(Request $request): void
    {
        $id = (int) $request->param('id');
        Database::connection()->prepare('DELETE FROM projects WHERE id = :id')->execute(['id' => $id]);
        Response::ok('Project deleted.');
    }

    public static function listQuestions(Request $request): void
    {
        $pagination = $request->pagination(20);
        $categoryId = (int) $request->query('category_id', 0);
        $search = trim((string) $request->query('search', ''));
        $where = ['1 = 1'];
        $params = [];
        if ($categoryId > 0) {
            $where[] = 'eq.exam_category_id = :cid';
            $params['cid'] = $categoryId;
        }
        if ($search !== '') {
            $where[] = '(eq.question_text LIKE :q1 OR eq.topic LIKE :q2)';
            $params['q1'] = "%{$search}%";
            $params['q2'] = "%{$search}%";
        }
        $whereSql = implode(' AND ', $where);
        $pdo = Database::connection();

        $cStmt = $pdo->prepare("SELECT COUNT(*) FROM exam_questions eq WHERE {$whereSql}");
        $cStmt->execute($params);
        $total = (int) $cStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT eq.*, ec.name AS category_name
             FROM exam_questions eq
             INNER JOIN exam_categories ec ON ec.id = eq.exam_category_id
             WHERE {$whereSql}
             ORDER BY eq.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':limit', (int) $pagination['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':offset', (int) $pagination['offset'], PDO::PARAM_INT);
        $stmt->execute();

        Response::ok('Exam questions retrieved.', [
            'items' => $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [],
            'pagination' => [
                'page' => $pagination['page'],
                'limit' => $pagination['limit'],
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $pagination['limit'])),
            ],
        ]);
    }

    public static function createQuestion(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, [
            'exam_category_id' => 'required',
            'question_text' => 'required|min:10',
            'explanation' => 'required|min:5',
            'difficulty' => 'required|in:Beginner,Intermediate,Advanced',
        ]);
        $options = $data['options'] ?? [];
        if (!empty($errors) || !is_array($options) || count($options) < 2) {
            Response::error('Question text, explanation, category, and at least 2 options are required.', 422, $errors);
        }

        $correctIndex = (int) ($data['correct_index'] ?? 0);
        $pdo = Database::connection();
        $pdo->beginTransaction();
        try {
            $qStmt = $pdo->prepare(
                'INSERT INTO exam_questions (exam_category_id, topic, question_text, explanation, difficulty, points, is_active)
                 VALUES (:cid, :topic, :qtext, :exp, :diff, 1, 1)'
            );
            $qStmt->execute([
                'cid' => (int) $data['exam_category_id'],
                'topic' => $data['topic'] ?? 'General Networking',
                'qtext' => trim((string) $data['question_text']),
                'exp' => trim((string) $data['explanation']),
                'diff' => $data['difficulty'],
            ]);
            $qid = (int) $pdo->lastInsertId();

            $oStmt = $pdo->prepare('INSERT INTO exam_options (question_id, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?)');
            foreach ($options as $idx => $optText) {
                $oStmt->execute([$qid, trim((string) $optText), $idx === $correctIndex ? 1 : 0, $idx + 1]);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        Response::created('Exam question created.', ['id' => $qid]);
    }

    public static function deleteQuestion(Request $request): void
    {
        $id = (int) $request->param('id');
        Database::connection()->prepare('DELETE FROM exam_questions WHERE id = :id')->execute(['id' => $id]);
        Response::ok('Exam question deleted.');
    }

    public static function getSettings(Request $request): void
    {
        $pdo = Database::connection();
        $rows = $pdo->query('SELECT setting_key, setting_value, value_type, description, updated_at FROM admin_settings ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        Response::ok('Admin settings retrieved.', ['items' => $rows]);
    }

    public static function updateSettings(Request $request): void
    {
        $settings = $request->input('settings');
        if (!is_array($settings)) {
            Response::error('settings array/map is required.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('UPDATE admin_settings SET setting_value = :val, updated_by = :uid WHERE setting_key = :k');
        foreach ($settings as $key => $val) {
            $stmt->execute([
                'val' => is_bool($val) ? ($val ? 'true' : 'false') : (string) $val,
                'uid' => AuthContext::id(),
                'k' => (string) $key,
            ]);
        }

        AuditService::recordAudit(AuthContext::id(), null, 'admin.settings_updated', 'Updated platform settings', 'success', $request);
        self::getSettings($request);
    }

    public static function auditLogs(Request $request): void
    {
        $pagination = $request->pagination(25);
        $pdo = Database::connection();
        $total = (int) $pdo->query('SELECT COUNT(*) FROM audit_logs')->fetchColumn();

        $stmt = $pdo->prepare(
            'SELECT al.*, actor.username AS actor_username, target.username AS target_username
             FROM audit_logs al
             LEFT JOIN users actor ON actor.id = al.actor_user_id
             LEFT JOIN users target ON target.id = al.target_user_id
             ORDER BY al.created_at DESC
             LIMIT :limit OFFSET :offset'
        );
        $stmt->bindValue(':limit', (int) $pagination['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':offset', (int) $pagination['offset'], PDO::PARAM_INT);
        $stmt->execute();

        Response::ok('Audit logs retrieved.', [
            'items' => $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [],
            'pagination' => [
                'page' => $pagination['page'],
                'limit' => $pagination['limit'],
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $pagination['limit'])),
            ],
        ]);
    }

    public static function securityEvents(Request $request): void
    {
        $pagination = $request->pagination(25);
        $pdo = Database::connection();
        $total = (int) $pdo->query('SELECT COUNT(*) FROM security_events')->fetchColumn();

        $stmt = $pdo->prepare(
            'SELECT se.*, u.username, u.email
             FROM security_events se
             LEFT JOIN users u ON u.id = se.user_id
             ORDER BY se.created_at DESC
             LIMIT :limit OFFSET :offset'
        );
        $stmt->bindValue(':limit', (int) $pagination['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':offset', (int) $pagination['offset'], PDO::PARAM_INT);
        $stmt->execute();

        Response::ok('Security events retrieved.', [
            'items' => $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [],
            'pagination' => [
                'page' => $pagination['page'],
                'limit' => $pagination['limit'],
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $pagination['limit'])),
            ],
        ]);
    }

    public static function securityAnalytics(Request $request): void
    {
        $limit = (int) $request->query('limit', 25);
        Response::ok('Security monitoring analytics retrieved.', SecurityMonitoringService::getAnalytics($limit));
    }
}
