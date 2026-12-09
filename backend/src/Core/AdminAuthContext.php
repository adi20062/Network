<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Isolated per-request context for authenticated Control Center administrators.
 * Completely separate from public user AuthContext.
 */
final class AdminAuthContext
{
    private static ?array $admin = null;

    public static function set(?array $admin): void
    {
        self::$admin = $admin;
    }

    public static function admin(): ?array
    {
        return self::$admin;
    }

    public static function id(): ?int
    {
        return isset(self::$admin['id']) ? (int) self::$admin['id'] : null;
    }

    public static function roleName(): string
    {
        return (string) (self::$admin['role_name'] ?? '');
    }

    public static function isSuperAdmin(): bool
    {
        return self::roleName() === 'SUPER_ADMIN';
    }

    public static function hasPermission(string $perm): bool
    {
        if (self::isSuperAdmin()) {
            return true;
        }
        $perms = self::$admin['permissions'] ?? [];
        return in_array($perm, $perms, true);
    }
}
