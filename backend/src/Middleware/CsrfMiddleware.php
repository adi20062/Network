<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\Request;
use App\Core\Response;
use App\Core\SessionManager;

/**
 * Verifies per-session CSRF token on state-changing requests.
 */
final class CsrfMiddleware
{
    public static function verify(Request $request): void
    {
        $method = $request->method();
        if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
            return;
        }

        $hasActiveSession = !empty($_SESSION['user_id'])
            || !empty($_SESSION['admin_account_id'])
            || !empty($_SESSION['pending_2fa_user_id'])
            || isset($_COOKIE[session_name()]);

        if (!$hasActiveSession) {
            return;
        }

        $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        $expected = SessionManager::csrfToken();

        if (!is_string($headerToken) || $headerToken === '' || !hash_equals($expected, $headerToken)) {
            Response::error('Invalid or missing CSRF token. Please refresh and try again.', 403);
        }
    }
}
