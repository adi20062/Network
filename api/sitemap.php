<?php

declare(strict_types=1);

require_once __DIR__ . '/../backend/src/Core/Env.php';
require_once __DIR__ . '/../backend/src/Core/Database.php';
require_once __DIR__ . '/../backend/src/Services/SeoService.php';

use App\Core\Env;
use App\Services\SeoService;

Env::load(dirname(__DIR__) . '/backend/.env');

header('Content-Type: application/xml; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: public, max-age=3600');

echo SeoService::generateSitemapXml();
