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

final class LearningController
{
    public static function getProgress(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT lp.*, p.name AS protocol_name, p.slug AS protocol_slug, p.osi_layer, p.difficulty
             FROM learning_progress lp
             INNER JOIN protocols p ON p.id = lp.protocol_id
             WHERE lp.user_id = :uid
             ORDER BY lp.last_studied_at DESC'
        );
        $stmt->execute(['uid' => $userId]);
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['progress_percent'] = (int) $item['progress_percent'];
            $item['study_minutes'] = (int) $item['study_minutes'];
        }

        Response::ok('Learning progress retrieved.', ['items' => $items]);
    }

    public static function updateProgress(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $errors = Validator::validate($data, [
            'protocol_id' => 'required',
            'status' => 'required|in:not_started,in_progress,completed',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $protocolId = (int) $data['protocol_id'];
        $status = (string) $data['status'];
        $percent = $status === 'completed' ? 100 : ($status === 'not_started' ? 0 : max(10, min(99, (int) ($data['progress_percent'] ?? 50))));
        $minutesDelta = max(0, min(300, (int) ($data['study_minutes'] ?? 10)));

        $pdo = Database::connection();
        $check = $pdo->prepare('SELECT id FROM protocols WHERE id = :pid LIMIT 1');
        $check->execute(['pid' => $protocolId]);
        if (!$check->fetch()) {
            Response::error('Protocol not found.', 404);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO learning_progress (user_id, protocol_id, status, progress_percent, study_minutes, last_studied_at, completed_at)
             VALUES (:uid, :pid, :status, :pct, :mins, NOW(), :completed_at)
             ON DUPLICATE KEY UPDATE
               status = VALUES(status),
               progress_percent = VALUES(progress_percent),
               study_minutes = study_minutes + VALUES(study_minutes),
               last_studied_at = NOW(),
               completed_at = IF(VALUES(status) = "completed", COALESCE(completed_at, NOW()), NULL)'
        );
        $stmt->execute([
            'uid' => $userId,
            'pid' => $protocolId,
            'status' => $status,
            'pct' => $percent,
            'mins' => $minutesDelta,
            'completed_at' => $status === 'completed' ? date('Y-m-d H:i:s') : null,
        ]);

        ActivityLogger::log($userId, 'learning.progress_updated', 'protocol', $protocolId, "Marked protocol #{$protocolId} as {$status}", $request);
        Response::ok('Learning progress saved.', [
            'protocol_id' => $protocolId,
            'status' => $status,
            'progress_percent' => $percent,
        ]);
    }

    public static function getSummary(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();

        $totalProtocols = (int) $pdo->query('SELECT COUNT(*) FROM protocols WHERE is_published = 1')->fetchColumn();
        $completedStmt = $pdo->prepare("SELECT COUNT(*) FROM learning_progress WHERE user_id = :uid AND status = 'completed'");
        $completedStmt->execute(['uid' => $userId]);
        $completedCount = (int) $completedStmt->fetchColumn();

        $minutesStmt = $pdo->prepare('SELECT COALESCE(SUM(study_minutes), 0) FROM learning_progress WHERE user_id = :uid');
        $minutesStmt->execute(['uid' => $userId]);
        $studyMinutes = (int) $minutesStmt->fetchColumn();

        $bookmarksStmt = $pdo->prepare('SELECT COUNT(*) FROM protocol_bookmarks WHERE user_id = :uid');
        $bookmarksStmt->execute(['uid' => $userId]);
        $bookmarksCount = (int) $bookmarksStmt->fetchColumn();

        $totalProjects = (int) $pdo->query('SELECT COUNT(*) FROM projects WHERE is_published = 1')->fetchColumn();
        $compProjStmt = $pdo->prepare("SELECT COUNT(*) FROM project_progress WHERE user_id = :uid AND status = 'completed'");
        $compProjStmt->execute(['uid' => $userId]);
        $completedProjects = (int) $compProjStmt->fetchColumn();

        $examsStmt = $pdo->prepare('SELECT COUNT(*), COALESCE(AVG(score_percent), 0) FROM exam_attempts WHERE user_id = :uid');
        $examsStmt->execute(['uid' => $userId]);
        $examRow = $examsStmt->fetch(PDO::FETCH_NUM);

        // Compute consecutive active learning streak (days) from activity_logs + learning_progress
        $daysStmt = $pdo->prepare(
            'SELECT DISTINCT DATE(created_at) AS d FROM activity_logs WHERE user_id = :uid
             UNION
             SELECT DISTINCT DATE(last_studied_at) AS d FROM learning_progress WHERE user_id = :uid2
             ORDER BY d DESC LIMIT 30'
        );
        $daysStmt->execute(['uid' => $userId, 'uid2' => $userId]);
        $activeDays = $daysStmt->fetchAll(PDO::FETCH_COLUMN) ?: [];
        $streak = self::computeStreak($activeDays);

        // Recommended protocols (uncompleted first, ordered by popularity) with full card badges
        $recStmt = $pdo->prepare(
            "SELECT p.id, p.name, p.slug, p.acronym, p.osi_layer, p.default_port, p.difficulty, p.summary, p.is_secure,
                    COALESCE(lp.status, 'not_started') AS learning_status,
                    IF(pb.id IS NOT NULL, 1, 0) AS is_bookmarked
             FROM protocols p
             LEFT JOIN learning_progress lp ON lp.protocol_id = p.id AND lp.user_id = :uid
             LEFT JOIN protocol_bookmarks pb ON pb.protocol_id = p.id AND pb.user_id = :uid2
             WHERE p.is_published = 1 AND (lp.status IS NULL OR lp.status != 'completed')
             ORDER BY p.popularity_score DESC
             LIMIT 4"
        );
        $recStmt->execute(['uid' => $userId, 'uid2' => $userId]);
        $recommended = $recStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($recommended as &$rec) {
            $rec['id'] = (int) $rec['id'];
            $rec['is_secure'] = (bool) $rec['is_secure'];
            $rec['is_bookmarked'] = (bool) $rec['is_bookmarked'];
        }

        $layerStmt = $pdo->query(
            'SELECT osi_layer AS label, COUNT(*) AS count FROM protocols WHERE is_published = 1 GROUP BY osi_layer ORDER BY count DESC'
        );
        $layerBreakdown = $layerStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        Response::ok('Dashboard summary retrieved.', [
            'total_protocols' => $totalProtocols,
            'completed_protocols' => $completedCount,
            'completion_rate' => $totalProtocols > 0 ? round(($completedCount / $totalProtocols) * 100, 1) : 0,
            'study_minutes' => $studyMinutes,
            'learning_streak_days' => $streak,
            'bookmarks_count' => $bookmarksCount,
            'total_projects' => $totalProjects,
            'completed_projects' => $completedProjects,
            'exam_attempts_count' => (int) ($examRow[0] ?? 0),
            'average_exam_score' => round((float) ($examRow[1] ?? 0), 1),
            'recommended_protocols' => $recommended,
            'osi_breakdown' => $layerBreakdown,
        ]);
    }

    private static function computeStreak(array $descDateStrings): int
    {
        if (empty($descDateStrings)) {
            return 0;
        }
        $today = date('Y-m-d');
        $yesterday = date('Y-m-d', strtotime('-1 day'));
        if ($descDateStrings[0] !== $today && $descDateStrings[0] !== $yesterday) {
            return 0;
        }
        $streak = 0;
        $expected = new \DateTimeImmutable($descDateStrings[0]);
        foreach ($descDateStrings as $dateStr) {
            if ($dateStr === $expected->format('Y-m-d')) {
                $streak++;
                $expected = $expected->modify('-1 day');
            } else {
                break;
            }
        }
        return $streak;
    }
}
