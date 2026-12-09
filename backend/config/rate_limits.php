<?php

declare(strict_types=1);

use App\Core\Env;

/**
 * Centralized endpoint-specific rate limiting & abuse-prevention configuration (Part 22).
 * Every limit supports sliding-window calculation + progressive temporary lockout caps.
 */
return [
    'enabled' => Env::bool('RATE_LIMIT_ENABLED', true),
    'trusted_proxies' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) Env::get('TRUSTED_PROXIES', ''))
    ))),
    'cleanup_interval_seconds' => Env::int('RATE_LIMIT_CLEANUP_INTERVAL', 300),
    'event_retention_days' => Env::int('RATE_LIMIT_EVENT_RETENTION_DAYS', 30),

    'defaults' => [
        'max_attempts' => Env::int('RATE_LIMIT_DEFAULT_MAX', 60),
        'window_seconds' => Env::int('RATE_LIMIT_DEFAULT_WINDOW', 60),
        'max_lockout_seconds' => 1800,
    ],

    'endpoints' => [
        'auth_register' => [
            'ip' => ['max' => 10, 'window' => 900, 'max_lockout' => 1800],
            'ip_account' => ['max' => 5, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many registration attempts. Please try again later.',
        ],
        'auth_login' => [
            'ip' => ['max' => 20, 'window' => 900, 'max_lockout' => 1800],
            'ip_account' => ['max' => 8, 'window' => 900, 'max_lockout' => 1800],
            'account' => ['max' => 30, 'window' => 900, 'max_lockout' => 900],
            'message' => 'Too many login attempts. Please wait before trying again.',
        ],
        'auth_otp_send' => [
            'ip' => ['max' => 10, 'window' => 900, 'max_lockout' => 1800],
            'account' => ['max' => 6, 'window' => 3600, 'max_lockout' => 3600],
            'message' => 'Too many verification code requests. Please wait before requesting another.',
        ],
        'auth_otp_resend' => [
            'ip' => ['max' => 10, 'window' => 900, 'max_lockout' => 1800],
            'account' => ['max' => 6, 'window' => 3600, 'max_lockout' => 3600],
            'message' => 'Too many verification code resend attempts. Please try again later.',
        ],
        'auth_otp_verify' => [
            'ip' => ['max' => 15, 'window' => 900, 'max_lockout' => 1800],
            'ip_account' => ['max' => 8, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many OTP verification attempts. Please wait before retrying.',
        ],
        'auth_forgot' => [
            'ip' => ['max' => 8, 'window' => 900, 'max_lockout' => 1800],
            'account' => ['max' => 4, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many password reset requests. Please try again later.',
        ],
        'auth_reset' => [
            'ip' => ['max' => 8, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many password reset submissions. Please try again later.',
        ],
        'auth_2fa' => [
            'ip' => ['max' => 10, 'window' => 300, 'max_lockout' => 900],
            'user' => ['max' => 6, 'window' => 300, 'max_lockout' => 900],
            'message' => 'Too many 2FA verification attempts. Please wait before retrying.',
        ],
        'auth_recovery' => [
            'ip' => ['max' => 6, 'window' => 900, 'max_lockout' => 1800],
            'account' => ['max' => 4, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many account recovery attempts. Please wait before trying again.',
        ],
        'auth_recovery_confirm' => [
            'ip' => ['max' => 8, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many account recovery confirmation attempts.',
        ],
        'auth_google' => [
            'ip' => ['max' => 25, 'window' => 300, 'max_lockout' => 600],
            'message' => 'Too many Google authentication requests. Please try again shortly.',
        ],
        'ai_chat' => [
            'ip' => ['max' => 25, 'window' => 60, 'max_lockout' => 300],
            'user' => ['max' => 20, 'window' => 60, 'max_lockout' => 300],
            'message' => 'AI assistant rate limit reached. Please wait a moment before sending another message.',
        ],
        'ai_upload' => [
            'ip' => ['max' => 15, 'window' => 300, 'max_lockout' => 600],
            'user' => ['max' => 10, 'window' => 300, 'max_lockout' => 600],
            'message' => 'Too many AI attachment uploads. Please wait before uploading more files.',
        ],
        'search_api' => [
            'ip' => ['max' => 90, 'window' => 60, 'max_lockout' => 180],
            'user' => ['max' => 120, 'window' => 60, 'max_lockout' => 180],
            'message' => 'Too many catalog/search requests. Please slow down briefly.',
        ],
        'tools_diag' => [
            'ip' => ['max' => 25, 'window' => 300, 'max_lockout' => 600],
            'user' => ['max' => 35, 'window' => 300, 'max_lockout' => 600],
            'message' => 'Diagnostic tool rate limit exceeded. Please wait before running more checks.',
        ],
        'simulators_api' => [
            'ip' => ['max' => 60, 'window' => 60, 'max_lockout' => 180],
            'user' => ['max' => 90, 'window' => 60, 'max_lockout' => 180],
            'message' => 'Too many simulator requests. Please wait a few seconds.',
        ],
        'playground_exec' => [
            'ip' => ['max' => 25, 'window' => 300, 'max_lockout' => 600],
            'user' => ['max' => 35, 'window' => 300, 'max_lockout' => 600],
            'message' => 'Playground execution limit reached. Please wait before executing again.',
        ],
        'contact_submit' => [
            'ip' => ['max' => 5, 'window' => 900, 'max_lockout' => 1800],
            'account' => ['max' => 3, 'window' => 1800, 'max_lockout' => 3600],
            'message' => 'Too many contact submissions. Please wait before sending another inquiry.',
        ],
        'cookie_consent' => [
            'ip' => ['max' => 30, 'window' => 300, 'max_lockout' => 300],
            'message' => 'Too many consent preference updates. Please wait briefly.',
        ],
        'admin_auth_login' => [
            'ip' => ['max' => 8, 'window' => 900, 'max_lockout' => 1800],
            'ip_account' => ['max' => 5, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many administrator login attempts. Please wait before retrying.',
        ],
        'admin_auth_forgot' => [
            'ip' => ['max' => 5, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many admin recovery requests. Please wait before retrying.',
        ],
        'admin_auth_reset' => [
            'ip' => ['max' => 5, 'window' => 900, 'max_lockout' => 1800],
            'message' => 'Too many admin password reset attempts.',
        ],
    ],
];
