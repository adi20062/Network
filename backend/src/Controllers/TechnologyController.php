<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Services\CatalogService;
use PDO;

final class TechnologyController
{
    public static function index(Request $request): void
    {
        $result = CatalogService::listTable(
            'api_technologies',
            ['name', 'architecture_style', 'transport_layer', 'summary'],
            ['search' => $request->query('search')],
            $request->pagination()
        );
        Response::ok('API technologies retrieved.', $result);
    }

    public static function show(Request $request): void
    {
        $idOrSlug = (string) $request->param('id');
        $col = ctype_digit($idOrSlug) ? 'id' : 'slug';
        $pdo = Database::connection();
        $stmt = $pdo->prepare("SELECT * FROM api_technologies WHERE {$col} = :val AND is_published = 1 LIMIT 1");
        $stmt->execute(['val' => $idOrSlug]);
        $item = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$item) {
            Response::error('API technology not found.', 404);
        }
        Response::ok('API technology retrieved.', ['technology' => $item]);
    }
}
