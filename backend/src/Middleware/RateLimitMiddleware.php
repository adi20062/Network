<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\Request;
use App\Services\RateLimiter;

/**
 * Centralized endpoint rate-limiting middleware delegating to atomic sliding-window RateLimiter.
 */
final class RateLimitMiddleware
{
    public static function limit(string $bucket, int $maxAttempts = 10, int $windowSeconds = 900): callable
    {
        return static function (Request $request) use ($bucket, $maxAttempts, $windowSeconds): void {
            RateLimiter::enforceEndpoint($request, $bucket, null, $maxAttempts, $windowSeconds);
        };
    }

    public static function clear(string $bucket, string $ip, ?string $accountIdentifier = null, ?int $userId = null): void
    {
        RateLimiter::clear($bucket, $ip, $accountIdentifier, $userId);
    }
}
