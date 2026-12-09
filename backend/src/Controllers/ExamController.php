<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Services\ActivityLogger;
use PDO;

final class ExamController
{
    public static function categories(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->query(
            'SELECT ec.*, COUNT(eq.id) AS question_count
             FROM exam_categories ec
             LEFT JOIN exam_questions eq ON eq.exam_category_id = ec.id AND eq.is_active = 1
             WHERE ec.is_published = 1
             GROUP BY ec.id
             ORDER BY ec.id ASC'
        );
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['question_count'] = (int) $item['question_count'];
            $item['duration_minutes'] = (int) $item['duration_minutes'];
            $item['passing_percent'] = (int) $item['passing_percent'];
        }
        Response::ok('Exam categories retrieved.', ['items' => $items]);
    }

    public static function questions(Request $request): void
    {
        $categoryId = is_scalar($request->query('category_id')) ? (int) $request->query('category_id', 0) : 0;
        if ($categoryId <= 0) {
            Response::error('category_id query parameter is required.', 422);
        }

        $difficulty = $request->queryString('difficulty', '');
        $randomize = filter_var($request->query('randomize', true), FILTER_VALIDATE_BOOLEAN);
        $rawLimit = $request->query('limit', 20);
        $limit = max(1, min(100, is_scalar($rawLimit) ? (int) $rawLimit : 20));

        $pdo = Database::connection();
        $catStmt = $pdo->prepare('SELECT * FROM exam_categories WHERE id = :id AND is_published = 1 LIMIT 1');
        $catStmt->execute(['id' => $categoryId]);
        $category = $catStmt->fetch(PDO::FETCH_ASSOC);
        if (!$category) {
            Response::error('Exam category not found.', 404);
        }

        $where = ['eq.exam_category_id = :cid', 'eq.is_active = 1'];
        $params = ['cid' => $categoryId];
        if ($difficulty !== '') {
            $where[] = 'eq.difficulty = :diff';
            $params['diff'] = $difficulty;
        }
        $whereSql = implode(' AND ', $where);
        $orderSql = $randomize ? 'ORDER BY RAND()' : 'ORDER BY eq.id ASC';

        // Never select or return explanation/is_correct before submission
        $qStmt = $pdo->prepare(
            "SELECT eq.id, eq.protocol_id, eq.topic, eq.question_text, eq.difficulty, eq.points,
                    p.name AS protocol_name, p.slug AS protocol_slug
             FROM exam_questions eq
             LEFT JOIN protocols p ON p.id = eq.protocol_id
             WHERE {$whereSql}
             {$orderSql}
             LIMIT :limit"
        );
        foreach ($params as $k => $v) {
            $qStmt->bindValue(':' . $k, $v);
        }
        $qStmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $qStmt->execute();
        $questions = $qStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $optionsByQuestion = [];

        if (!empty($questions)) {
            $qIds = array_map(static fn (array $row): int => (int) $row['id'], $questions);
            $placeholders = implode(',', array_fill(0, count($qIds), '?'));
            $optStmt = $pdo->prepare(
                "SELECT id, question_id, option_text, sort_order
                 FROM exam_options
                 WHERE question_id IN ({$placeholders})
                 ORDER BY question_id ASC, sort_order ASC"
            );
            $optStmt->execute($qIds);
            foreach ($optStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $opt) {
                $qid = (int) $opt['question_id'];
                $optionsByQuestion[$qid][] = [
                    'id' => (int) $opt['id'],
                    'option_text' => $opt['option_text'],
                    'sort_order' => (int) $opt['sort_order'],
                ];
            }
        }

        foreach ($questions as &$q) {
            $q['id'] = (int) $q['id'];
            $q['points'] = (int) $q['points'];
            $q['options'] = $optionsByQuestion[$q['id']] ?? [];
        }

        Response::ok('Exam questions retrieved.', [
            'category' => $category,
            'questions' => $questions,
        ]);
    }

    public static function submitAttempt(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $categoryId = is_scalar($data['exam_category_id'] ?? null) ? (int) $data['exam_category_id'] : 0;
        $answers = $data['answers'] ?? [];
        $questionIds = $data['question_ids'] ?? null;
        $timeSpent = is_scalar($data['time_spent_seconds'] ?? null) ? max(0, (int) $data['time_spent_seconds']) : 0;

        if ($categoryId <= 0 || !is_array($answers)) {
            Response::error('exam_category_id and answers map are required.', 422);
        }

        $pdo = Database::connection();
        $catStmt = $pdo->prepare('SELECT * FROM exam_categories WHERE id = :id LIMIT 1');
        $catStmt->execute(['id' => $categoryId]);
        $category = $catStmt->fetch(PDO::FETCH_ASSOC);
        if (!$category) {
            Response::error('Exam category not found.', 404);
        }

        if (is_array($questionIds) && count($questionIds) > 0) {
            $cleanIds = array_values(array_filter(array_unique(array_map(
                static fn (mixed $id): int => is_scalar($id) ? (int) $id : 0,
                $questionIds
            )), static fn (int $id): bool => $id > 0));
            if (empty($cleanIds)) {
                Response::error('question_ids must contain valid positive integers.', 400, null, 'BAD_REQUEST');
            }
            $placeholders = implode(',', array_fill(0, count($cleanIds), '?'));
            $qStmt = $pdo->prepare(
                "SELECT id, question_text, explanation, topic FROM exam_questions
                 WHERE exam_category_id = ? AND is_active = 1 AND id IN ({$placeholders})"
            );
            $qStmt->execute(array_merge([$categoryId], $cleanIds));
        } else {
            $qStmt = $pdo->prepare(
                'SELECT id, question_text, explanation, topic FROM exam_questions WHERE exam_category_id = :cid AND is_active = 1'
            );
            $qStmt->execute(['cid' => $categoryId]);
        }

        $questions = $qStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        if (empty($questions)) {
            Response::error('No active questions found for this exam submission.', 400);
        }

        $validOptsStmt = $pdo->prepare('SELECT id FROM exam_options WHERE question_id = :qid');
        $correctOptStmt = $pdo->prepare(
            'SELECT id, option_text FROM exam_options WHERE question_id = :qid AND is_correct = 1 LIMIT 1'
        );

        $totalQuestions = count($questions);
        $correctCount = 0;
        $evaluated = [];

        foreach ($questions as $q) {
            $qid = (int) $q['id'];
            $rawSel = $answers[(string) $qid] ?? ($answers[$qid] ?? null);
            $selectedId = is_scalar($rawSel) && (int) $rawSel > 0 ? (int) $rawSel : null;
            if ($selectedId !== null) {
                $validOptsStmt->execute(['qid' => $qid]);
                $validIds = array_map('intval', $validOptsStmt->fetchAll(PDO::FETCH_COLUMN) ?: []);
                if (!in_array($selectedId, $validIds, true)) {
                    $selectedId = null; // Prevent FK violation 500 on forged option IDs
                }
            }
            $correctOptStmt->execute(['qid' => $qid]);
            $correctRow = $correctOptStmt->fetch(PDO::FETCH_ASSOC);
            $correctOptionId = $correctRow ? (int) $correctRow['id'] : 0;
            $isCorrect = ($selectedId !== null && $selectedId === $correctOptionId) ? 1 : 0;
            if ($isCorrect) {
                $correctCount++;
            }
            $evaluated[] = [
                'question_id' => $qid,
                'question_text' => $q['question_text'],
                'topic' => $q['topic'],
                'selected_option_id' => $selectedId,
                'correct_option_id' => $correctOptionId,
                'correct_option_text' => $correctRow['option_text'] ?? '',
                'is_correct' => (bool) $isCorrect,
                'explanation' => $q['explanation'],
            ];
        }

        $scorePercent = round(($correctCount / $totalQuestions) * 100, 2);
        $passed = $scorePercent >= (float) $category['passing_percent'] ? 1 : 0;

        $pdo->beginTransaction();
        try {
            $att = $pdo->prepare(
                'INSERT INTO exam_attempts (user_id, exam_category_id, total_questions, correct_answers, score_percent, passed, time_spent_seconds, started_at, submitted_at)
                 VALUES (:uid, :cid, :total, :correct, :score, :passed, :time, NOW(), NOW())'
            );
            $att->execute([
                'uid' => $userId,
                'cid' => $categoryId,
                'total' => $totalQuestions,
                'correct' => $correctCount,
                'score' => $scorePercent,
                'passed' => $passed,
                'time' => $timeSpent,
            ]);
            $attemptId = (int) $pdo->lastInsertId();

            $ansStmt = $pdo->prepare(
                'INSERT INTO exam_answers (attempt_id, question_id, selected_option_id, is_correct)
                 VALUES (:aid, :qid, :oid, :correct)'
            );
            foreach ($evaluated as $ev) {
                $ansStmt->execute([
                    'aid' => $attemptId,
                    'qid' => $ev['question_id'],
                    'oid' => $ev['selected_option_id'],
                    'correct' => (int) $ev['is_correct'],
                ]);
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        ActivityLogger::log($userId, 'exam.submitted', 'exam_attempt', $attemptId, "Scored {$scorePercent}% ({$correctCount}/{$totalQuestions}) on {$category['name']}", $request);

        Response::created('Exam graded and recorded.', [
            'attempt_id' => $attemptId,
            'total_questions' => $totalQuestions,
            'correct_answers' => $correctCount,
            'score_percent' => $scorePercent,
            'passed' => (bool) $passed,
            'results' => $evaluated,
        ]);
    }

    public static function attempts(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT ea.*, ec.name AS category_name, ec.passing_percent
             FROM exam_attempts ea
             INNER JOIN exam_categories ec ON ec.id = ea.exam_category_id
             WHERE ea.user_id = :uid
             ORDER BY ea.started_at DESC
             LIMIT 30'
        );
        $stmt->execute(['uid' => $userId]);
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['score_percent'] = (float) $item['score_percent'];
            $item['passed'] = (bool) $item['passed'];
        }
        Response::ok('Exam attempts retrieved.', ['items' => $items]);
    }

    public static function showAttempt(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $attemptId = (int) $request->param('id');
        $pdo = Database::connection();

        $attStmt = $pdo->prepare(
            'SELECT ea.*, ec.name AS category_name, ec.passing_percent
             FROM exam_attempts ea
             INNER JOIN exam_categories ec ON ec.id = ea.exam_category_id
             WHERE ea.id = :id AND ea.user_id = :uid LIMIT 1'
        );
        $attStmt->execute(['id' => $attemptId, 'uid' => $userId]);
        $attempt = $attStmt->fetch(PDO::FETCH_ASSOC);
        if (!$attempt) {
            Response::error('Exam attempt not found.', 404);
        }

        $ansStmt = $pdo->prepare(
            'SELECT eans.question_id, eans.selected_option_id, eans.is_correct,
                    eq.question_text, eq.explanation, eq.topic,
                    so.option_text AS selected_option_text,
                    co.option_text AS correct_option_text
             FROM exam_answers eans
             INNER JOIN exam_questions eq ON eq.id = eans.question_id
             LEFT JOIN exam_options so ON so.id = eans.selected_option_id
             LEFT JOIN exam_options co ON co.question_id = eq.id AND co.is_correct = 1
             WHERE eans.attempt_id = :aid
             ORDER BY eans.id ASC'
        );
        $ansStmt->execute(['aid' => $attemptId]);
        $answers = $ansStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($answers as &$a) {
            $a['is_correct'] = (bool) $a['is_correct'];
        }

        Response::ok('Exam attempt review retrieved.', [
            'attempt' => $attempt,
            'answers' => $answers,
        ]);
    }
}
