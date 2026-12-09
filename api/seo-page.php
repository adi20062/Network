<?php

declare(strict_types=1);

require_once __DIR__ . '/../backend/src/Core/Env.php';
require_once __DIR__ . '/../backend/src/Core/Database.php';
require_once __DIR__ . '/../backend/src/Services/SeoService.php';

use App\Core\Env;
use App\Services\SeoService;

Env::load(dirname(__DIR__) . '/backend/.env');

$requestUri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
$meta = SeoService::resolveRouteMeta($requestUri);

if (!empty($meta['redirect']) && (int) ($meta['status'] ?? 200) === 301) {
    header('Location: ' . $meta['redirect'], true, 301);
    exit;
}

$status = (int) ($meta['status'] ?? 200);
http_response_code($status);
header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-cache, must-revalidate');

if (!empty($meta['robots']) && str_starts_with((string) $meta['robots'], 'noindex')) {
    header('X-Robots-Tag: ' . $meta['robots']);
}

$candidates = [
    dirname(__DIR__) . '/index.html',
    dirname(__DIR__) . '/fronted/dist/index.html',
];

$html = '';
foreach ($candidates as $file) {
    if (is_file($file) && is_readable($file)) {
        $html = (string) file_get_contents($file);
        break;
    }
}

if ($html === '') {
    $title = htmlspecialchars((string) ($meta['title'] ?? 'NETPROTOCOL EXPLORER'), ENT_QUOTES, 'UTF-8');
    $desc = htmlspecialchars((string) ($meta['description'] ?? ''), ENT_QUOTES, 'UTF-8');
    echo "<!doctype html><html lang=\"en\"><head><meta charset=\"UTF-8\"><title>{$title}</title><meta name=\"description\" content=\"{$desc}\"></head><body><h1>{$title}</h1><p>{$desc}</p></body></html>";
    exit;
}

echo SeoService::injectMetaIntoHtml($html, $meta);
