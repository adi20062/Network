<?php

declare(strict_types=1);

use App\Core\Env;

require_once __DIR__ . '/../src/Core/Env.php';

Env::load(__DIR__ . '/../.env');
Env::loadPhpConfig(__DIR__ . '/production.php');

return [
    'app' => [
        'name' => Env::get('APP_NAME', 'NETPROTOCOL EXPLORER'),
        'env' => Env::get('APP_ENV', 'local'),
        'debug' => Env::bool('APP_DEBUG', false),
        'url' => Env::get('APP_URL', 'http://localhost/Netprotocol'),
        'frontend_url' => Env::get('FRONTEND_URL', 'http://localhost:5173'),
        'key' => Env::get('APP_KEY', ''),
        'allowed_origins' => array_values(array_filter(array_map(
            'trim',
            explode(
                ',',
                (string) Env::get(
                    'ALLOWED_ORIGINS',
                    Env::get('APP_ENV', 'local') === 'production'
                        ? (string) Env::get('FRONTEND_URL', Env::get('APP_URL', ''))
                        : 'http://localhost:5173,http://127.0.0.1:5173,http://localhost'
                )
            )
        ))),
    ],
    'db' => [
        'host' => Env::get('DB_HOST', '127.0.0.1'),
        'port' => Env::int('DB_PORT', 3306),
        'name' => Env::get('DB_NAME', 'netprotocol_explorer_pro'),
        'user' => Env::get('DB_USER', 'root'),
        'pass' => (string) Env::get('DB_PASS', ''),
        'charset' => Env::get('DB_CHARSET', 'utf8mb4'),
    ],
    'session' => [
        'name' => Env::get('SESSION_NAME', 'NETPROTOCOL_SID'),
        'lifetime' => Env::int('SESSION_LIFETIME', 86400),
        'idle_timeout' => Env::int('SESSION_IDLE_TIMEOUT', 1800),
        'secure' => Env::bool('SESSION_SECURE', false),
        'samesite' => Env::get('SESSION_SAMESITE', 'Lax'),
    ],
    'mail' => [
        'enabled' => Env::bool('MAIL_ENABLED', Env::bool('SMTP_ENABLED', false)),
        'host' => (string) (Env::get('MAIL_HOST', '') ?: Env::get('SMTP_HOST', '')),
        'port' => Env::int('MAIL_PORT', Env::int('SMTP_PORT', 587)),
        'username' => (string) (Env::get('MAIL_USERNAME', '') ?: Env::get('SMTP_USERNAME', '')),
        'password' => (string) (Env::get('MAIL_PASSWORD', '') ?: Env::get('SMTP_PASSWORD', '')),
        'encryption' => (string) (Env::get('MAIL_ENCRYPTION', '') ?: Env::get('SMTP_ENCRYPTION', 'tls')),
        'from' => (string) (Env::get('MAIL_FROM_ADDRESS', '') ?: Env::get('MAIL_FROM', '') ?: Env::get('SMTP_FROM_EMAIL', 'noreply@netprotocol.dev')),
        'from_name' => (string) (Env::get('MAIL_FROM_NAME', '') ?: Env::get('SMTP_FROM_NAME', 'NETPROTOCOL EXPLORER PRO')),
    ],
    'google' => [
        'client_id' => (string) Env::get('GOOGLE_CLIENT_ID', ''),
        'client_secret' => (string) Env::get('GOOGLE_CLIENT_SECRET', ''),
        'redirect_uri' => (string) Env::get('GOOGLE_REDIRECT_URI', 'http://localhost/Netprotocol/api/auth/google/callback'),
    ],
    'ai' => [
        'provider' => (string) Env::get('AI_PROVIDER', 'gemini'),
        'model' => (string) Env::get('AI_MODEL', 'gemini-2.5-flash'),
        'api_key' => (string) Env::get('AI_API_KEY', ''),
        'base_url' => (string) Env::get('AI_API_BASE_URL', ''),
        'timeout_seconds' => Env::int('AI_TIMEOUT_SECONDS', 30),
    ],
    'rate_limits' => require __DIR__ . '/rate_limits.php',
];
