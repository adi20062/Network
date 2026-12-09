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

/**
 * Persists user-created network topologies in MySQL (saved_topologies).
 */
final class TopologyController
{
    public static function index(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT id, name, description, topology_json, device_count, link_count, created_at, updated_at
             FROM saved_topologies WHERE user_id = :uid ORDER BY updated_at DESC'
        );
        $stmt->execute(['uid' => $userId]);
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['device_count'] = (int) $item['device_count'];
            $item['link_count'] = (int) $item['link_count'];
            $item['topology'] = json_decode((string) $item['topology_json'], true) ?: ['nodes' => [], 'links' => []];
            unset($item['topology_json']);
        }

        Response::ok('Saved topologies retrieved.', ['items' => $items]);
    }

    public static function store(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $errors = Validator::validate($data, [
            'name' => 'required|min:2|max:140',
            'description' => 'max:400',
        ]);
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $topology = $data['topology'] ?? null;
        if (!is_array($topology) || !is_array($topology['nodes'] ?? null) || !is_array($topology['links'] ?? null)) {
            Response::error('topology object with nodes and links arrays is required.', 422);
        }

        $deviceCount = count($topology['nodes']);
        $linkCount = count($topology['links']);
        if ($deviceCount > 100 || $linkCount > 250) {
            Response::error('Topology exceeds maximum limits (100 nodes, 250 links).', 422);
        }
        $encoded = json_encode($topology, JSON_UNESCAPED_UNICODE);
        if ($encoded === false || strlen($encoded) > 65536) {
            Response::error('Topology payload exceeds maximum 64 KB size limit.', 422);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO saved_topologies (user_id, name, description, topology_json, device_count, link_count)
             VALUES (:uid, :name, :desc, :json, :dc, :lc)'
        );
        $stmt->execute([
            'uid' => $userId,
            'name' => trim((string) $data['name']),
            'desc' => isset($data['description']) ? trim((string) $data['description']) : null,
            'json' => $encoded,
            'dc' => $deviceCount,
            'lc' => $linkCount,
        ]);
        $id = (int) $pdo->lastInsertId();

        ActivityLogger::log($userId, 'topology.saved', 'saved_topology', $id, "Saved topology '{$data['name']}'", $request);

        Response::created('Topology saved to MySQL.', [
            'id' => $id,
            'name' => trim((string) $data['name']),
            'device_count' => $deviceCount,
            'link_count' => $linkCount,
        ]);
    }

    public static function destroy(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $id = (int) $request->param('id');
        $pdo = Database::connection();

        $stmt = $pdo->prepare('DELETE FROM saved_topologies WHERE id = :id AND user_id = :uid');
        $stmt->execute(['id' => $id, 'uid' => $userId]);
        if ($stmt->rowCount() === 0) {
            Response::error('Topology not found.', 404);
        }

        Response::ok('Topology deleted.');
    }
}
