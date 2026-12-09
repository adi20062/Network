# Production Deployment Guide — Netprotocol Explorer Pro

## 1. Architecture & Hosting Compatibility
- **Stack**: Static React 19 SPA (`fronted/dist/`) → Fetch API → PHP 8.1+ REST API (`api/` + `backend/`) → PDO → MySQL 8.0+ / MariaDB 10.4+.
- **Supported Hosting**: VPS / Cloud VM (Apache or Nginx + PHP-FPM), Docker/containers, and standard cPanel/Plesk PHP/MySQL shared hosting.
- **Shared Hosting Limitations**:
  - Some shared hosts disable outbound `ext-curl` or restrict `dns_get_record()`. When disabled, the API Playground's *Live Public Proxy* will return an error while *Educational Mock Sandbox* continues working normally.
  - Shared hosts may restrict custom Apache `mod_rewrite` overrides unless `AllowOverride All` is active; verify `.htaccess` support.
  - CLI access may be unavailable on entry-level shared hosting; import `database/database.sql` + `database/seed.sql` (or `database/migrations/*.sql`) via phpMyAdmin instead of `php backend/scripts/migrate.php`.

---

## 2. Database Setup & Least-Privilege Account
1. Create database `netprotocol_explorer_pro` and import schema + seed:
   ```bash
   php backend/scripts/migrate.php
   php backend/scripts/seed_part2_data.php
   ```
   *(Or via MySQL CLI / phpMyAdmin: run `database/migrations/001_initial_schema.sql`, `002_seed_core_data.sql`, `003_part2_schema_extensions.sql`, `004_part3_indexes.sql`, and seed data.)*
2. Create a dedicated least-privilege database account using [database/least_privilege_user.sql](database/least_privilege_user.sql) (`SELECT, INSERT, UPDATE, DELETE` only—never `root`).
3. Rotate the seeded demo passwords (`admin@netprotocol.dev` and `learner@netprotocol.dev`) immediately after first login.

---

## 3. Production Environment Configuration (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and harden values:
```ini
APP_ENV=production
APP_DEBUG=false
APP_URL=https://yourdomain.com
FRONTEND_URL=https://yourdomain.com
ALLOWED_ORIGINS=https://yourdomain.com

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=netprotocol_explorer_pro
DB_USER=netprotocol_app
DB_PASS=YOUR_STRONG_PASSWORD

SESSION_SECURE=true
SESSION_SAMESITE=Lax
```
Never commit `backend/.env` to Git (excluded via `.gitignore`).

---

## 4. Building & Deploying the Frontend
1. Build production assets:
   ```bash
   cd fronted
   npm ci
   npm run build
   ```
2. Upload the contents of `fronted/dist/` (including `fronted/dist/.htaccess` for SPA fallback routing) to your web root (e.g., `public_html/`).
3. Upload `api/` to `public_html/api/` and `backend/` alongside or inside `public_html/backend/` (protected by `backend/.htaccess` `Require all denied`).
   - **Recommended VPS layout**: Place `backend/` one directory *above* `public_html` and update `api/index.php` require path accordingly for extra defense-in-depth.

---

## 5. HTTPS, Security Headers & File Permissions
- Enforce HTTPS with valid TLS 1.2/1.3 certificates (Let's Encrypt / Certbot) and HSTS at Apache/Nginx.
- Set strict Unix file permissions on Linux servers:
  - `chmod 600 backend/.env`
  - `chmod 750 backend/storage/logs`
  - `chmod 644` for PHP/static files, `755` for directories.
- Ensure `display_errors = Off` and `log_errors = On` in production `php.ini`.

---

## 6. Backup & Restore Strategy
**Backup (Automated Daily Cron):**
```bash
mysqldump --single-transaction --routines --triggers -u netprotocol_backup -p netprotocol_explorer_pro > backup_$(date +%F).sql
```
**Restore:**
```bash
mysql -u root -p netprotocol_explorer_pro < backup_YYYY-MM-DD.sql
```
Store encrypted backups off-server and test restoration periodically.
