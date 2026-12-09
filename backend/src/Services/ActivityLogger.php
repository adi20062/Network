<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\Request;

/**
 * Centralized audit and activity logger writing to activity_logs.
 */
final class ActivityLogger
{
    public static function log(
        ?int $userId,
        string $action,
        ?string $entityType = null,
        ?int $entityId = null,
        ?string $description = null,
        ?Request $request = null,
        ?array $metadata = null
    ): void {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description, ip_address, user_agent, metadata_json)
                 VALUES (:uid, :action, :etype, :eid, :desc, :ip, :ua, :meta)'
            );
            $stmt->execute([
                'uid' => $userId,
                'action' => substr($action, 0, 100),
                'etype' => $entityType ? substr($entityType, 0, 60) : null,
                'eid' => $entityId,
                'desc' => $description ? substr($description, 0, 500) : null,
                'ip' => $request?->ip(),
                'ua' => $request?->userAgent(),
                'meta' => $metadata !== null ? json_encode($metadata, JSON_UNESCAPED_UNICODE) : null,
            ]);
        } catch (\Throwable) {
            // Never break primary user flows if audit logging fails
        }
    }
}
