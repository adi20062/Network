<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\AdminAuthContext;
use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use PDO;

/**
 * Atomic MySQL-backed sliding-window rate limiter & progressive abuse protector (Part 22).
 * Uses single-row INSERT IGNORE + SELECT ... FOR UPDATE locking to eliminate concurrency races
 * without querying full event history on allowed requests.
 */
final class RateLimiter
{
    private static array $rateLimitConfig = [
        'enabled' => true,
        'trusted_proxies' => [],
        'cleanup_interval_seconds' => 300,
        'event_retention_days' => 30,
        'defaults' => ['max_attempts' => 60, 'window_seconds' => 60, 'max_lockout_seconds' => 1800],
        'endpoints' => [],
    ];
    private static string $appKey = '';

    public static function setConfig(array $config): void
    {
        if (isset($config['rate_limits']) && is_array($config['rate_limits'])) {
            self::$rateLimitConfig = array_merge(self::$rateLimitConfig, $config['rate_limits']);
        }
        self::$appKey = (string) ($config['app']['key'] ?? '');
    }

    public static function getConfig(): array
    {
        return self::$rateLimitConfig;
    }

    public static function hashSubject(string $subject): string
    {
        $clean = strtolower(trim($subject));
        $pepper = self::$appKey !== '' ? self::$appKey : 'npe_rl_fallback';
        return hash_hmac('sha256', "rl_subj|{$clean}", $pepper);
    }

    /**
     * Evaluates and consumes one unit from a single named bucket atomically using weighted sliding window.
     */
    public static function consume(
        string $bucketKey,
        string $scope,
        string $endpoint,
        int $maxAttempts,
        int $windowSeconds,
        int $maxLockoutSeconds = 1800,
        ?string $ipAddress = null,
        ?int $userId = null,
        ?string $subjectHash = null,
        ?string $userAgent = null,
        string $violationReason = 'window_exceeded'
    ): array {
        $pdo = Database::connection();
        $safeKey = substr($bucketKey, 0, 191);
        $safeScope = substr($scope, 0, 32);
        $safeEndpoint = substr($endpoint, 0, 80);
        $winSec = max(1, $windowSeconds);
        $maxAtt = max(1, $maxAttempts);
        $maxLock = max($winSec, $maxLockoutSeconds);
        $ttlSec = max($winSec * 2, $maxLock);

        $seedBucket = static function () use ($pdo, $safeKey, $safeScope, $safeEndpoint, $winSec, $ttlSec): void {
            try {
                $pdo->prepare(
                    'INSERT IGNORE INTO rate_limit_buckets
                     (bucket_key, scope, endpoint, hits, prev_hits, window_seconds, window_start, expires_at)
                     VALUES (:k, :s, :e, 0, 0, :ws, NOW(), DATE_ADD(NOW(), INTERVAL :ttl SECOND))'
                )->execute([
                    'k' => $safeKey,
                    's' => $safeScope,
                    'e' => $safeEndpoint,
                    'ws' => $winSec,
                    'ttl' => $ttlSec,
                ]);
            } catch (\PDOException $e) {
                // Ignore harmless concurrent duplicate/deadlock on pre-seed; row now exists
                $code = (int) ($e->errorInfo[1] ?? 0);
                if (!in_array($code, [1062, 1213], true) && (string) $e->getCode() !== '40001') {
                    throw $e;
                }
            }
        };

        $seedBucket();

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $pdo->beginTransaction();
            try {
                // Direct X-lock on pre-seeded row (no in-transaction INSERT IGNORE S-lock -> zero gap-lock upgrade deadlock)
                $stmt = $pdo->prepare(
                    'SELECT id, hits, prev_hits, window_seconds, strike_count,
                            UNIX_TIMESTAMP(NOW()) AS now_ts,
                            UNIX_TIMESTAMP(window_start) AS win_ts,
                            COALESCE(UNIX_TIMESTAMP(blocked_until), 0) AS block_ts
                     FROM rate_limit_buckets
                     WHERE bucket_key = :k
                     LIMIT 1 FOR UPDATE'
                );
                $stmt->execute(['k' => $safeKey]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);

                if (!$row) {
                    $pdo->rollBack();
                    $seedBucket();
                    continue;
                }

                $nowTs = (int) $row['now_ts'];
                $winTs = (int) $row['win_ts'];
                $blockTs = (int) $row['block_ts'];
                $hits = (int) $row['hits'];
                $prevHits = (int) $row['prev_hits'];
                $strikeCount = (int) $row['strike_count'];

                if ($blockTs > $nowTs) {
                    $retryAfter = max(1, $blockTs - $nowTs);
                    $pdo->commit();
                    self::recordEvent($safeEndpoint, $safeScope, $safeKey, $ipAddress ?? '0.0.0.0', $userId, $subjectHash, 'progressive_lockout', $retryAfter, $userAgent);
                    return [
                        'allowed' => false,
                        'limit' => $maxAtt,
                        'remaining' => 0,
                        'retry_after' => $retryAfter,
                        'reset_ts' => $blockTs,
                        'strikes' => $strikeCount,
                    ];
                }

                $elapsed = max(0, $nowTs - $winTs);
                if ($elapsed >= ($winSec * 2)) {
                    $prevHits = 0;
                    $hits = 0;
                    $winTs = $nowTs;
                    $strikeCount = 0;
                    $elapsed = 0;
                } elseif ($elapsed >= $winSec) {
                    $prevHits = $hits;
                    $hits = 0;
                    $winTs += $winSec;
                    $elapsed = max(0, $nowTs - $winTs);
                }

                $weight = max(0.0, 1.0 - ($elapsed / $winSec));
                $estimated = (int) floor(($prevHits * $weight) + $hits) + 1;

                if ($estimated > $maxAtt) {
                    $nextStrikes = min(6, $strikeCount + 1);
                    $lockSec = min($maxLock, (int) ($winSec * (2 ** ($nextStrikes - 1))));
                    $expSec = max($ttlSec, $lockSec + $winSec);

                    $pdo->prepare(
                        'UPDATE rate_limit_buckets
                         SET hits = :h,
                             prev_hits = :p,
                             window_seconds = :ws,
                             window_start = FROM_UNIXTIME(:wts),
                             blocked_until = DATE_ADD(NOW(), INTERVAL :lock SECOND),
                             strike_count = :st,
                             expires_at = DATE_ADD(NOW(), INTERVAL :exp SECOND)
                         WHERE id = :id'
                    )->execute([
                        'h' => $hits,
                        'p' => $prevHits,
                        'ws' => $winSec,
                        'wts' => $winTs,
                        'lock' => $lockSec,
                        'st' => $nextStrikes,
                        'exp' => $expSec,
                        'id' => (int) $row['id'],
                    ]);
                    $pdo->commit();

                    self::recordEvent($safeEndpoint, $safeScope, $safeKey, $ipAddress ?? '0.0.0.0', $userId, $subjectHash, $violationReason, $lockSec, $userAgent);

                    return [
                        'allowed' => false,
                        'limit' => $maxAtt,
                        'remaining' => 0,
                        'retry_after' => $lockSec,
                        'reset_ts' => $nowTs + $lockSec,
                        'strikes' => $nextStrikes,
                    ];
                }

                $newHits = $hits + 1;
                $pdo->prepare(
                    'UPDATE rate_limit_buckets
                     SET hits = :h,
                         prev_hits = :p,
                         window_seconds = :ws,
                         window_start = FROM_UNIXTIME(:wts),
                         blocked_until = NULL,
                         strike_count = :st,
                         expires_at = DATE_ADD(NOW(), INTERVAL :exp SECOND)
                     WHERE id = :id'
                )->execute([
                    'h' => $newHits,
                    'p' => $prevHits,
                    'ws' => $winSec,
                    'wts' => $winTs,
                    'st' => $strikeCount,
                    'exp' => $ttlSec,
                    'id' => (int) $row['id'],
                ]);
                $pdo->commit();

                return [
                    'allowed' => true,
                    'limit' => $maxAtt,
                    'remaining' => max(0, $maxAtt - $estimated),
                    'retry_after' => 0,
                    'reset_ts' => $winTs + $winSec,
                    'strikes' => $strikeCount,
                ];
            } catch (\PDOException $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                $mysqlErr = (int) ($e->errorInfo[1] ?? 0);
                $sqlState = (string) $e->getCode();
                $isTransientLock = in_array($mysqlErr, [1205, 1213], true) || $sqlState === '40001';
                if ($isTransientLock) {
                    if ($attempt < 4) {
                        usleep(random_int(4000, 15000) * ($attempt + 1));
                        continue;
                    }
                    // Avoid HTTP 500 under extreme MySQL lock contention after bounded retries.
                    error_log("[RateLimiter] Lock contention persisted for {$safeEndpoint} ({$safeScope}): " . $e->getMessage());
                    return ['allowed' => true, 'limit' => $maxAtt, 'remaining' => 1, 'retry_after' => 0, 'reset_ts' => time() + $winSec];
                }
                throw $e;
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        return ['allowed' => true, 'limit' => $maxAtt, 'remaining' => 0, 'retry_after' => 0, 'reset_ts' => time() + $winSec];
    }

    /**
     * Checks all applicable scopes (ip, user, account, ip_account) configured for an endpoint.
     * Emits X-RateLimit-* headers and exits with standardized HTTP 429 on violation.
     */
    public static function enforceEndpoint(
        Request $request,
        string $endpoint,
        ?string $accountIdentifier = null,
        ?int $fallbackMax = null,
        ?int $fallbackWindow = null
    ): void {
        if (empty(self::$rateLimitConfig['enabled'])) {
            return;
        }

        self::maybeCleanup();

        $rule = self::$rateLimitConfig['endpoints'][$endpoint] ?? null;
        if (!is_array($rule)) {
            $rule = [
                'ip' => [
                    'max' => $fallbackMax ?? (int) (self::$rateLimitConfig['defaults']['max_attempts'] ?? 60),
                    'window' => $fallbackWindow ?? (int) (self::$rateLimitConfig['defaults']['window_seconds'] ?? 60),
                    'max_lockout' => (int) (self::$rateLimitConfig['defaults']['max_lockout_seconds'] ?? 1800),
                ],
                'message' => 'Too many requests. Please try again later.',
            ];
        }

        $ip = $request->ip();
        $ua = $request->userAgent();
        $userId = AuthContext::id() ?? AdminAuthContext::id();

        $acctRaw = $accountIdentifier;
        if ($acctRaw === null && (isset($rule['account']) || isset($rule['ip_account']))) {
            $candidate = $request->input('email') ?? $request->input('identifier') ?? $request->query('email');
            $acctRaw = is_string($candidate) ? strtolower(trim($candidate)) : null;
        }
        $acctHash = ($acctRaw !== null && $acctRaw !== '') ? self::hashSubject($acctRaw) : null;

        $checks = [];
        if (isset($rule['ip'])) {
            $checks[] = ['scope' => 'ip', 'key' => "ep:{$endpoint}:ip:{$ip}", 'cfg' => $rule['ip']];
        }
        if ($userId !== null && isset($rule['user'])) {
            $checks[] = ['scope' => 'user', 'key' => "ep:{$endpoint}:user:{$userId}", 'cfg' => $rule['user']];
        }
        if ($acctHash !== null && isset($rule['ip_account'])) {
            $ipAcctHash = substr(hash_hmac('sha256', "{$ip}|{$acctHash}", self::$appKey ?: 'npe_rl'), 0, 40);
            $checks[] = ['scope' => 'ip_account', 'key' => "ep:{$endpoint}:ipa:{$ipAcctHash}", 'cfg' => $rule['ip_account']];
        }
        if ($acctHash !== null && isset($rule['account'])) {
            $checks[] = ['scope' => 'account', 'key' => "ep:{$endpoint}:acct:" . substr($acctHash, 0, 40), 'cfg' => $rule['account']];
        }

        $tightest = null;
        $reason = match (true) {
            str_contains($endpoint, 'otp') => 'otp_abuse',
            str_contains($endpoint, 'login') => 'login_brute_force',
            str_contains($endpoint, 'forgot') || str_contains($endpoint, 'reset') => 'password_reset_abuse',
            default => 'window_exceeded',
        };

        foreach ($checks as $item) {
            $cfg = $item['cfg'];
            $res = self::consume(
                $item['key'],
                $item['scope'],
                $endpoint,
                (int) $cfg['max'],
                (int) $cfg['window'],
                (int) ($cfg['max_lockout'] ?? 1800),
                $ip,
                $userId,
                $acctHash,
                $ua,
                $reason
            );

            if ($tightest === null || $res['remaining'] < $tightest['remaining']) {
                $tightest = $res;
            }

            if (!$res['allowed']) {
                $retryAfter = max(1, (int) $res['retry_after']);
                if (!headers_sent()) {
                    header("X-RateLimit-Limit: {$res['limit']}");
                    header('X-RateLimit-Remaining: 0');
                    header("X-RateLimit-Reset: {$res['reset_ts']}");
                    header("Retry-After: {$retryAfter}");
                }

                if (in_array($item['scope'], ['ip_account', 'account'], true) || ($res['strikes'] ?? 0) >= 2) {
                    AuditService::recordSecurityEvent(
                        $userId,
                        'rate_limit.triggered',
                        ($res['strikes'] ?? 0) >= 2 ? 'warning' : 'info',
                        "Rate limit blocked {$endpoint} ({$item['scope']}) for {$retryAfter}s.",
                        $request,
                        ['endpoint' => $endpoint, 'scope' => $item['scope'], 'retry_after' => $retryAfter]
                    );
                }

                $msg = (string) ($rule['message'] ?? 'Too many requests. Please try again later.');
                Response::json(
                    false,
                    $msg,
                    null,
                    429,
                    [
                        'code' => 'RATE_LIMIT_EXCEEDED',
                        'error' => 'RATE_LIMIT_EXCEEDED',
                        'retry_after' => $retryAfter,
                        'errors' => ['retry_after' => $retryAfter],
                    ]
                );
            }
        }

        if ($tightest !== null && !headers_sent()) {
            header("X-RateLimit-Limit: {$tightest['limit']}");
            header("X-RateLimit-Remaining: {$tightest['remaining']}");
            header("X-RateLimit-Reset: {$tightest['reset_ts']}");
        }
    }

    public static function clear(string $endpoint, string $ip, ?string $accountIdentifier = null, ?int $userId = null): void
    {
        $pdo = Database::connection();
        $keys = ["ep:{$endpoint}:ip:{$ip}"];

        if ($userId !== null) {
            $keys[] = "ep:{$endpoint}:user:{$userId}";
        }
        if ($accountIdentifier !== null && trim($accountIdentifier) !== '') {
            $acctHash = self::hashSubject($accountIdentifier);
            $ipAcctHash = substr(hash_hmac('sha256', "{$ip}|{$acctHash}", self::$appKey ?: 'npe_rl'), 0, 40);
            $keys[] = "ep:{$endpoint}:ipa:{$ipAcctHash}";
            $keys[] = "ep:{$endpoint}:acct:" . substr($acctHash, 0, 40);
        }

        $placeholders = implode(',', array_fill(0, count($keys), '?'));
        $pdo->prepare("DELETE FROM rate_limit_buckets WHERE bucket_key IN ({$placeholders})")->execute($keys);

        // Keep legacy table clean too for backward compatibility
        $legacyKey = substr("{$endpoint}:{$ip}", 0, 191);
        $pdo->prepare('DELETE FROM rate_limits WHERE rate_key = ?')->execute([$legacyKey]);
    }

    public static function cleanupExpired(?int $retentionDays = null): array
    {
        $pdo = Database::connection();
        $days = max(1, $retentionDays ?? (int) (self::$rateLimitConfig['event_retention_days'] ?? 30));

        $bStmt = $pdo->prepare(
            'DELETE FROM rate_limit_buckets
             WHERE expires_at < NOW()
               AND (blocked_until IS NULL OR blocked_until < NOW())'
        );
        $bStmt->execute();
        $bucketsDeleted = $bStmt->rowCount();

        $eStmt = $pdo->prepare(
            'DELETE FROM rate_limit_events
             WHERE created_at < DATE_SUB(NOW(), INTERVAL :days DAY)'
        );
        $eStmt->bindValue(':days', $days, PDO::PARAM_INT);
        $eStmt->execute();
        $eventsDeleted = $eStmt->rowCount();

        return ['buckets_deleted' => $bucketsDeleted, 'events_deleted' => $eventsDeleted];
    }

    private static function maybeCleanup(): void
    {
        try {
            if (random_int(1, 50) === 1) {
                self::cleanupExpired();
            }
        } catch (\Throwable) {
            // Cleanup must never interrupt normal requests
        }
    }

    private static function recordEvent(
        string $endpoint,
        string $scope,
        string $bucketKey,
        string $ipAddress,
        ?int $userId,
        ?string $subjectHash,
        string $reason,
        int $retryAfter,
        ?string $userAgent
    ): void {
        try {
            $pdo = Database::connection();
            $pdo->prepare(
                'INSERT INTO rate_limit_events
                 (endpoint, scope, bucket_key, ip_address, user_id, subject_hash, reason, retry_after, user_agent)
                 VALUES (:ep, :sc, :bk, :ip, :uid, :sh, :rsn, :ra, :ua)'
            )->execute([
                'ep' => $endpoint,
                'sc' => $scope,
                'bk' => $bucketKey,
                'ip' => substr($ipAddress, 0, 45),
                'uid' => $userId,
                'sh' => $subjectHash,
                'rsn' => substr($reason, 0, 80),
                'ra' => max(0, $retryAfter),
                'ua' => $userAgent !== null ? substr($userAgent, 0, 255) : null,
            ]);
        } catch (\Throwable) {
            // Never leak DB telemetry issues to caller
        }
    }
}
