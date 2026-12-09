<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use PDO;

final class LanguageController
{
    public static function index(Request $request): void
    {
        $pagination = $request->pagination(30, 100);
        $search = $request->queryString('search', '');
        $category = $request->queryString('category', '');
        $difficulty = $request->queryString('difficulty', '');

        $where = ['is_published = 1'];
        $params = [];

        if ($search !== '') {
            $where[] = '(name LIKE :q1 OR networking_strength LIKE :q2 OR ecosystem_libraries LIKE :q3 OR description LIKE :q4)';
            $term = "%{$search}%";
            $params['q1'] = $term;
            $params['q2'] = $term;
            $params['q3'] = $term;
            $params['q4'] = $term;
        }
        if ($category !== '') {
            $where[] = 'category = :category';
            $params['category'] = $category;
        }
        if ($difficulty !== '') {
            $where[] = 'difficulty = :difficulty';
            $params['difficulty'] = $difficulty;
        }

        $whereSql = implode(' AND ', $where);
        $pdo = Database::connection();

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM programming_languages WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT * FROM programming_languages WHERE {$whereSql} ORDER BY id ASC LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':limit', (int) $pagination['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':offset', (int) $pagination['offset'], PDO::PARAM_INT);
        $stmt->execute();

        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item = self::hydrate($item);
        }

        $categories = $pdo->query(
            'SELECT DISTINCT category FROM programming_languages WHERE is_published = 1 ORDER BY category ASC'
        )->fetchAll(PDO::FETCH_COLUMN) ?: [];

        Response::ok('Programming languages retrieved.', [
            'items' => $items,
            'categories' => $categories,
            'pagination' => [
                'page' => $pagination['page'],
                'limit' => $pagination['limit'],
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $pagination['limit'])),
            ],
        ]);
    }

    public static function show(Request $request): void
    {
        $idOrSlug = (string) $request->param('id');
        $col = ctype_digit($idOrSlug) ? 'id' : 'slug';
        $pdo = Database::connection();
        $stmt = $pdo->prepare("SELECT * FROM programming_languages WHERE {$col} = :val AND is_published = 1 LIMIT 1");
        $stmt->execute(['val' => $idOrSlug]);
        $item = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$item) {
            Response::error('Programming language not found.', 404);
        }
        Response::ok('Programming language retrieved.', ['language' => self::hydrate($item)]);
    }

    private static function hydrate(array $item): array
    {
        $item['id'] = (int) $item['id'];
        $item['is_published'] = (bool) $item['is_published'];
        $item['features'] = !empty($item['features_json']) ? (json_decode((string) $item['features_json'], true) ?: []) : [];
        $item['syntax_examples'] = !empty($item['syntax_examples_json']) ? (json_decode((string) $item['syntax_examples_json'], true) ?: []) : [];
        $item['learning_resources'] = !empty($item['learning_resources_json']) ? (json_decode((string) $item['learning_resources_json'], true) ?: []) : [];
        return $item;
    }
}
