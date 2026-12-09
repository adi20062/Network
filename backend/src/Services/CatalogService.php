<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * Shared catalog service for programming languages, API technologies, and network tools.
 */
final class CatalogService
{
    public static function listTable(string $table, array $searchCols, array $filters, array $pagination): array
    {
        $allowedTables = ['programming_languages', 'api_technologies', 'network_tools'];
        if (!in_array($table, $allowedTables, true)) {
            throw new \InvalidArgumentException('Unsupported catalog table.');
        }

        $pdo = Database::connection();
        $where = ['is_published = 1'];
        $params = [];

        if (!empty($filters['search']) && is_scalar($filters['search'])) {
            $likes = [];
            $term = '%' . trim((string) $filters['search']) . '%';
            foreach ($searchCols as $idx => $col) {
                $paramName = "q{$idx}";
                $likes[] = "{$col} LIKE :{$paramName}";
                $params[$paramName] = $term;
            }
            $where[] = '(' . implode(' OR ', $likes) . ')';
        }

        if (!empty($filters['category']) && is_scalar($filters['category']) && $table === 'network_tools') {
            $where[] = 'category = :category';
            $params['category'] = trim((string) $filters['category']);
        }

        if (!empty($filters['difficulty']) && is_scalar($filters['difficulty']) && $table === 'programming_languages') {
            $where[] = 'difficulty = :difficulty';
            $params['difficulty'] = trim((string) $filters['difficulty']);
        }

        $whereSql = implode(' AND ', $where);
        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM {$table} WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT * FROM {$table} WHERE {$whereSql} ORDER BY id ASC LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':limit', (int) $pagination['limit'], PDO::PARAM_INT);
        $stmt->bindValue(':offset', (int) $pagination['offset'], PDO::PARAM_INT);
        $stmt->execute();

        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['is_published'] = (bool) $item['is_published'];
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
}
