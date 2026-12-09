# SECURITY AUDIT REPORT — NETPROTOCOL EXPLORER PRO

**Audit Date:** 2026-12-05  
**Target Environment:** Local XAMPP Windows (`Apache/2.4.71`, `PHP 8.4/8.5`, `MariaDB 10.4.32`) & Vite Dev/Build (`localhost:5173`)  
**Workspace Root:** `c:\xampp\htdocs\Netprotocol\Netprotocol`  
**Audit Scope:** `68` PHP backend files (`158` REST routes), `37` React JSX pages (`54` routes), `47` UI components, `69` MySQL tables, `.htaccess` directives, `201` npm packages, and OWASP ZAP CSV telemetry (`604` HTTP traffic records, `3,641` discovered URLs).

---

## 1. Executive Summary & OWASP ZAP CSV Triage

| ZAP Evidence Source | Metric / Observation | Classification (Part 1 Taxonomy) | Action / Status |
| --- | --- | --- | --- |
| **CSV 1: `HTTP 504 / Outdated Optimize Dep`** | `162` responses on Vite dev dependency chunks (`?v=...`) | **2. Development-server issue** | Fixed via explicit `optimizeDeps.include` in `fronted/vite.config.js` (`OPT_COUNT=9`, `0` 504s on probe) |
| **CSV 1: `HTTP 500`** | `63` server errors (observed in `app.log`: `PCRE JIT` warning in `Router.php:17`, `RateLimiter` MySQL deadlock `1213`, missing migrated tables after DB reset, PHP 8 `Array to string conversion` / FK violations on fuzzed inputs) | **1. Confirmed application bug** & **5. Configuration issue** | Fixed in `bootstrap.php`, `ErrorHandler.php`, `RateLimiter.php`, `Request.php`, `Validator.php`, `ExamController.php`, `ProtocolService.php`, `CatalogService.php`, + migrations `001`–`014` applied |
| **CSV 1: `HTTP 404` & Runtime `:5173/api/*` 404** | `71` CSV 404s (missing `robots.txt` / `sitemap.xml`, scanner-fuzzed paths `/etc/phpmyadmin`, `/dev/null`, `/wordpress`, JS comment doc URLs) + Runtime nested `/Netprotocol/Netprotocol/api` proxy mismatch | **1. Confirmed bug** (`robots.txt`, `sitemap.xml`, Vite proxy prefix) + **3. Expected HTTP** + **4. Invalid scanner request** + **7. False positive** | Added `robots.txt`, `sitemap.xml`, dynamic Apache prefix resolver in `vite.config.js` & `ProfileController.php`, HTTP `405` Method Not Allowed distinction in `Router.php` |
| **CSV 1: `HTTP 400`** | `38` bad requests (scanner-fuzzed malformed JSON / encoding / control chars) | **3. Expected HTTP behavior** & **4. Invalid scanner request** + **1. Consistency gap** (`code` field missing) | Standardized `Response::error()` JSON envelope (`code`, `message`, `success`) and strict scalar/JSON object validation in `Request.php` |
| **CSV 2: phpMyAdmin & Database Exposure** | `3,121` `http://localhost/phpmyadmin/...` records, `3,292` `localhost` records exposing DB names (`ai_business_assistant`, `learnstack_db`, `netprotocol_explorer_pro`, `netxpert_db`, `online_compiler`) | **5. Configuration issue** & **6. Security vulnerability requiring verification** | Confirmed XAMPP Apache exposes `/phpmyadmin` on `localhost`; `database/.htaccess` & root `.htaccess` added for Netprotocol SQL/env isolation; `least_privilege_user.sql` & `.env.example` verified |

---

## 2. OWASP Top 10 & Architecture Security Assessment

### SEC-01 — Exposed Database Schema & Configuration Files
- **Original Evidence:** Live probe `GET /database/database.sql` (`HTTP 200`, `25,591` bytes) and `GET /database/seed.sql` (`HTTP 200`, `36,198` bytes); `/.gitignore` previously contained a plaintext sample admin password comment.
- **Root Cause:** Missing Apache deny directives in `database/` and root `.htaccess`.
- **Files Modified:** `database/.htaccess` (created), `.htaccess` (created), `.gitignore` (cleaned).
- **Changes Implemented:** `Require all denied` / `Deny from all` in `database/.htaccess`; `Options -Indexes` and `FilesMatch` blocking hidden dotfiles and `.env`, `.sql`, `.log`, `.bak`, `.sh`, `.pem`, `.key` in root `.htaccess`.
- **Verification Procedure:** `test_part27_pentest.php` (`PT-01`, `PT-02`, `PT-02B`, `PT-02C`, `PT-03`, `PT-04`).
- **Actual Test Result:** All `6` exposure probes returned **`HTTP 403`** (`PASS`).

### SEC-02 — SSRF Bypass via CGNAT (`100.64.0.0/10`), IPv6 Mapped IPv4 & Missing DNS Pinning
- **Original Evidence:** `POST /api/playground/execute` with `http://100.64.0.1/` bypassed `FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE` (`HTTP 502` after 5s TCP attempt). `ToolController::httpHeaders()` lacked `CURLOPT_RESOLVE`, IPv6 checks, and header sanitization. `AdminAiController` lacked outbound URL scheme/SSRF checks.
- **Root Cause:** PHP's built-in filter flags exclude RFC 1918/link-local but omit RFC 6598 CGNAT (`100.64.0.0/10`), mapped IPv6 (`[::ffff:127.0.0.1]`), and DNS TOCTOU resolution pinning.
- **Files Modified:** `backend/src/Core/UrlSecurity.php` (created), `backend/src/Controllers/PlaygroundController.php`, `backend/src/Controllers/ToolController.php`, `backend/src/Controllers/AdminAiController.php`, `backend/src/Services/AiProviderClient.php`.
- **Changes Implemented:** Centralized `UrlSecurity::validateExternalUrl()` blocking private, loopback, CGNAT, link-local, multicast, non-HTTP ports (allowlist `80,443,8080,8443`), and embedded credentials; pinned DNS with `CURLOPT_RESOLVE`; disabled `CURLOPT_FOLLOWLOCATION`; enforced TLS `SSL_VERIFYPEER=true` & `SSL_VERIFYHOST=2`.
- **Verification Procedure:** `test_part27_pentest.php` (`PT-13`–`PT-17`) + `test_master_verification.php` (`MV-10`).
- **Actual Test Result:** All SSRF probes (`[::1]`, `[::ffff:127.0.0.1]`, `100.64.0.1`, `127.0.0.1:3306`, `169.254.169.254`, `user:pass@example.com`) blocked with **`HTTP 403`** (`PASS`).

### SEC-03 — Information Disclosure via `ErrorHandler` Debug Leakage
- **Original Evidence:** `backend/.env` has `APP_DEBUG=true`; `ErrorHandler.php` exposed `$e->getMessage()`, exception class name, filename, and line number in JSON HTTP 500 responses when `debug=true`.
- **Root Cause:** Debug JSON payload emitted raw `\PDOException` SQL messages and internal server file context directly to HTTP callers.
- **Files Modified:** `backend/src/Core/ErrorHandler.php`, `backend/.env.example`.
- **Changes Implemented:** Exceptions (`PDOException`, `Error`, HTTP >= 500) now log strictly to `backend/storage/logs/app.log` and always return `{"success":false,"message":"Internal server error.","data":null,"code":"SERVER_ERROR"}` over HTTP.
- **Verification Procedure:** Live `:5173/api/*` probes during schema-mismatch reproduction & `test_master_verification.php`.
- **Actual Test Result:** Returned strictly `"Internal server error."` with `"code": "SERVER_ERROR"` and zero SQL/path leaks (`PASS`).

### SEC-04 — SQL Injection, CSRF, Auth, Session & RBAC Controls
- **Files Audited & Hardened:** `backend/src/Core/Database.php` (`ATTR_EMULATE_PREPARES => false`), `backend/src/Middleware/CsrfMiddleware.php` (explicit `$_SESSION['admin_account_id']` check + `hash_equals`), `backend/src/Core/SessionManager.php` + `Request.php` + `Response.php` (auto `Secure` flag & HSTS on HTTPS, `X-Permitted-Cross-Domain-Policies: none`), `backend/src/Controllers/ControlCenterController.php` (`PDO::PARAM_INT` bound `LIMIT`/`OFFSET`), `backend/src/Controllers/AuthController.php` & `ProfileController.php` (`normalized_email` sync, Google OAuth DB error masking).
- **Verification Procedure:** `test_part27_pentest.php` (`PT-05`–`PT-12`, `PT-19`), `test_part22_rate_limiting.php` (`T01`–`T18`), `test_part20_1_pending_reg.php` (`T01`–`T14`), `npm --prefix Netprotocol/fronted audit --json`.
- **Actual Test Result:** All `21` pentest probes, `12` rate-limit tests, and `14` auth/OTP tests **PASSED**; `npm audit` reported **`0` vulnerabilities** across `201` dependencies.

### SEC-05 — phpMyAdmin & Database Account Security (Part 7)
- **Original Evidence:** `3,121` `http://localhost/phpmyadmin/` URLs discovered in ZAP CSV 2; live check `SELECT CURRENT_USER()` returned `root@localhost` with `GRANT ALL PRIVILEGES ON *.* WITH GRANT OPTION` and empty password in local XAMPP `backend/.env`.
- **Root Cause:** Default XAMPP developer installation exposes `http://localhost/phpmyadmin` locally and uses `root` with no password.
- **Status & Remediation Provided:** Per Part 15 strict rules (never drop/change active local DB passwords or modify external XAMPP `C:\xampp\apache` files without migration approval), created/verified `database/least_privilege_user.sql` (`SELECT, INSERT, UPDATE, DELETE` on `netprotocol_explorer_pro.*`) and `backend/.env.example`.

### SEC-06 — InfinityFree Shared-Hosting Isolation, Upload Execution Guard & Production CORS (Part 29)
- **Files Created / Hardened:** [`uploads/.htaccess`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/uploads/.htaccess), [`database/backups/.htaccess`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/database/backups/.htaccess), [`backend/src/Core/Env.php`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/backend/src/Core/Env.php), [`backend/config/config.php`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/backend/config/config.php), [`backend/config/production.example.php`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/backend/config/production.example.php), and [`backend/src/Controllers/ProfileController.php`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/backend/src/Controllers/ProfileController.php).
- **Changes Implemented:** Blocked directory indexing and script execution across `uploads/` and `database/backups/`; added PHP array configuration (`Env::loadPhpConfig()`) so production secrets live in PHP-executed `backend/config/production.php` protected by `backend/.htaccess`; scoped default `allowed_origins` in `production` away from localhost origins; sanitized `deployment/` build package (`0` `.env`, `0` logs, `0` real user data).
- **Verification Procedure & Actual Result:** `test_part29_deployment.php` (`6 passed, 0 failed`), `test_master_verification.php` (`10 passed, 0 failed`), `test_part28_seo_php.php` (`4 passed, 0 failed`), `test_part27_pentest.php` (`21 passed, 0 failed`), `test_part22_rate_limiting.php` (`12 passed, 0 failed`), `test_part20_1_pending_reg.php` (`14 passed, 0 failed`), and `npm --prefix Netprotocol/fronted audit --json` (`0` vulnerabilities across `201` packages).

---

## 3. Remaining Security Risks & Unresolved Host Actions
1. **Host XAMPP `phpMyAdmin` Exposure:** Restrict or disable `/phpmyadmin` in `C:\xampp\apache\conf\extra\httpd-xampp.conf` (`Require local` or disable in production) outside the application folder.
2. **Local DB Root Credentials & `APP_ENV=local`:** Execute `database/least_privilege_user.sql` with a strong password and configure `backend/.env` for `APP_ENV=production`, `APP_DEBUG=false`, `SESSION_SECURE=true` behind HTTPS before internet deployment.
3. **Google OAuth & App URL Nested Path:** Because the workspace is currently nested under `c:\xampp\htdocs\Netprotocol\Netprotocol`, update `APP_URL` and `GOOGLE_REDIRECT_URI` in `backend/.env` if deploying under `/Netprotocol/Netprotocol/` rather than `/Netprotocol/`.
4. **External OWASP ZAP Re-Scan:** `zap-cli` / `zap.bat` is not installed in this CLI environment, so automated OWASP ZAP DAST active re-spidering was **NOT EXECUTED** (`NOT TESTED`) and should be run in OWASP ZAP Desktop/CLI against `http://localhost:5173`.
