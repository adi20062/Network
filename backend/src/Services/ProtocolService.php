<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * Protocol catalog, enriched details, examples, and bookmark persistence service.
 */
final class ProtocolService
{
    public static function listProtocols(array $filters, array $pagination, ?int $userId = null): array
    {
        $pdo = Database::connection();
        $where = ['p.is_published = 1'];
        $params = [];

        if (!empty($filters['include_unpublished'])) {
            $where = ['1 = 1'];
        }

        if (!empty($filters['search']) && is_scalar($filters['search'])) {
            $where[] = '(p.name LIKE :q1 OR p.acronym LIKE :q2 OR p.full_form LIKE :q3 OR p.summary LIKE :q4 OR p.rfc_number LIKE :q5)';
            $term = '%' . trim((string) $filters['search']) . '%';
            $params['q1'] = $term;
            $params['q2'] = $term;
            $params['q3'] = $term;
            $params['q4'] = $term;
            $params['q5'] = $term;
        }

        if (!empty($filters['category']) && is_scalar($filters['category'])) {
            $where[] = 'c.slug = :category';
            $params['category'] = trim((string) $filters['category']);
        }

        if (!empty($filters['osi_layer']) && is_scalar($filters['osi_layer'])) {
            $where[] = 'p.osi_layer = :osi_layer';
            $params['osi_layer'] = trim((string) $filters['osi_layer']);
        }

        if (!empty($filters['difficulty']) && is_scalar($filters['difficulty'])) {
            $where[] = 'p.difficulty = :difficulty';
            $params['difficulty'] = trim((string) $filters['difficulty']);
        }

        if (isset($filters['is_secure']) && is_scalar($filters['is_secure']) && (string) $filters['is_secure'] !== '') {
            $where[] = 'p.is_secure = :is_secure';
            $params['is_secure'] = (int) filter_var($filters['is_secure'], FILTER_VALIDATE_BOOLEAN);
        }

        $whereSql = implode(' AND ', $where);

        $countSql = "SELECT COUNT(*)
                     FROM protocols p
                     INNER JOIN categories c ON c.id = p.category_id
                     WHERE {$whereSql}";
        $countStmt = $pdo->prepare($countSql);
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $bookmarkSelect = $userId !== null
            ? ', EXISTS(SELECT 1 FROM protocol_bookmarks pb WHERE pb.protocol_id = p.id AND pb.user_id = :buid) AS is_bookmarked,
               (SELECT lp.status FROM learning_progress lp WHERE lp.protocol_id = p.id AND lp.user_id = :luid LIMIT 1) AS learning_status'
            : ', 0 AS is_bookmarked, NULL AS learning_status';

        $sql = "SELECT p.id, p.category_id, c.name AS category_name, c.slug AS category_slug,
                       p.name, p.slug, p.acronym, p.full_form, p.osi_layer, p.tcp_ip_layer,
                       p.default_port, p.transport_protocol, p.tcp_udp_usage, p.rfc_number, p.difficulty,
                       p.summary, p.is_secure, p.is_published, p.popularity_score, p.updated_at
                       {$bookmarkSelect}
                FROM protocols p
                INNER JOIN categories c ON c.id = p.category_id
                WHERE {$whereSql}
                ORDER BY p.popularity_score DESC, p.name ASC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        if ($userId !== null) {
            $stmt->bindValue(':buid', $userId, PDO::PARAM_INT);
            $stmt->bindValue(':luid', $userId, PDO::PARAM_INT);
        }
        $stmt->bindValue(':limit', (int) $pagination['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':offset', (int) $pagination['offset'], PDO::PARAM_INT);
        $stmt->execute();

        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['category_id'] = (int) $item['category_id'];
            $item['is_secure'] = (bool) $item['is_secure'];
            $item['is_published'] = (bool) $item['is_published'];
            $item['is_bookmarked'] = (bool) $item['is_bookmarked'];
            $item['popularity_score'] = (int) $item['popularity_score'];
        }

        return [
            'items' => $items,
            'pagination' => [
                'page' => $pagination['page'],
                'limit' => $pagination['limit'],
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $pagination['limit'])),
            ],
        ];
    }

    public static function getByIdOrSlug(string $idOrSlug, ?int $userId = null): ?array
    {
        $pdo = Database::connection();
        $field = ctype_digit($idOrSlug) ? 'p.id' : 'p.slug';

        $stmt = $pdo->prepare(
            "SELECT p.*, c.name AS category_name, c.slug AS category_slug,
                    pd.overview, pd.purpose, pd.how_it_works, pd.packet_structure, pd.header_fields_json,
                    pd.handshake_flow, pd.step_by_step_flow_json, pd.use_cases, pd.real_world_applications,
                    pd.advantages, pd.limitations, pd.security_risks, pd.security_notes,
                    pd.diagram_steps_json, pd.related_protocols_json, pd.interview_questions_json
             FROM protocols p
             INNER JOIN categories c ON c.id = p.category_id
             LEFT JOIN protocol_details pd ON pd.protocol_id = p.id
             WHERE {$field} = :identifier
             LIMIT 1"
        );
        $stmt->execute(['identifier' => $idOrSlug]);
        $protocol = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$protocol) {
            return null;
        }

        $pid = (int) $protocol['id'];
        $protocol['id'] = $pid;
        $protocol['category_id'] = (int) $protocol['category_id'];
        $protocol['is_secure'] = (bool) $protocol['is_secure'];
        $protocol['is_published'] = (bool) $protocol['is_published'];
        $protocol['popularity_score'] = (int) $protocol['popularity_score'];

        $protocol['header_fields'] = self::decodeJson($protocol['header_fields_json'] ?? null);
        $protocol['step_by_step_flow'] = self::decodeJson($protocol['step_by_step_flow_json'] ?? null);
        $protocol['diagram_steps'] = self::decodeJson($protocol['diagram_steps_json'] ?? null);
        $protocol['interview_questions'] = self::decodeJson($protocol['interview_questions_json'] ?? null);

        $relatedSlugs = self::decodeJson($protocol['related_protocols_json'] ?? null);
        $protocol['related_protocols'] = [];
        if (!empty($relatedSlugs)) {
            $placeholders = implode(',', array_fill(0, count($relatedSlugs), '?'));
            $relStmt = $pdo->prepare("SELECT id, name, slug, acronym, osi_layer FROM protocols WHERE slug IN ({$placeholders})");
            $relStmt->execute($relatedSlugs);
            $protocol['related_protocols'] = $relStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        }

        $exStmt = $pdo->prepare(
            'SELECT id, title, language, code_snippet, explanation, sort_order
             FROM protocol_examples WHERE protocol_id = :pid ORDER BY sort_order ASC, id ASC'
        );
        $exStmt->execute(['pid' => $pid]);
        $protocol['examples'] = $exStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        // Linked exam question previews (NEVER include is_correct!)
        $eqStmt = $pdo->prepare(
            'SELECT id, topic, difficulty, question_text FROM exam_questions WHERE protocol_id = :pid AND is_active = 1 LIMIT 5'
        );
        $eqStmt->execute(['pid' => $pid]);
        $protocol['related_exam_questions'] = $eqStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $protocol['is_bookmarked'] = false;
        $protocol['bookmark_note'] = null;
        $protocol['learning_progress'] = null;

        if ($userId !== null) {
            $bmStmt = $pdo->prepare(
                'SELECT personal_note FROM protocol_bookmarks WHERE user_id = :uid AND protocol_id = :pid LIMIT 1'
            );
            $bmStmt->execute(['uid' => $userId, 'pid' => $pid]);
            $bm = $bmStmt->fetch(PDO::FETCH_ASSOC);
            if ($bm) {
                $protocol['is_bookmarked'] = true;
                $protocol['bookmark_note'] = $bm['personal_note'];
            }

            $lpStmt = $pdo->prepare(
                'SELECT status, progress_percent, study_minutes, last_studied_at, completed_at
                 FROM learning_progress WHERE user_id = :uid AND protocol_id = :pid LIMIT 1'
            );
            $lpStmt->execute(['uid' => $userId, 'pid' => $pid]);
            $lp = $lpStmt->fetch(PDO::FETCH_ASSOC);
            if ($lp) {
                $lp['progress_percent'] = (int) $lp['progress_percent'];
                $lp['study_minutes'] = (int) $lp['study_minutes'];
                $protocol['learning_progress'] = $lp;
            }
        }

        return $protocol;
    }

    private static function decodeJson(?string $raw): array
    {
        if (!$raw) {
            return [];
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }
}
