<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * Shared read-only security analytics aggregator for authorized Admin & Control Center consoles (Part 22).
 * Never exposes plaintext secrets, OTP values, or raw passwords.
 */
final class SecurityMonitoringService
{
    public static function getAnalytics(int $limit = 25): array
    {
        $pdo = Database::connection();
        $safeLimit = max(5, min(100, $limit));

        $violations24h = (int) $pdo->query(
            'SELECT COUNT(*) FROM rate_limit_events WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)'
        )->fetchColumn();

        $violations1h = (int) $pdo->query(
            'SELECT COUNT(*) FROM rate_limit_events WHERE created_at >= DATE_SUB(NOW(), INTERVAL 1 HOUR)'
        )->fetchColumn();

        $activeBlocks = (int) $pdo->query(
            'SELECT COUNT(*) FROM rate_limit_buckets WHERE blocked_until IS NOT NULL AND blocked_until > NOW()'
        )->fetchColumn();

        $otpAbuse24h = (int) $pdo->query(
            "SELECT COUNT(*) FROM rate_limit_events
             WHERE reason = 'otp_abuse' AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)"
        )->fetchColumn();

        $loginFailures24h = (int) $pdo->query(
            'SELECT COUNT(*) FROM login_attempts WHERE success = 0 AND attempted_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)'
        )->fetchColumn();

        $resetAbuse24h = (int) $pdo->query(
            "SELECT COUNT(*) FROM rate_limit_events
             WHERE reason = 'password_reset_abuse' AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)"
        )->fetchColumn();

        $topEndpoints = $pdo->query(
            'SELECT endpoint,
                    COUNT(*) AS violations_count,
                    COUNT(DISTINCT ip_address) AS unique_ips,
                    MAX(created_at) AS last_violation_at
             FROM rate_limit_events
             WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
             GROUP BY endpoint
             ORDER BY violations_count DESC
             LIMIT 10'
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];

        foreach ($topEndpoints as &$ep) {
            $ep['violations_count'] = (int) $ep['violations_count'];
            $ep['unique_ips'] = (int) $ep['unique_ips'];
        }

        $recentStmt = $pdo->prepare(
            'SELECT id, endpoint, scope, ip_address, user_id, reason, retry_after, user_agent, created_at
             FROM rate_limit_events
             ORDER BY id DESC
             LIMIT :lim'
        );
        $recentStmt->bindValue(':lim', $safeLimit, PDO::PARAM_INT);
        $recentStmt->execute();
        $recentViolations = $recentStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $loginTrend = $pdo->query(
            'SELECT DATE(attempted_at) AS day,
                    SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) AS failed_count,
                    SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) AS success_count
             FROM login_attempts
             WHERE attempted_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
             GROUP BY DATE(attempted_at)
             ORDER BY day ASC'
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];

        foreach ($loginTrend as &$row) {
            $row['failed_count'] = (int) $row['failed_count'];
            $row['success_count'] = (int) $row['success_count'];
        }

        $suspiciousStmt = $pdo->prepare(
            "SELECT id, user_id, event_type, severity, description, ip_address, created_at
             FROM security_events
             WHERE severity IN ('warning', 'critical')
                OR event_type IN ('rate_limit.triggered', 'auth.otp_failed', 'auth.lockout_blocked', 'oauth.sub_mismatch_blocked')
             ORDER BY id DESC
             LIMIT :lim"
        );
        $suspiciousStmt->bindValue(':lim', $safeLimit, PDO::PARAM_INT);
        $suspiciousStmt->execute();
        $suspiciousEvents = $suspiciousStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        return [
            'summary' => [
                'violations_24h' => $violations24h,
                'violations_1h' => $violations1h,
                'active_blocks' => $activeBlocks,
                'otp_abuse_24h' => $otpAbuse24h,
                'login_failures_24h' => $loginFailures24h,
                'password_reset_abuse_24h' => $resetAbuse24h,
            ],
            'top_restricted_endpoints' => $topEndpoints,
            'recent_violations' => $recentViolations,
            'login_failure_trends' => $loginTrend,
            'suspicious_activity' => $suspiciousEvents,
        ];
    }
}
