<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\AuthContext;
use App\Core\Request;
use App\Core\Response;
use App\Services\AuditService;

/**
 * Role-based and granular permission-based authorization middleware.
 */
final class RoleMiddleware
{
    public static function requireRole(string ...$roles): callable
    {
        return static function (Request $request) use ($roles): void {
            $user = AuthContext::user();
            if ($user === null) {
                Response::error('Authentication required.', 401);
            }

            if (AuthContext::hasRole('super_admin')) {
                return;
            }

            foreach ($roles as $role) {
                if (AuthContext::hasRole($role)) {
                    return;
                }
            }

            AuditService::recordAudit(
                AuthContext::id(),
                null,
                'authz.denied',
                'role_check:' . implode(',', $roles),
                'denied',
                $request
            );
            Response::error('Forbidden: insufficient role privileges.', 403);
        };
    }

    public static function requirePermission(string $permission): callable
    {
        return static function (Request $request) use ($permission): void {
            $user = AuthContext::user();
            if ($user === null) {
                Response::error('Authentication required.', 401);
            }

            if (AuthContext::hasRole('super_admin') || AuthContext::hasPermission($permission)) {
                return;
            }

            AuditService::recordAudit(
                AuthContext::id(),
                null,
                'authz.denied',
                "permission:{$permission}",
                'denied',
                $request
            );
            Response::error("Forbidden: missing permission '{$permission}'.", 403);
        };
    }

    public static function requireAnyPermission(string ...$permissions): callable
    {
        return static function (Request $request) use ($permissions): void {
            $user = AuthContext::user();
            if ($user === null) {
                Response::error('Authentication required.', 401);
            }

            if (AuthContext::hasRole('super_admin')) {
                return;
            }

            foreach ($permissions as $perm) {
                if (AuthContext::hasPermission($perm)) {
                    return;
                }
            }

            AuditService::recordAudit(
                AuthContext::id(),
                null,
                'authz.denied',
                'permissions:' . implode(',', $permissions),
                'denied',
                $request
            );
            Response::error('Forbidden: insufficient permissions.', 403);
        };
    }
}
