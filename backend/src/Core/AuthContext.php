<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Stores authenticated user state for the current request lifecycle.
 */
final class AuthContext
{
    private static ?array $user = null;

    public static function setUser(?array $user): void
    {
        self::$user = $user;
    }

    public static function user(): ?array
    {
        return self::$user;
    }

    public static function id(): ?int
    {
        return self::$user !== null ? (int) self::$user['id'] : null;
    }

    public static function hasRole(string $roleName): bool
    {
        if (self::$user === null) {
            return false;
        }
        return in_array($roleName, self::$user['roles'] ?? [], true);
    }

    public static function hasPermission(string $permissionName): bool
    {
        if (self::$user === null) {
            return false;
        }
        return in_array($permissionName, self::$user['permissions'] ?? [], true);
    }
}
