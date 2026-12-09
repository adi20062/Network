<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\Request;

/**
 * Immutable audit logging, security event logging, login attempt telemetry, and device tracking.
 */
final class AuditService
{
    private static ?string $correlationId = null;

    public static function correlationId(): string
    {
        if (self::$correlationId === null) {
            self::$correlationId = AuthService::generateUuidV4();
        }
        return self::$correlationId;
    }

    public static function recordAudit(
        ?int $actorUserId,
        ?int $targetUserId,
        string $eventType,
        string $action,
        string $outcome = 'success',
        ?Request $request = null,
        array $metadata = []
    ): void {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO audit_logs (actor_user_id, target_user_id, event_type, action, outcome, correlation_id, ip_address, metadata_json)
                 VALUES (:actor, :target, :etype, :action, :outcome, :cid, :ip, :meta)'
            );
            $stmt->execute([
                'actor' => $actorUserId,
                'target' => $targetUserId,
                'etype' => substr($eventType, 0, 80),
                'action' => substr($action, 0, 120),
                'outcome' => in_array($outcome, ['success', 'failure', 'denied'], true) ? $outcome : 'success',
                'cid' => self::correlationId(),
                'ip' => $request?->ip(),
                'meta' => !empty($metadata) ? json_encode(self::redactSensitive($metadata), JSON_UNESCAPED_UNICODE) : null,
            ]);
        } catch (\Throwable) {
            // Never disrupt request flow if audit write fails
        }
    }

    public static function recordSecurityEvent(
        ?int $userId,
        string $eventType,
        string $severity,
        string $description,
        ?Request $request = null,
        array $metadata = []
    ): void {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO security_events (user_id, event_type, severity, description, ip_address, user_agent, correlation_id, metadata_json)
                 VALUES (:uid, :etype, :sev, :desc, :ip, :ua, :cid, :meta)'
            );
            $stmt->execute([
                'uid' => $userId,
                'etype' => substr($eventType, 0, 80),
                'sev' => in_array($severity, ['info', 'warning', 'critical'], true) ? $severity : 'info',
                'desc' => substr($description, 0, 500),
                'ip' => $request?->ip(),
                'ua' => $request?->userAgent(),
                'cid' => self::correlationId(),
                'meta' => !empty($metadata) ? json_encode(self::redactSensitive($metadata), JSON_UNESCAPED_UNICODE) : null,
            ]);
        } catch (\Throwable) {
        }
    }

    public static function recordLoginAttempt(
        ?int $userId,
        string $identifier,
        bool $success,
        ?string $failureReason,
        Request $request
    ): void {
        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO login_attempts (user_id, identifier, ip_address, user_agent, success, failure_reason)
                 VALUES (:uid, :ident, :ip, :ua, :ok, :reason)'
            );
            $stmt->execute([
                'uid' => $userId,
                'ident' => substr($identifier, 0, 191),
                'ip' => $request->ip(),
                'ua' => $request->userAgent(),
                'ok' => $success ? 1 : 0,
                'reason' => $failureReason ? substr($failureReason, 0, 120) : null,
            ]);
        } catch (\Throwable) {
        }
    }

    public static function touchUserDevice(int $userId, Request $request): array
    {
        $ua = $request->userAgent();
        $parsed = AuthService::parseUserAgent($ua);
        $fp = hash('sha256', $userId . '|' . $ua);

        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO user_devices (user_id, device_fingerprint, device_name, browser, os, last_ip)
                 VALUES (:uid, :fp, :dname, :browser, :os, :ip)
                 ON DUPLICATE KEY UPDATE last_ip = VALUES(last_ip), last_seen_at = NOW()'
            );
            $stmt->execute([
                'uid' => $userId,
                'fp' => $fp,
                'dname' => $parsed['device_label'],
                'browser' => $parsed['browser'],
                'os' => $parsed['os'],
                'ip' => $request->ip(),
            ]);
        } catch (\Throwable) {
        }

        return $parsed;
    }

    private static function redactSensitive(array $data): array
    {
        $sensitiveKeys = ['password', 'password_hash', 'token', 'secret', 'session_id', 'totp_secret', 'code'];
        $clean = [];
        foreach ($data as $k => $v) {
            if (in_array(strtolower((string) $k), $sensitiveKeys, true)) {
                $clean[$k] = '[REDACTED]';
            } elseif (is_array($v)) {
                $clean[$k] = self::redactSensitive($v);
            } else {
                $clean[$k] = $v;
            }
        }
        return $clean;
    }
}
