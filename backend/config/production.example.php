<?php

declare(strict_types=1);

/**
 * InfinityFree / Shared Hosting Production PHP Configuration Template
 * Copy this file to backend/config/production.php on the server and fill in real values.
 * Because it is a .php file returning an array (and protected by backend/.htaccess),
 * secrets cannot be read as plaintext even if .htaccess overrides are misconfigured.
 */
return [
    'APP_NAME' => 'NETPROTOCOL EXPLORER PRO',
    'APP_ENV' => 'production',
    'APP_DEBUG' => false,
    'APP_URL' => 'https://your-domain.infinityfreeapp.com',
    'FRONTEND_URL' => 'https://your-domain.infinityfreeapp.com',
    'ALLOWED_ORIGINS' => 'https://your-domain.infinityfreeapp.com',
    'APP_KEY' => 'REPLACE_WITH_64_HEX_CHARACTER_SECRET',

    // InfinityFree MySQL settings from VistaPanel -> MySQL Databases
    // Note: Never use localhost or 127.0.0.1 on InfinityFree; use sqlXXX.infinityfree.com
    'DB_HOST' => 'sqlXXX.infinityfree.com',
    'DB_PORT' => 3306,
    'DB_NAME' => 'if0_XXXXXXX_netprotocol',
    'DB_USER' => 'if0_XXXXXXX',
    'DB_PASS' => 'REPLACE_WITH_VPANEL_MYSQL_PASSWORD',
    'DB_CHARSET' => 'utf8mb4',

    // Hardened HTTPS session cookies
    'SESSION_NAME' => 'NETPROTOCOL_SID',
    'SESSION_LIFETIME' => 86400,
    'SESSION_IDLE_TIMEOUT' => 1800,
    'SESSION_SECURE' => true,
    'SESSION_SAMESITE' => 'Lax',

    // External SMTP (InfinityFree disables PHP mail(); use Gmail/Brevo port 587 STARTTLS)
    'MAIL_ENABLED' => false,
    'MAIL_HOST' => 'smtp.gmail.com',
    'MAIL_PORT' => 587,
    'MAIL_ENCRYPTION' => 'tls',
    'MAIL_USERNAME' => 'your-address@gmail.com',
    'MAIL_PASSWORD' => 'REPLACE_WITH_APP_PASSWORD',
    'MAIL_FROM_ADDRESS' => 'your-address@gmail.com',
    'MAIL_FROM_NAME' => 'NETPROTOCOL EXPLORER PRO',

    // Optional Google OAuth 2.0
    'GOOGLE_CLIENT_ID' => '',
    'GOOGLE_CLIENT_SECRET' => '',
    'GOOGLE_REDIRECT_URI' => 'https://your-domain.infinityfreeapp.com/api/auth/google/callback',

    // Optional Server-Side AI Provider
    'AI_PROVIDER' => 'gemini',
    'AI_MODEL' => 'gemini-2.5-flash',
    'AI_API_KEY' => '',
    'AI_API_BASE_URL' => '',
    'AI_TIMEOUT_SECONDS' => 25,
];
