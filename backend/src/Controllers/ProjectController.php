<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Services\ActivityLogger;
use PDO;

final class ProjectController
{
    public static function index(Request $request): void
    {
        $userId = AuthContext::id();
        $pdo = Database::connection();

        $difficulty = $request->query('difficulty');
        $where = ['p.is_published = 1'];
        $params = [];
        if (!empty($difficulty)) {
            $where[] = 'p.difficulty = :difficulty';
            $params['difficulty'] = $difficulty;
        }
        $whereSql = implode(' AND ', $where);

        $progressCol = $userId !== null
            ? ', pp.status AS user_status, pp.completed_steps, pp.total_steps, pp.notes AS user_notes'
            : ', NULL AS user_status, 0 AS completed_steps, 4 AS total_steps, NULL AS user_notes';

        $joinSql = $userId !== null
            ? 'LEFT JOIN project_progress pp ON pp.project_id = p.id AND pp.user_id = :uid'
            : '';

        $stmt = $pdo->prepare("SELECT p.* {$progressCol} FROM projects p {$joinSql} WHERE {$whereSql} ORDER BY p.id ASC");
        if ($userId !== null) {
            $params['uid'] = $userId;
        }
        $stmt->execute($params);
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['estimated_hours'] = (float) $item['estimated_hours'];
            $item['milestones'] = $item['milestones_json'] ? json_decode((string) $item['milestones_json'], true) : [];
            $item['completed_steps'] = (int) ($item['completed_steps'] ?? 0);
            $item['total_steps'] = (int) ($item['total_steps'] ?? max(1, count($item['milestones'])));
        }

        Response::ok('Projects retrieved.', ['items' => $items]);
    }

    public static function updateProgress(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $projectId = (int) $request->param('id');
        $data = $request->body();

        $errors = Validator::validate($data, [
            'status' => 'required|in:not_started,in_progress,completed',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $pdo = Database::connection();
        $proj = $pdo->prepare('SELECT milestones_json FROM projects WHERE id = :id LIMIT 1');
        $proj->execute(['id' => $projectId]);
        $projRow = $proj->fetch(PDO::FETCH_ASSOC);
        if (!$projRow) {
            Response::error('Project not found.', 404);
        }

        $milestones = $projRow['milestones_json'] ? json_decode((string) $projRow['milestones_json'], true) : [];
        $totalSteps = max(1, count($milestones));
        $status = (string) $data['status'];
        $completedSteps = $status === 'completed'
            ? $totalSteps
            : max(0, min($totalSteps, (int) ($data['completed_steps'] ?? ($status === 'in_progress' ? 1 : 0))));

        $stmt = $pdo->prepare(
            'INSERT INTO project_progress (user_id, project_id, status, completed_steps, total_steps, notes, completed_at)
             VALUES (:uid, :pid, :status, :csteps, :tsteps, :notes, :cat)
             ON DUPLICATE KEY UPDATE
               status = VALUES(status),
               completed_steps = VALUES(completed_steps),
               total_steps = VALUES(total_steps),
               notes = COALESCE(VALUES(notes), notes),
               completed_at = IF(VALUES(status) = "completed", COALESCE(completed_at, NOW()), NULL)'
        );
        $stmt->execute([
            'uid' => $userId,
            'pid' => $projectId,
            'status' => $status,
            'csteps' => $completedSteps,
            'tsteps' => $totalSteps,
            'notes' => $data['notes'] ?? null,
            'cat' => $status === 'completed' ? date('Y-m-d H:i:s') : null,
        ]);

        ActivityLogger::log($userId, 'project.progress_updated', 'project', $projectId, "Updated project #{$projectId} status to {$status}", $request);
        Response::ok('Project progress saved.', [
            'project_id' => $projectId,
            'status' => $status,
            'completed_steps' => $completedSteps,
            'total_steps' => $totalSteps,
        ]);
    }
}
