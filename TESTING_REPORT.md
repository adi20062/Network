# TESTING REPORT — NETPROTOCOL EXPLORER PRO

**Execution Date:** 2026-12-05  
**Environment:** Live Apache `2.4.71` (`http://127.0.0.1/Netprotocol/Netprotocol/api`), MariaDB `10.4.32` (`69` tables), Vite Dev Server (`http://localhost:5173`), PHP `8.4`/`8.5`, Node.js.

---

## 1. Before / After Metric Comparison

| Metric | Before (ZAP Evidence / Baseline) | After (Measured Verification) | Notes / Proof |
| --- | ---: | ---: | --- |
| **HTTP 400** | 38 (ZAP active fuzzing) | Valid requests `0`; Invalid/malformed probes `3 / 3` proper `400` (`MV-01`..`MV-03`) | Standardized `{success:false, message, code}` schema verified |
| **HTTP 404** | 71 (incl. `robots.txt`, `sitemap.xml`, runtime `/api/*` nesting bug) | App/API endpoints: `0` unexpected 404s (`17/17` live `:5173` probes `200`, `/auth/me` guest `401`); Unknown API: `404 NOT_FOUND` (`MV-06`) | `robots.txt`, `sitemap.xml`, `vite.config.js` proxy prefix fixed |
| **HTTP 500** | 63 (`app.log`: JIT warnings, RateLimiter deadlocks, schema mismatch, array fuzzing) | `0` (`MV-07`..`MV-10`, `PT-01`..`PT-19`, `T01`..`T18`, `T01`..`T14` all `0` 500s) | Migrations `001`–`014` applied; scalar & deadlock handling fixed |
| **Outdated Optimize Dep (`504`)** | 162 | `0` on probed dependency chunks (`OPT_COUNT=9`, `VITE_HASH=935599ba`, `HTTP 200` for `react.js`, `three.js`, `OrbitControls.js`) | `optimizeDeps.include` pre-bundles core + lazy Three.js upfront |
| **Security Alerts / Probes** | Pre-fix pentest: `3` live `FAIL`s (`/database/*.sql` 200, CGNAT SSRF `502`), `10` register items | **`21 / 21` Pentest Probes PASS** (`0` failed); `0` npm CVEs (`201` packages) | External OWASP ZAP CLI re-scan: **NOT TESTED** (`zap-cli`/`zap.bat` absent on host) |
| **Production Build (`vite build`)** | Main `index` chunk `392.55 kB` | **PASS** (`built in 9.00s`, main `index` chunk `156.01 kB`, `0` ESLint errors) | Chunked `vendor-react`, `vendor-icons`, `vendor-three` |

---

## 2. Automated Test Suites Executed (Post-Fix)

### A. Live Vite `:5173` Proxy, Static SEO & `optimizeDeps` Probe
- **Command:** `Invoke-WebRequest` / `curl.exe` across `http://localhost:5173/` + `_metadata.json` inspection
- **Actual Results:**
  - `200`: `/`, `/robots.txt`, `/sitemap.xml`, `/site.webmanifest`, `/protocols` (SPA route), `/api/health`, `/api/auth/csrf`, `/api/cookie-consent`, `/api/protocols?limit=6&page=1`, `/api/protocols?page=1&limit=9`, `/api/protocols/categories`, `/api/languages?limit=6&page=1`, `/api/tools?limit=1&page=1`, `/api/technologies?limit=4&page=1`, `/api/exams/categories`, `/api/ai/status`, `/api/bitcoin/overview`.
  - `401` (expected unauthenticated): `/api/auth/me`.
  - `_metadata.json`: `browserHash=935599ba`, `OPT_COUNT=9` (`lucide-react, react-dom, react-dom/client, react-router-dom, react, react/jsx-dev-runtime, react/jsx-runtime, three, three/examples/jsm/controls/OrbitControls.js`), `200` on dependency bundle probes.

### B. Master HTTP 400 / 404 / 405 / 500 Verification (`test_master_verification.php`)
- **Result:** **10 passed, 0 failed** (`MV-01`..`MV-10`)
  - `MV-01` Malformed JSON -> `400 INVALID_JSON`
  - `MV-02` Scalar JSON string body -> `400 INVALID_JSON`
  - `MV-03` Null-byte `%00` URI -> `400 BAD_REQUEST`
  - `MV-04` `HEAD /api/health` -> `200`
  - `MV-05` `POST /api/health` -> `405 METHOD_NOT_ALLOWED` (`Allow: GET, HEAD`)
  - `MV-06` Unknown API path -> `404 NOT_FOUND`
  - `MV-07` Array query & JSON fuzzing (`protocols`, `languages`, `tools`, `verification-status`, `login`, `register`) -> `200`/`422`, zero `500`s
  - `MV-08` 10x concurrent burst on `/api/protocols` -> `0` HTTP `500` errors
  - `MV-09` Exam submission with forged option ID -> safely sanitized -> `201` (no FK `500`)
  - `MV-10` Playground non-scalar `method`/`url` -> `422` (no `500`)

### C. Authorized Local Penetration Test (`test_part27_pentest.php`)
- **Result:** **21 passed, 0 failed** (`PT-01`..`PT-19`)
  - SQL/Config Exposure (`403`): `/database/database.sql`, `/database/seed.sql`, `/database/migrations/001_initial_schema.sql`, `/.gitignore`, `/backend/.env`, `/uploads/ai_attachments/`.
  - CORS & Headers: untrusted origin excluded; `nosniff`, `DENY`, `CSP`, `Referrer-Policy`, `X-Permitted-Cross-Domain-Policies: none` present.
  - Auth/RBAC/CSRF/IDOR: `/admin/overview` & `/control-center/dashboard` unauth `401`, student `403`, missing `X-CSRF-Token` `403`, cross-user topology delete & AI chat read `404`.
  - SSRF: `[::1]`, `[::ffff:127.0.0.1]`, CGNAT `100.64.0.1`, `127.0.0.1:3306`, `169.254.169.254`, and embedded creds all `403`.
  - Topology DoS Cap & Secrets: >100 nodes `422`; `/api/ai/status` exposes zero keys.

### D. Rate Limiting & Abuse Protection (`test_part22_rate_limiting.php`)
- **Result:** **12 passed, 0 failed** (`T01-02`..`T18`)
  - Verified `429 RATE_LIMIT_EXCEEDED` + `Retry-After` + `X-RateLimit-*` headers, 12-request atomic concurrency (`8` IP cap), credential stuffing & distributed account protection, untrusted `X-Forwarded-For` ignored, IPv4/IPv6 normalization, Google OAuth rate limits, admin analytics RBAC, and `cleanup_rate_limits.php`.

### E. Registration, Email OTP & Google OAuth Provisioning (`test_part20_1_pending_reg.php`)
- **Result:** **14 passed, 0 failed** (`T01`..`T14`)
  - Verified live Gmail SMTP delivery (`250 2.0.0 OK`), unverified users blocked from `users` & login (`403 verification_required`), wrong/expired OTP handling, 60s resend cooldown (`429`), rollback on failure, 4x concurrent verification race (strictly `1` user inserted), duplicate rejection (`409`), Google OAuth cleanup, and CRLF header rejection.

### F. Frontend Quality, 3D Simulators, Dependency Audit & Core PHP Lint/Units
- `php -l` across `68` backend `.php` files: `PHP_SYNTAX_ERRORS=0`
- `test_php_unit_core.php`: `5 passed, 0 failed` (`U-01`..`U-05`)
- `test_part25_3d_engine.mjs`: `5 passed, 0 failed` (`34` protocol flows + Bitcoin P2P 3D normalization)
- `npm --prefix Netprotocol/fronted run lint` (`eslint .`): `0` errors
- `npm --prefix Netprotocol/fronted run build`: `2,335` modules built in `9.00s`
- `npm --prefix Netprotocol/fronted audit --json`: `0` vulnerabilities across `201` dependencies

---

## 3. Not Tested / Manual Follow-Up Required
- **External OWASP ZAP Re-Scan:** `NOT TESTED` via automated CLI (`zap-cli`/`zap.bat` is not installed in the agent environment). Re-run OWASP ZAP against `http://localhost:5173` (restricting ZAP scope strictly to `http://localhost:5173` and `http://localhost/Netprotocol/Netprotocol/api` to exclude XAMPP `/phpmyadmin` and `/dashboard`).
- **Interactive Chrome Browser UI Regression:** `NOT TESTED` post-fix via live browser subagent (Chrome remote DevTools port unavailable); verified HTTP/API contracts, Vite dependency loading, ESLint, and Vite production build directly.
