<?php

declare(strict_types=1);

/**
 * Scheduled/CLI cleanup script for expired rate-limit buckets and aged violation events (Part 22).
 * Usage: php backend/scripts/cleanup_rate_limits.php
 */

require_once __DIR__ . '/../src/Core/Env.php';
require_once __DIR__ . '/../src/Core/Database.php';
require_once __DIR__ . '/../src/Services/RateLimiter.php';

use App\Core\Database;
use App\Core\Env;
use App\Services\RateLimiter;

Env::load(__DIR__ . '/../.env');
$config = require __DIR__ . '/../config/config.php';
Database::configure($config['db']);
RateLimiter::setConfig($config);

$res = RateLimiter::cleanupExpired();
echo "[Netprotocol RateLimit Cleanup] Deleted {$res['buckets_deleted']} expired bucket(s) and {$res['events_deleted']} aged event(s).\n";
exit(0);
