<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/Core/Env.php';
require_once __DIR__ . '/../src/Core/Database.php';
require_once __DIR__ . '/../src/Services/SeoService.php';

use App\Core\Env;
use App\Services\SeoService;

Env::load(__DIR__ . '/../.env');

$baseOverride = $argv[1] ?? null;
$xml = SeoService::generateSitemapXml(is_string($baseOverride) && $baseOverride !== '' ? $baseOverride : null);
$robots = SeoService::generateRobotsTxt(is_string($baseOverride) && $baseOverride !== '' ? $baseOverride : null);

$publicDir = dirname(__DIR__, 2) . '/fronted/public';
if (!is_dir($publicDir)) {
    fwrite(STDERR, "Missing fronted/public directory\n");
    exit(1);
}

file_put_contents($publicDir . '/sitemap.xml', $xml);
file_put_contents($publicDir . '/robots.txt', $robots);

echo 'SITEMAP_URLS=' . substr_count($xml, '<url>') . ' BYTES=' . strlen($xml) . PHP_EOL;
echo 'ROBOTS_BYTES=' . strlen($robots) . PHP_EOL;
