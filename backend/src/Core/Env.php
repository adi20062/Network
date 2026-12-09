<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Lightweight environment file loader without external dependencies.
 */
final class Env
{
    private static bool $loaded = false;
    private static array $cache = [];

    public static function load(string $envFile): void
    {
        if (self::$loaded || !is_file($envFile)) {
            self::$loaded = true;
            return;
        }

        $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            return;
        }

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }

            $eqPos = strpos($trimmed, '=');
            if ($eqPos === false) {
                continue;
            }

            $key = trim(substr($trimmed, 0, $eqPos));
            $value = trim(substr($trimmed, $eqPos + 1));

            if (
                (str_starts_with($value, '"') && str_ends_with($value, '"')) ||
                (str_starts_with($value, "'") && str_ends_with($value, "'"))
            ) {
                $value = substr($value, 1, -1);
            }

            if (!isset($_ENV[$key]) && getenv($key) === false) {
                @putenv("{$key}={$value}");
                $_ENV[$key] = $value;
            }
            if (!isset(self::$cache[$key]) || self::$cache[$key] === '') {
                self::$cache[$key] = $value;
            }
        }

        self::$loaded = true;
    }

    /**
     * Loads a PHP array config file (safe even when .env files or putenv() are restricted).
     */
    public static function loadPhpConfig(string $phpFile): void
    {
        if (!is_file($phpFile)) {
            return;
        }
        $values = require $phpFile;
        if (!is_array($values)) {
            return;
        }
        foreach ($values as $key => $value) {
            if (!is_string($key) || $key === '' || !is_scalar($value)) {
                continue;
            }
            $strVal = is_bool($value) ? ($value ? 'true' : 'false') : (string) $value;
            if (!isset(self::$cache[$key]) || self::$cache[$key] === '') {
                self::$cache[$key] = $strVal;
            }
            if (!isset($_ENV[$key]) || $_ENV[$key] === '') {
                @putenv("{$key}={$strVal}");
                $_ENV[$key] = $strVal;
            }
        }
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $val = self::$cache[$key] ?? $_ENV[$key] ?? getenv($key);
        if ($val === false || $val === null || $val === '') {
            return $default;
        }
        return $val;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $val = self::get($key);
        if ($val === null) {
            return $default;
        }
        return filter_var($val, FILTER_VALIDATE_BOOLEAN);
    }

    public static function int(string $key, int $default = 0): int
    {
        $val = self::get($key);
        if ($val === null) {
            return $default;
        }
        return (int) $val;
    }
}
