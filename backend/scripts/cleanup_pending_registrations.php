<?php

declare(strict_types=1);

/**
 * Scheduled/CLI cleanup script for expired `pending_registrations` (Part 20.1).
 * Deletes expired temporary records only; NEVER touches verified accounts in `users`.
 *
 * Usage:
 *   php backend/scripts/cleanup_pending_registrations.php             # purges all records with expires_at <= NOW()
 *   php backend/scripts/cleanup_pending_registrations.php --grace=86400
 */

require_once __DIR__ . '/../src/Core/Env.php';
require_once __DIR__ . '/../src/Core/Database.php';
require_once __DIR__ . '/../src/Services/PendingRegistrationService.php';

use App\Core\Database;
use App\Core\Env;
use App\Services\PendingRegistrationService;

Env::load(__DIR__ . '/../.env');
$config = require __DIR__ . '/../config/config.php';
Database::configure($config['db']);

$graceSeconds = 0;
foreach ($argv ?? [] as $arg) {
    if (str_starts_with($arg, '--grace=')) {
        $graceSeconds = max(0, (int) substr($arg, 8));
    }
}

$deleted = PendingRegistrationService::cleanupExpired($graceSeconds);
echo "[Netprotocol Cleanup] Deleted {$deleted} expired pending registration(s) (grace={$graceSeconds}s).\n";
exit(0);
