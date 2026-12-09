# NETPROTOCOL EXPLORER PRO — Production Deployment & Security Guide

This document outlines the production deployment requirements for **NETPROTOCOL EXPLORER PRO** (`React 19 JSX + Vite + Tailwind CSS + PHP 8.1+ + PDO + MySQL/MariaDB`).

---

## 1. Server Requirements

- **PHP**: `8.1+` with `pdo_mysql`, `openssl`, `curl`, `mbstring`, `fileinfo`, `json` extensions enabled.
- **Database**: MariaDB `10.4+` or MySQL `8.0+` (`utf8mb4` character set).
- **Web Server**: Apache `2.4+` (with `mod_rewrite`, `mod_headers`) or Nginx + PHP-FPM.
- **Node.js (Build-Time Only)**: `18+` to compile `fronted/` (`npm run build`) into static assets (`fronted/dist/`).

---

## 2. Environment Configuration (`backend/.env`)

Never commit `backend/.env` to source control. Set all production values:

```env
APP_ENV=production
APP_DEBUG=false
APP_URL=https://yourdomain.com
FRONTEND_URL=https://yourdomain.com
ALLOWED_ORIGINS=https://yourdomain.com
APP_KEY=<64-char-random-hex-key>

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=netprotocol_explorer_pro
DB_USER=<db_user>
DB_PASS=<strong_db_password>
DB_CHARSET=utf8mb4

SESSION_NAME=NETPROTOCOL_SID
SESSION_LIFETIME=86400
SESSION_IDLE_TIMEOUT=1800
SESSION_SECURE=true
SESSION_SAMESITE=Lax

MAIL_ENABLED=true
MAIL_HOST=<smtp_host>
MAIL_PORT=587
MAIL_ENCRYPTION=tls
MAIL_USERNAME=<smtp_user>
MAIL_PASSWORD=<smtp_password>
MAIL_FROM=noreply@yourdomain.com
MAIL_FROM_NAME="NETPROTOCOL EXPLORER"

GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
GOOGLE_REDIRECT_URI=https://yourdomain.com/api/auth/google/callback

AI_PROVIDER=gemini
AI_MODEL=gemini-2.5-flash
AI_API_KEY=<server-side-ai-key>
```

---

## 3. Database Migration & Backups

1. Run migrations in order:
   ```bash
   php backend/scripts/migrate.php
   ```
2. Seed initial catalog & RBAC data (non-destructive):
   ```bash
   php backend/scripts/seed_part2_data.php
   ```
3. Schedule automated daily `mysqldump` backups of `netprotocol_explorer_pro` with off-server encrypted retention.

---

## 4. Security Checklist

- `APP_DEBUG=false` in production (prevents stack trace or exception message disclosure).
- `SESSION_SECURE=true` over HTTPS (`HttpOnly` + `SameSite=Lax` enforced by `SessionManager`).
- `uploads/avatars/.htaccess` and `uploads/ai_attachments/.htaccess` block PHP execution.
- `api/` and `backend/` enforce `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy`.
- SSRF protections in `ToolController::httpHeaders()` and `PlaygroundController::execute()` block private, loopback, CGNAT (`100.64.0.0/10`), and reserved IP ranges.
- Never expose `GOOGLE_CLIENT_SECRET`, `MAIL_PASSWORD`, `APP_KEY`, or `AI_API_KEY` in frontend code.
