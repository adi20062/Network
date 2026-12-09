# ROOT CAUSE ANALYSIS — NETPROTOCOL EXPLORER PRO

**Date:** 2026-12-05  
**Evidence Analyzed:** OWASP ZAP CSV 1 (`604` HTTP traffic requests), OWASP ZAP CSV 2 (`3,641` URLs), `backend/storage/logs/app.log` (`309` lines), `C:\xampp\mysql\data\mysql_error.log`, `fronted/node_modules/.vite/deps/_metadata.json`, and full backend/frontend source audit.

---

## RCA-01 — `162` HTTP `504 / Outdated Optimize Dep` Responses (Development Server)
- **Original Evidence:** ZAP CSV 1 recorded `162` `504 Outdated Optimize Dep` responses. ZAP CSV 2 captured versioned dependency requests such as `/node_modules/.vite/deps/lucide-react.js?v=ebd69691`, `/node_modules/.vite/deps/react.js?v=2db66aae`, and `/node_modules/.vite/deps/react-dom_client.js?v=f854400f`, while `_metadata.json` held a newer `browserHash`.
- **Root Cause:** `fronted/vite.config.js` omitted `optimizeDeps.include`. On initial boot, Vite pre-bundled only eagerly imported packages (`react`, `react-dom`, `react-router-dom`, `lucide-react`). When lazy simulator routes loaded `three` and `three/examples/jsm/controls/OrbitControls.js`, Vite dynamically re-ran dependency optimization, rotating `browserHash`. Any browser tab or OWASP ZAP active-scan replay carrying the previous `?v=` hash immediately received Vite's `HTTP 504 (Outdated Optimize Dep)`.
- **Resolution:** Configured explicit `optimizeDeps.include` covering all `9` eager and lazy packages in `fronted/vite.config.js` so hashes stay stable from server startup (`OPT_COUNT=9`, `VITE_HASH=935599ba`).

## RCA-02 — `63` HTTP `500` Internal Server Errors (Application & Configuration)
- **Original Evidence:** `backend/storage/logs/app.log` contained four distinct crash signatures:
  1. `Router.php:17` (`2026-12-03`): `ErrorException: preg_replace(): Allocation of JIT memory failed` (PHP PCRE JIT warning promoted to `500` by `ErrorHandler::set_error_handler`).
  2. `RateLimiter.php:99,115` (`2026-12-03`): `PDOException: SQLSTATE[40001]: 1213 Deadlock found when trying to get lock` under concurrent traffic after only 2 fixed 10ms retries.
  3. Array parameter fuzzing (`?search[]=...`, JSON array values `"email": [...]`) hitting unchecked `(string)` casts (`Array to string conversion` `E_WARNING` -> `ErrorException(500)` via `ErrorHandler`), plus unchecked exam option foreign keys.
  4. Schema reset mismatch (`2026-12-05`): After XAMPP MariaDB `Aria` crash/re-import, `netprotocol_explorer_pro` had only `30` of `69` tables (`cookie_consents`, `rate_limit_buckets`, `pending_registrations` missing -> `Base table or view not found` `500`).
- **Resolution:** Disabled `pcre.jit` at bootstrap, prevented `E_WARNING`/`E_NOTICE`/`E_DEPRECATED` from aborting HTTP requests, added 5-attempt jittered retry + contention fallback in `RateLimiter::consume()`, added `Request::safeString()` & `Validator` scalar type enforcement across services/controllers, sanitized forged exam option IDs, hardened `ErrorHandler` against leaking SQL/traces, and executed `migrate.php` (`001`–`014`) + `seed_part2_data.php`.

## RCA-03 — `71` HTTP `404` Responses & Nested `/Netprotocol/Netprotocol` Runtime Failure
- **Original Evidence:** ZAP CSV 2 listed missing `/robots.txt` and `/sitemap.xml`, plus scanner/unrelated XAMPP probes (`/wordpress`, `/Slim`, `/etc/phpmyadmin`, `/dev/null`, documentation URLs scraped from JS comments). Separately, moving the workspace into `c:\xampp\htdocs\Netprotocol\Netprotocol\` caused Vite's hardcoded `/Netprotocol` proxy rewrite to trigger `HTTP 404` for every `:5173/api/*` request.
- **Root Cause Breakdown (Part 1 Taxonomy):**
  - *Confirmed App Bugs:* Missing `robots.txt`/`sitemap.xml`; hardcoded `/Netprotocol` proxy rewrite in `vite.config.js` and `ProfileController.php`.
  - *Expected HTTP Behavior:* Unknown `/api/*` endpoints returning `404`.
  - *Invalid Scanner Requests:* Brute-forced admin/Linux paths (`/etc/phpmyadmin`, `/var/log/auth.log.`, `/tomcat-users`).
- **Resolution:** Created `fronted/public/robots.txt` & `sitemap.xml`; updated `vite.config.js` with `resolveApachePrefix()` and `ProfileController.php` with `SCRIPT_NAME` resolution; updated `Router.php` to support `HEAD` on `GET` routes and emit `405 METHOD_NOT_ALLOWED` + `Allow` header when only the HTTP method mismatches.

## RCA-04 — `38` HTTP `400` Bad Request Responses
- **Original Evidence:** ZAP Active Scanner mutated JSON bodies, headers, and query strings against endpoints expecting `application/json` objects or valid reset tokens (`Request.php:38`, `AuthController`, `AdminController`).
- **Root Cause:** Majority of the `38` `400`s were **Expected HTTP behavior** against malformed ZAP scanner payloads. However, `Request.php` accepted non-object JSON scalars (`"abc"`, `123`) as empty arrays and `Response::error()` omitted standardized machine-readable error `"code"` keys.
- **Resolution:** Tightened `Request::__construct()` to return `400 INVALID_JSON` on non-object/non-array JSON payloads, rejected `%00`/null-byte URIs with `400 BAD_REQUEST`, and added deterministic `"code"` fields to `Response::error()`.

## RCA-05 — `3,121` `phpMyAdmin` & `localhost` Discovery Records in CSV 2
- **Original Evidence:** ZAP CSV 2 recorded `3,121` URLs under `http://localhost/phpmyadmin/...` enumerating databases including `netprotocol_explorer_pro`, `learnstack_db`, `ai_business_assistant`, `netxpert_db`, and `online_compiler`.
- **Root Cause:** XAMPP serves `/phpmyadmin` and `/dashboard` at root `http://localhost/`. While proxying browser traffic through OWASP ZAP, visiting localhost XAMPP pages allowed ZAP's spider to index phpMyAdmin routes and database parameter names. This is a **Configuration issue** on the XAMPP Apache host outside the Netprotocol repository; application-level database files are blocked (`database/.htaccess` -> `HTTP 403`) and a least-privilege DB account script (`database/least_privilege_user.sql`) is provided.
