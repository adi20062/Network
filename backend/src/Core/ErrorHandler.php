<?php

declare(strict_types=1);

namespace App\Core;

use Throwable;

/**
 * Centralized error & exception handler returning uniform JSON and writing secure server logs.
 */
final class ErrorHandler
{
    public static function register(bool $debug = false): void
    {
        set_exception_handler(static function (Throwable $e) use ($debug): void {
            $rawCode = (int) $e->getCode();
            $status = ($rawCode >= 400 && $rawCode < 600) ? $rawCode : 500;

            if ($status >= 500 || $e instanceof \PDOException) {
                self::logError($e);
            }

            // Never expose raw PDO SQL errors, exception types, file paths, or stack traces over HTTP.
            if ($status < 500 && !($e instanceof \PDOException)) {
                $message = $e->getMessage() !== '' ? $e->getMessage() : 'Request validation failed.';
            } else {
                $status = 500;
                $message = 'Internal server error.';
            }

            Response::error($message, $status, null, Response::defaultErrorCode($status));
        });

        set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
            if (!(error_reporting() & $severity)) {
                return false;
            }

            // Log non-fatal warnings/notices/deprecations cleanly without aborting valid requests with HTTP 500.
            if (in_array($severity, [E_WARNING, E_NOTICE, E_USER_WARNING, E_USER_NOTICE, E_DEPRECATED, E_USER_DEPRECATED], true)) {
                self::logWarning($severity, $message, $file, $line);
                return true;
            }

            throw new \ErrorException($message, 500, $severity, $file, $line);
        });
    }

    private static function logWarning(int $severity, string $message, string $file, int $line): void
    {
        try {
            $logDir = __DIR__ . '/../../storage/logs';
            if (!is_dir($logDir)) {
                @mkdir($logDir, 0750, true);
            }
            $method = $_SERVER['REQUEST_METHOD'] ?? 'CLI';
            $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
            $entry = sprintf(
                "[%s] %s %s | PHP_WARN(%d): %s in %s:%d\n",
                gmdate('c'),
                $method,
                $uri,
                $severity,
                $message,
                basename($file),
                $line
            );
            @file_put_contents($logDir . '/app.log', $entry, FILE_APPEND | LOCK_EX);
        } catch (\Throwable) {
            // Never throw from warning logger
        }
    }

    private static function logError(Throwable $e): void
    {
        try {
            $logDir = __DIR__ . '/../../storage/logs';
            if (!is_dir($logDir)) {
                @mkdir($logDir, 0750, true);
            }
            $method = $_SERVER['REQUEST_METHOD'] ?? 'CLI';
            $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
            $entry = sprintf(
                "[%s] %s %s | %s: %s in %s:%d\n",
                gmdate('c'),
                $method,
                $uri,
                get_class($e),
                $e->getMessage(),
                basename($e->getFile()),
                $e->getLine()
            );
            @file_put_contents($logDir . '/app.log', $entry, FILE_APPEND | LOCK_EX);
        } catch (\Throwable) {
            // Never throw from error logger
        }
    }
}
