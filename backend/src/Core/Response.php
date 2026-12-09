<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Standardized JSON response helper with hardened HTTP security headers.
 */
final class Response
{
    public static function json(
        bool $success,
        string $message,
        mixed $data = null,
        int $statusCode = 200,
        array $extra = []
    ): never {
        if (!headers_sent()) {
            http_response_code($statusCode);
            header('Content-Type: application/json; charset=utf-8');
            header('X-Content-Type-Options: nosniff');
            header('X-Frame-Options: DENY');
            header('Referrer-Policy: strict-origin-when-cross-origin');
            header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
            header('Permissions-Policy: geolocation=(), microphone=(), camera=()');
            header('X-Permitted-Cross-Domain-Policies: none');
            header('Cache-Control: no-store, no-cache, must-revalidate');
            if (Request::isHttps()) {
                header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
            }
        }

        $payload = array_merge([
            'success' => $success,
            'message' => $message,
            'data' => $data,
        ], $extra);

        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function ok(string $message = 'Operation successful', mixed $data = null, array $extra = []): never
    {
        self::json(true, $message, $data, 200, $extra);
    }

    public static function created(string $message = 'Resource created', mixed $data = null): never
    {
        self::json(true, $message, $data, 201);
    }

    public static function error(
        string $message,
        int $statusCode = 400,
        mixed $errors = null,
        ?string $code = null
    ): never {
        $resolvedCode = $code ?? self::defaultErrorCode($statusCode);
        $extra = ['code' => $resolvedCode];
        if ($errors !== null) {
            $extra['errors'] = $errors;
        }
        self::json(false, $message, null, $statusCode, $extra);
    }

    public static function defaultErrorCode(int $statusCode): string
    {
        return match ($statusCode) {
            400 => 'BAD_REQUEST',
            401 => 'UNAUTHORIZED',
            403 => 'FORBIDDEN',
            404 => 'NOT_FOUND',
            405 => 'METHOD_NOT_ALLOWED',
            409 => 'CONFLICT',
            413 => 'PAYLOAD_TOO_LARGE',
            422 => 'VALIDATION_ERROR',
            429 => 'RATE_LIMIT_EXCEEDED',
            502, 503, 504 => 'UPSTREAM_UNAVAILABLE',
            default => $statusCode >= 500 ? 'SERVER_ERROR' : 'REQUEST_ERROR',
        };
    }
}
