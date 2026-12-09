<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Services\ActivityLogger;
use App\Services\ProtocolService;
use PDO;

final class ProtocolController
{
    public static function index(Request $request): void
    {
        $filters = [
            'search' => $request->query('search'),
            'category' => $request->query('category'),
            'osi_layer' => $request->query('osi_layer'),
            'difficulty' => $request->query('difficulty'),
            'is_secure' => $request->query('is_secure'),
            'include_unpublished' => AuthContext::hasRole('admin') && filter_var($request->query('all', false), FILTER_VALIDATE_BOOLEAN),
        ];

        $result = ProtocolService::listProtocols($filters, $request->pagination(), AuthContext::id());
        Response::ok('Protocols retrieved.', $result);
    }

    public static function categories(Request $request): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->query(
            'SELECT c.id, c.name, c.slug, c.description, c.icon, c.sort_order,
                    COUNT(p.id) AS protocol_count
             FROM categories c
             LEFT JOIN protocols p ON p.category_id = c.id AND p.is_published = 1
             WHERE c.is_active = 1
             GROUP BY c.id
             ORDER BY c.sort_order ASC'
        );
        Response::ok('Categories retrieved.', ['items' => $stmt->fetchAll(PDO::FETCH_ASSOC) ?: []]);
    }

    public static function show(Request $request): void
    {
        $identifier = (string) $request->param('id');
        $protocol = ProtocolService::getByIdOrSlug($identifier, AuthContext::id());
        if ($protocol === null) {
            Response::error('Protocol not found.', 404);
        }
        Response::ok('Protocol details retrieved.', ['protocol' => $protocol]);
    }

    public static function store(Request $request): void
    {
        $data = $request->body();
        $errors = Validator::validate($data, [
            'category_id' => 'required',
            'name' => 'required|min:2|max:120',
            'slug' => 'required|slug|max:140',
            'osi_layer' => 'required|in:Physical,Data Link,Network,Transport,Session,Presentation,Application,Cross-Layer',
            'tcp_ip_layer' => 'required|in:Network Access,Internet,Transport,Application',
            'difficulty' => 'required|in:Beginner,Intermediate,Advanced',
            'summary' => 'required|min:10|max:500',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $pdo = Database::connection();
        $catCheck = $pdo->prepare('SELECT id FROM categories WHERE id = :cid LIMIT 1');
        $catCheck->execute(['cid' => (int) $data['category_id']]);
        if (!$catCheck->fetch()) {
            Response::error('Invalid category_id specified.', 422);
        }

        $dup = $pdo->prepare('SELECT id FROM protocols WHERE slug = :slug LIMIT 1');
        $dup->execute(['slug' => $data['slug']]);
        if ($dup->fetch()) {
            Response::error('A protocol with this slug already exists.', 409);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO protocols (category_id, name, slug, acronym, osi_layer, tcp_ip_layer, default_port, transport_protocol, rfc_number, difficulty, summary, is_secure, is_published, popularity_score, created_by)
                 VALUES (:cat, :name, :slug, :acronym, :osi, :tcpip, :port, :transport, :rfc, :diff, :summary, :secure, :pub, :pop, :uid)'
            );
            $stmt->execute([
                'cat' => (int) $data['category_id'],
                'name' => trim((string) $data['name']),
                'slug' => trim((string) $data['slug']),
                'acronym' => $data['acronym'] ?? null,
                'osi' => $data['osi_layer'],
                'tcpip' => $data['tcp_ip_layer'],
                'port' => $data['default_port'] ?? null,
                'transport' => $data['transport_protocol'] ?? null,
                'rfc' => $data['rfc_number'] ?? null,
                'diff' => $data['difficulty'],
                'summary' => trim((string) $data['summary']),
                'secure' => (int) filter_var($data['is_secure'] ?? false, FILTER_VALIDATE_BOOLEAN),
                'pub' => (int) filter_var($data['is_published'] ?? true, FILTER_VALIDATE_BOOLEAN),
                'pop' => (int) ($data['popularity_score'] ?? 50),
                'uid' => AuthContext::id(),
            ]);
            $protocolId = (int) $pdo->lastInsertId();

            $det = $pdo->prepare(
                'INSERT INTO protocol_details (protocol_id, overview, how_it_works, packet_structure, handshake_flow, use_cases, advantages, limitations, security_notes)
                 VALUES (:pid, :overview, :how, :packet, :handshake, :use_cases, :adv, :lim, :sec)'
            );
            $det->execute([
                'pid' => $protocolId,
                'overview' => $data['overview'] ?? $data['summary'],
                'how' => $data['how_it_works'] ?? 'Detailed operational specification pending.',
                'packet' => $data['packet_structure'] ?? null,
                'handshake' => $data['handshake_flow'] ?? null,
                'use_cases' => $data['use_cases'] ?? null,
                'adv' => $data['advantages'] ?? null,
                'lim' => $data['limitations'] ?? null,
                'sec' => $data['security_notes'] ?? null,
            ]);

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        ActivityLogger::log(AuthContext::id(), 'protocol.created', 'protocol', $protocolId, "Created protocol {$data['name']}", $request);
        $created = ProtocolService::getByIdOrSlug((string) $protocolId, AuthContext::id());
        Response::created('Protocol created successfully.', ['protocol' => $created]);
    }

    public static function update(Request $request): void
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();

        $existing = $pdo->prepare('SELECT id FROM protocols WHERE id = :id LIMIT 1');
        $existing->execute(['id' => $id]);
        if (!$existing->fetch()) {
            Response::error('Protocol not found.', 404);
        }

        $data = $request->body();
        $errors = Validator::validate($data, [
            'name' => 'required|min:2|max:120',
            'summary' => 'required|min:10|max:500',
            'difficulty' => 'in:Beginner,Intermediate,Advanced',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $stmt = $pdo->prepare(
            'UPDATE protocols
             SET category_id = COALESCE(:cat, category_id),
                 name = :name,
                 acronym = COALESCE(:acronym, acronym),
                 osi_layer = COALESCE(:osi, osi_layer),
                 tcp_ip_layer = COALESCE(:tcpip, tcp_ip_layer),
                 default_port = COALESCE(:port, default_port),
                 transport_protocol = COALESCE(:transport, transport_protocol),
                 rfc_number = COALESCE(:rfc, rfc_number),
                 difficulty = COALESCE(:diff, difficulty),
                 summary = :summary,
                 is_secure = COALESCE(:secure, is_secure),
                 is_published = COALESCE(:pub, is_published)
             WHERE id = :id'
        );
        $stmt->execute([
            'cat' => isset($data['category_id']) ? (int) $data['category_id'] : null,
            'name' => trim((string) $data['name']),
            'acronym' => $data['acronym'] ?? null,
            'osi' => $data['osi_layer'] ?? null,
            'tcpip' => $data['tcp_ip_layer'] ?? null,
            'port' => $data['default_port'] ?? null,
            'transport' => $data['transport_protocol'] ?? null,
            'rfc' => $data['rfc_number'] ?? null,
            'diff' => $data['difficulty'] ?? null,
            'summary' => trim((string) $data['summary']),
            'secure' => isset($data['is_secure']) ? (int) filter_var($data['is_secure'], FILTER_VALIDATE_BOOLEAN) : null,
            'pub' => isset($data['is_published']) ? (int) filter_var($data['is_published'], FILTER_VALIDATE_BOOLEAN) : null,
            'id' => $id,
        ]);

        if (isset($data['overview']) || isset($data['how_it_works']) || isset($data['security_notes'])) {
            $detUpd = $pdo->prepare(
                'UPDATE protocol_details
                 SET overview = COALESCE(:overview, overview),
                     how_it_works = COALESCE(:how, how_it_works),
                     security_notes = COALESCE(:sec, security_notes)
                 WHERE protocol_id = :pid'
            );
            $detUpd->execute([
                'overview' => $data['overview'] ?? null,
                'how' => $data['how_it_works'] ?? null,
                'sec' => $data['security_notes'] ?? null,
                'pid' => $id,
            ]);
        }

        ActivityLogger::log(AuthContext::id(), 'protocol.updated', 'protocol', $id, "Updated protocol #{$id}", $request);
        Response::ok('Protocol updated successfully.', ['protocol' => ProtocolService::getByIdOrSlug((string) $id, AuthContext::id())]);
    }

    public static function destroy(Request $request): void
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();

        $stmt = $pdo->prepare('DELETE FROM protocols WHERE id = :id');
        $stmt->execute(['id' => $id]);

        if ($stmt->rowCount() === 0) {
            Response::error('Protocol not found.', 404);
        }

        ActivityLogger::log(AuthContext::id(), 'protocol.deleted', 'protocol', $id, "Deleted protocol #{$id}", $request);
        Response::ok('Protocol deleted successfully.');
    }

    public static function toggleBookmark(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $protocolId = (int) $request->param('id');
        $pdo = Database::connection();

        $exists = $pdo->prepare('SELECT id FROM protocols WHERE id = :pid LIMIT 1');
        $exists->execute(['pid' => $protocolId]);
        if (!$exists->fetch()) {
            Response::error('Protocol not found.', 404);
        }

        $bm = $pdo->prepare('SELECT id FROM protocol_bookmarks WHERE user_id = :uid AND protocol_id = :pid LIMIT 1');
        $bm->execute(['uid' => $userId, 'pid' => $protocolId]);
        $row = $bm->fetch(PDO::FETCH_ASSOC);

        if ($row && empty($request->input('personal_note'))) {
            $pdo->prepare('DELETE FROM protocol_bookmarks WHERE id = :id')->execute(['id' => $row['id']]);
            Response::ok('Bookmark removed.', ['bookmarked' => false]);
        }

        $note = $request->input('personal_note');
        $upsert = $pdo->prepare(
            'INSERT INTO protocol_bookmarks (user_id, protocol_id, personal_note)
             VALUES (:uid, :pid, :note)
             ON DUPLICATE KEY UPDATE personal_note = VALUES(personal_note)'
        );
        $upsert->execute([
            'uid' => $userId,
            'pid' => $protocolId,
            'note' => $note !== null ? substr(trim((string) $note), 0, 500) : null,
        ]);

        Response::ok('Bookmark saved.', ['bookmarked' => true]);
    }

    public static function bookmarks(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT p.id, p.name, p.slug, p.acronym, p.osi_layer, p.default_port, p.difficulty, p.summary, p.is_secure,
                    c.name AS category_name, pb.personal_note, pb.created_at AS bookmarked_at
             FROM protocol_bookmarks pb
             INNER JOIN protocols p ON p.id = pb.protocol_id
             INNER JOIN categories c ON c.id = p.category_id
             WHERE pb.user_id = :uid
             ORDER BY pb.created_at DESC'
        );
        $stmt->execute(['uid' => $userId]);
        Response::ok('Bookmarks retrieved.', ['items' => $stmt->fetchAll(PDO::FETCH_ASSOC) ?: []]);
    }
}
