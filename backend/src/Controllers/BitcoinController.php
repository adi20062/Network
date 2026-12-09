<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use PDO;

/**
 * Serves the 18 Bitcoin Learning Center lessons, user progress tracking, bookmarks, and simulation history.
 */
final class BitcoinController
{
    public static function overview(Request $request): void
    {
        $pdo = Database::connection();
        $userId = AuthContext::id();

        $lessons = $pdo->query(
            'SELECT id, lesson_number, slug, title, badge_label, topic, summary, estimated_minutes, interactive_route
             FROM bitcoin_lessons
             ORDER BY lesson_number ASC'
        )->fetchAll(PDO::FETCH_ASSOC);

        $progressByLesson = [];
        $bookmarksMap = [];

        if ($userId !== null) {
            $pStmt = $pdo->prepare(
                'SELECT lesson_id, completed_steps_json, completion_percent, completed_at, updated_at
                 FROM bitcoin_user_progress
                 WHERE user_id = :uid'
            );
            $pStmt->execute(['uid' => $userId]);
            foreach ($pStmt->fetchAll(PDO::FETCH_ASSOC) as $p) {
                $progressByLesson[(int) $p['lesson_id']] = [
                    'completed_steps' => json_decode((string) ($p['completed_steps_json'] ?? '[]'), true) ?: [],
                    'completion_percent' => (int) $p['completion_percent'],
                    'completed_at' => $p['completed_at'],
                    'updated_at' => $p['updated_at'],
                ];
            }

            $bStmt = $pdo->prepare('SELECT lesson_id FROM bitcoin_bookmarks WHERE user_id = :uid');
            $bStmt->execute(['uid' => $userId]);
            foreach ($bStmt->fetchAll(PDO::FETCH_COLUMN) as $lid) {
                $bookmarksMap[(int) $lid] = true;
            }
        }

        $completedCount = 0;
        $nextLessonNumber = 1;
        $foundIncomplete = false;

        foreach ($lessons as &$lesson) {
            $lid = (int) $lesson['id'];
            $num = (int) $lesson['lesson_number'];
            $prog = $progressByLesson[$lid] ?? [
                'completed_steps' => [],
                'completion_percent' => 0,
                'completed_at' => null,
                'updated_at' => null,
            ];
            $lesson['id'] = $lid;
            $lesson['lesson_number'] = $num;
            $lesson['estimated_minutes'] = (int) $lesson['estimated_minutes'];
            $lesson['progress'] = $prog;
            $lesson['is_completed'] = $prog['completion_percent'] >= 100 || !empty($prog['completed_at']);
            $lesson['is_bookmarked'] = !empty($bookmarksMap[$lid]);

            if ($lesson['is_completed']) {
                $completedCount++;
            } elseif (!$foundIncomplete) {
                $nextLessonNumber = $num;
                $foundIncomplete = true;
            }
        }

        $total = count($lessons);
        $overallPercent = $total > 0 ? (int) round(($completedCount / $total) * 100) : 0;

        Response::ok('Bitcoin Learning Center overview retrieved.', [
            'lessons' => $lessons,
            'stats' => [
                'total_lessons' => $total,
                'completed_lessons' => $completedCount,
                'overall_percent' => $overallPercent,
                'next_lesson_number' => $nextLessonNumber,
                'authenticated' => $userId !== null,
            ],
        ]);
    }

    public static function saveProgress(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $lessonId = (int) ($data['lesson_id'] ?? 0);
        $lessonNumber = (int) ($data['lesson_number'] ?? 0);
        $percent = max(0, min(100, (int) ($data['completion_percent'] ?? 0)));
        $steps = is_array($data['completed_steps'] ?? null) ? array_values($data['completed_steps']) : [];

        $pdo = Database::connection();
        if ($lessonId > 0) {
            $stmt = $pdo->prepare('SELECT id FROM bitcoin_lessons WHERE id = :id LIMIT 1');
            $stmt->execute(['id' => $lessonId]);
        } else {
            $stmt = $pdo->prepare('SELECT id FROM bitcoin_lessons WHERE lesson_number = :num LIMIT 1');
            $stmt->execute(['num' => $lessonNumber]);
        }
        $resolvedId = (int) $stmt->fetchColumn();
        if ($resolvedId <= 0) {
            Response::error('Bitcoin lesson not found.', 404);
        }

        $completedAt = $percent >= 100 ? gmdate('Y-m-d H:i:s') : null;

        $pdo->prepare(
            'INSERT INTO bitcoin_user_progress (user_id, lesson_id, completed_steps_json, completion_percent, completed_at)
             VALUES (:uid, :lid, :steps, :pct, :cat)
             ON DUPLICATE KEY UPDATE
                completed_steps_json = VALUES(completed_steps_json),
                completion_percent = GREATEST(completion_percent, VALUES(completion_percent)),
                completed_at = COALESCE(completed_at, VALUES(completed_at))'
        )->execute([
            'uid' => $userId,
            'lid' => $resolvedId,
            'steps' => json_encode($steps),
            'pct' => $percent,
            'cat' => $completedAt,
        ]);

        Response::ok('Bitcoin lesson progress saved.', [
            'lesson_id' => $resolvedId,
            'completion_percent' => $percent,
            'completed_steps' => $steps,
        ]);
    }

    public static function toggleBookmark(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $lessonId = (int) $request->param('id');
        $pdo = Database::connection();

        $chk = $pdo->prepare('SELECT id FROM bitcoin_lessons WHERE id = :id LIMIT 1');
        $chk->execute(['id' => $lessonId]);
        if (!$chk->fetchColumn()) {
            Response::error('Bitcoin lesson not found.', 404);
        }

        $exists = $pdo->prepare('SELECT 1 FROM bitcoin_bookmarks WHERE user_id = :uid AND lesson_id = :lid');
        $exists->execute(['uid' => $userId, 'lid' => $lessonId]);
        if ($exists->fetchColumn()) {
            $pdo->prepare('DELETE FROM bitcoin_bookmarks WHERE user_id = :uid AND lesson_id = :lid')
                ->execute(['uid' => $userId, 'lid' => $lessonId]);
            Response::ok('Bookmark removed.', ['bookmarked' => false]);
        }

        $pdo->prepare('INSERT INTO bitcoin_bookmarks (user_id, lesson_id) VALUES (:uid, :lid)')
            ->execute(['uid' => $userId, 'lid' => $lessonId]);
        Response::ok('Lesson bookmarked.', ['bookmarked' => true]);
    }

    public static function history(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, module_key, summary, payload_json, created_at
             FROM bitcoin_simulation_history
             WHERE user_id = :uid
             ORDER BY id DESC LIMIT 20'
        );
        $stmt->execute(['uid' => $userId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) {
            $r['payload'] = json_decode((string) ($r['payload_json'] ?? 'null'), true);
            unset($r['payload_json']);
        }
        Response::ok('Bitcoin simulation history retrieved.', ['items' => $rows]);
    }

    public static function recordHistory(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $moduleKey = preg_replace('/[^a-z0-9_-]/', '', strtolower((string) ($data['module_key'] ?? 'general')));
        $summary = trim((string) ($data['summary'] ?? ''));
        if ($moduleKey === '' || $summary === '') {
            Response::error('module_key and summary are required.', 422);
        }

        $pdo = Database::connection();
        $pdo->prepare(
            'INSERT INTO bitcoin_simulation_history (user_id, module_key, summary, payload_json)
             VALUES (:uid, :mk, :sum, :pl)'
        )->execute([
            'uid' => $userId,
            'mk' => substr($moduleKey, 0, 64),
            'sum' => substr($summary, 0, 255),
            'pl' => json_encode($data['payload'] ?? null),
        ]);

        Response::created('Simulation run saved to MySQL history.');
    }
}
