<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\AuthContext;
use App\Core\Request;
use App\Core\Response;
use App\Core\SessionManager;
use App\Services\AuditService;
use App\Services\AuthService;

/**
 * Validates active PHP session (with idle/absolute expiry) or rotates valid Remember-Me cookie.
 */
final class AuthMiddleware
{
    public static function requireAuth(): callable
    {
        return static function (Request $request): void {
            $user = self::resolveUser($request);
            if ($user === null) {
                Response::error('Authentication required. Please sign in.', 401);
            }
            AuthContext::setUser($user);
        };
    }

    public static function optionalAuth(): callable
    {
        return static function (Request $request): void {
            $user = self::resolveUser($request);
            AuthContext::setUser($user);
        };
    }

    private static function resolveUser(Request $request): ?array
    {
        $userId = $_SESSION['user_id'] ?? null;

        if ($userId && is_numeric($userId)) {
            $uid = (int) $userId;
            if (!SessionManager::isSessionValidInDb($uid)) {
                SessionManager::destroy();
            } else {
                $user = AuthService::getUserWithRbac($uid);
                if (
                    $user === null ||
                    ($user['account_status'] ?? 'active') !== 'active' ||
                    empty($user['email_verified_at'])
                ) {
                    SessionManager::destroy();
                    AuthService::clearRememberCookie(SessionManager::config());
                    return null;
                }
                SessionManager::touchCurrentSession();
                return $user;
            }
        }

        // Attempt secure Remember-Me persistent token restoration (with rotation)
        $rememberedUserId = AuthService::consumeAndRotateRememberCookie($request, SessionManager::config());
        if ($rememberedUserId !== null) {
            $user = AuthService::getUserWithRbac($rememberedUserId);
            if ($user !== null && ($user['account_status'] ?? 'active') === 'active' && !empty($user['email_verified_at'])) {
                SessionManager::createUserSession(
                    $rememberedUserId,
                    $request,
                    (int) (SessionManager::config()['lifetime'] ?? 86400)
                );
                AuditService::recordSecurityEvent(
                    $rememberedUserId,
                    'auth.remember_restored',
                    'info',
                    'Session restored and persistent remember token rotated.',
                    $request
                );
                return $user;
            }
            AuthService::clearRememberCookie(SessionManager::config());
        }

        return null;
    }
}
