# NETPROTOCOL EXPLORER PRO

**Interactive Network Protocol Explorer, 2D/3D Packet & Topology Simulator, Cybersecurity Workbench, and Bitcoin Cryptography Learning Platform**

![React 19](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-3D_WebGL-000000?style=flat-square&logo=threedotjs&logoColor=white)
![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777BB4?style=flat-square&logo=php&logoColor=white)
![MySQL / MariaDB](https://img.shields.io/badge/MySQL%20%2F%20MariaDB-InnoDB_UTF8MB4-4479A1?style=flat-square&logo=mysql&logoColor=white)

NETPROTOCOL EXPLORER PRO is a full-stack computer networks and cybersecurity learning platform built with **React 19 (JSX + Vite + Tailwind CSS v4)**, a modular **PHP 8.1+ REST API**, and a **69-table MySQL/MariaDB** database. It combines an indexed internet protocol reference catalog, deterministic 2D/3D protocol and LAN/WAN topology simulators, a byte-level packet inspector, networking diagnostic tools, API architecture comparisons, a Bitcoin cryptography laboratory, scenario-based certification exams, and a server-side MySQL-grounded AI study assistant (`NETPRO AI`).

---

## Table of Contents

- [About The Project](#about-the-project)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [Project Architecture](#project-architecture)
- [Preview & Brand Assets](#preview--brand-assets)
- [Installation Guide (Windows / XAMPP & Local Dev)](#installation-guide-windows--xampp--local-dev)
- [Environment Configuration](#environment-configuration)
- [Demo Credentials](#demo-credentials)
- [API Documentation](#api-documentation)
- [Database Documentation](#database-documentation)
- [Security](#security)
- [Deployment](#deployment)
- [Documentation Index](#documentation-index)
- [Roadmap](#roadmap)
- [Contribution Guidelines](#contribution-guidelines)
- [License & Acknowledgements](#license--acknowledgements)

---

## About The Project

### What Problem It Solves
Traditional computer networks and cybersecurity tutorials rely heavily on static text and isolated diagrams. Learners struggle to connect OSI/TCP-IP layer theory with how packets actually traverse devices, how header bytes map to protocol flags, how routing and security defenses behave under faults, and how full-stack backend APIs communicate securely.

### Who Should Use It
- **Computer Science & Engineering Students** mastering OSI layers, TCP/IP, DNS, TLS, routing, and exam interviews.
- **Backend & Full-Stack Developers** comparing REST, GraphQL, gRPC, WebSockets, SSE, and server-side security controls.
- **Cybersecurity Learners** inspecting protocol risks, packet structures, SSRF defenses, CSRF/session security, and cryptographic primitives.
- **Instructors & Technical Mentors** guiding hands-on labs, topology designs, and scenario-based quizzes.

### What Makes It Different
- **Unified Simulation + Database Platform**: Combines real MySQL-backed technical references, bookmarks, exam grading, and progress persistence with browser-based 2D SVG and Three.js 3D simulations.
- **Educational Transparency**: Packet simulations, network topology builders, and Bitcoin cryptographic visualizers clearly distinguish educational simulation data from live network captures.
- **Shared-Hosting Ready**: Engineered cleanly around standard React static builds (`fronted/dist/`) + PHP 8.1+ REST API + MySQL/MariaDB without requiring Node.js backend servers or Docker in production.

---

## Key Features

1. **User Authentication, Email Verification & RBAC**
   - Registration with staged `pending_registrations` verification (unverified accounts never enter `users`), login/logout, password reset, email change verification, and account recovery.
   - Configurable Gmail/external SMTP 6-digit OTP verification, optional TOTP Two-Factor Authentication (`2FA`) with single-use recovery codes, and Google OAuth 2.0 (Authorization Code + PKCE + RS256 JWKS verification).
   - Active session/device tracking (`user_sessions`) and database-backed Role-Based Access Control (`roles`, `permissions`, `role_permissions`, `user_roles`).
2. **Network Protocol Explorer (`40` Published Protocols)**
   - Searchable, filterable, and paginated catalog covering Application, Presentation, Transport, Network, Data Link, Physical, and Security protocols.
   - Detailed pages (`ProtocolDetailPage`) featuring purpose, packet & header field breakdowns, step-by-step handshake flows, security risks, multi-language code examples, interview Q&A, personal bookmarks, and learning progress tracking.
3. **OSI Model & TCP/IP Architecture Integration**
   - Cross-referenced OSI and TCP/IP layer mappings, default port assignments, transport usage, and RFC specifications across protocol cards and inspector views.
4. **Interactive 2D & 3D Network Protocol Simulators (`34` Protocol Flows)**
   - Synchronized 2D SVG topology canvas, Three.js WebGL 3D network scene (`NetworkScene`), sequence diagrams, packet capture tables, interactive event timeline, and live packet inspector (`ProtocolSimulatorsPage`).
   - Supports play/pause/resume, step forward/backward, speed scaling, fault/latency/packet-loss injection, challenge checks, completion tracking, and native Fullscreen Mode with keyboard shortcuts.
5. **Interactive Network Topology Simulator**
   - Drag-and-connect LAN/WAN builder (`TopologySimulatorPage`) with Routers, Switches, Computers, Servers, Firewalls, and Wireless Access Points.
   - Performs client IP/subnet/gateway/port validation, shortest-path routing animation, MySQL topology saving/deletion, and fullscreen workspace support.
6. **Packet Inspector**
   - Byte-by-byte educational frame analyzer (`PacketInspectorPage`) for Ethernet II, IPv4, IPv6, TCP, UDP, DNS, and HTTP headers with synchronized hexadecimal and ASCII highlighting.
7. **Bitcoin Learning Center & 3D Algorithm Laboratories**
   - `18` structured lessons (`BitcoinOverviewPage`, `BitcoinLessonDetailPage`) backed by `bitcoin_lessons`, progress steps, and bookmarks.
   - Browser-computed `WebCrypto` / pure-JS cryptographic engines and Three.js 3D labs (`Bitcoin3DAlgorithmLabPage`, `BitcoinAlgorithmLabsPage`) covering SHA-256 (64 compression rounds + avalanche comparator), Merkle trees & SPV proofs, secp256k1 BIP 340 Schnorr signatures, UTXO selection, SegWit transaction serialization, mempool fee markets (RBF/CPFP), Proof-of-Work block header mining, and P2P network relay.
8. **Programming Languages & API Technologies**
   - **30 Networking Programming Languages** (`LanguagesPage`) comparing syntax tabs, socket/networking strengths, and frameworks.
   - **10 API Architectures** (`TechnologiesPage`: REST, GraphQL, SOAP, gRPC, WebSockets, Webhooks, JSON-RPC, XML-RPC, OpenAPI, SSE) plus an authenticated SSRF-guarded **API Playground** (`ApiPlaygroundPage`).
9. **Full-Stack Web Development Lab & `20` Network Tools**
   - `10`-module **Web Dev Lab** (`WebDevLabPage`, Modules A–J) illustrating React 19 → Fetch API → PHP 8 REST → PDO → MySQL workflows.
   - `20` interactive **Network Diagnostic & Engineering Tools** (`ToolsPage`): IPv4/IPv6 analyzers, CIDR/VLSM subnet planners, binary/decimal/hex converters, Base64/JWT decoders, hash tools, regex tester, CLI syntax cheatsheets (`Wireshark`, `tcpdump`, `curl`, `Nmap`, `dig`, `iperf3`), and SSRF-protected DNS lookup / HTTP header diagnostics.
10. **Hands-On Guided Projects & `204` Certification Exam Scenarios**
    - Milestone-driven networking engineering projects (`ProjectsPage`) and MySQL-graded scenario exams (`ExamsPage`) across categorized tracks with instant scoring and answer explanations.
11. **NETPRO AI Assistant**
    - Full-page (`NetproAiPage`) and floating (`FloatingNetproAi`) study assistant supporting English, Hindi, and Hinglish responses across study modes, grounded in a MySQL knowledge base (`ai_knowledge_base`) and configurable server-side providers (Google Gemini, OpenAI-compatible endpoints, or Ollama).
12. **Dual Administration & Security Consoles**
    - Role-scoped **Admin Console** (`AdminPage`) for user management, protocols, languages, technologies, projects, exam questions, AI configuration, and security/audit telemetry.
    - Isolated **Control Center Portal** (`/control-center/*`) backed by dedicated `admin_accounts` authentication and separate session cookies.
13. **Website-Wide Performance, Preloader, Skeletons & SEO**
    - Readiness-driven full-screen dark `Preloader`, website-wide shimmer `Skeleton` loading states, `ErrorBoundary` fallbacks, accessible `Breadcrumbs`, dynamic `<SeoHead>` Open Graph + JSON-LD schemas, dynamic PHP `sitemap.xml` & `robots.txt`, cookie consent preferences, and persistent light/dark/system themes.

---

## Technology Stack

| Layer | Technologies Used |
| --- | --- |
| **Frontend** | React 19 (`^19.2.8`), JavaScript / JSX (no TypeScript), Vite (`^8.2.0`), Tailwind CSS v4 (`@tailwindcss/vite`), React Router (`^7.18.7`), Three.js (`^0.187.0`), Lucide React (`^1.85.0`), native Fetch API |
| **Backend** | PHP 8.1+ (tested on PHP 8.4), Modular Custom PSR-4 REST API, PDO (`ATTR_EMULATE_PREPARES => false`), PHP Sessions, Strict Prepared Statements |
| **Database** | MySQL 8.0+ / MariaDB 10.4+ (tested on `10.4.32-MariaDB`, `InnoDB`, `utf8mb4_unicode_ci`) |
| **Web Server / Tooling** | Apache (`mod_rewrite`, `mod_deflate`, `mod_headers`) / XAMPP, ESLint 10 |

```mermaid
flowchart LR
    Browser["Browser (React 19 + Tailwind CSS + Three.js)"] -->|Fetch API + Credentials + CSRF| Router["Apache / PHP API (/api/*)"]
    Router -->|Middleware: CORS, Auth, RBAC, RateLimiter, CSRF| Controllers["PHP Controllers & Services"]
    Controllers -->|PDO Prepared Statements| DB[("MySQL / MariaDB (69 Tables)")]
    Controllers -.->|Optional Server-Side cURL / TLS| External["External Services (SMTP OTP, Google OAuth, LLM Provider)"]
```

---

## Project Architecture

```mermaid
flowchart TD
    subgraph Frontend ["fronted/ (React 19 SPA)"]
        Entry["index.html (#np-boot-splash) + main.jsx"]
        Pre["Preloader + BootContext"]
        Routes["App.jsx (PublicShell / HybridShell / AppShell)"]
        Pages["Pages: Home, Protocols, 3D Simulators, Bitcoin Labs, AI, Dashboard, Control Center"]
        Services["services/ (api.js, authApi, platformApi, bitcoinApi, aiApi, controlCenterApi)"]
        Entry --> Pre --> Routes --> Pages --> Services
    end

    subgraph WebRoot ["api/ (Public HTTP Entrypoints)"]
        ApiIdx["api/index.php -> backend/src/bootstrap.php"]
        SeoPts["api/sitemap.php, api/robots.php, api/seo-page.php"]
    end

    subgraph Backend ["backend/ (Protected via .htaccess)"]
        Core["Core/ (Router, Request, Response, Database, SessionManager, Env, UrlSecurity, Validator)"]
        Mw["Middleware/ (Auth, AdminAuth, Role, Csrf, Cors, RateLimit)"]
        Ctrl["Controllers/ (22 REST Controllers)"]
        Svc["Services/ (Auth, PendingReg, Protocol, Catalog, RateLimiter, Email, GoogleOAuth, AiChat, Seo)"]
        ApiIdx --> Core --> Mw --> Ctrl --> Svc
    end

    subgraph Data ["database/"]
        Schema["production_schema.sql + migrations/001..014"]
        Seeds["backups/production_seed_curriculum.sql"]
    end

    Services -->|HTTP JSON + Cookies| ApiIdx
    Svc -->|PDO| Data
```

### Repository Directory Tree

```text
├── .htaccess                          # Root Apache index denial & sensitive file protection
├── .gitignore                         # Excludes .env, production.php, node_modules, dist, logs, user uploads
├── api/
│   ├── .htaccess                      # Rewrites /api/* requests cleanly to index.php
│   ├── index.php                      # REST API entry point -> backend/src/bootstrap.php
│   ├── sitemap.php                    # Dynamic XML sitemap powered by MySQL + SeoService
│   ├── robots.php                     # Dynamic robots.txt generator
│   └── seo-page.php                   # Crawler HTML metadata + HTTP 200/301/404 renderer
├── backend/
│   ├── .htaccess                      # Denies all direct HTTP access to backend/
│   ├── .env.example                   # Environment template
│   ├── config/
│   │   ├── config.php                 # App, DB, session, SMTP, Google OAuth & AI config loader
│   │   ├── production.example.php     # Pure-PHP array production config template (shared-host safe)
│   │   └── rate_limits.php            # Sliding-window rate limit policy definitions
│   ├── public/index.php               # Built-in PHP dev server entry (php -S)
│   ├── scripts/                       # CLI tools: migrate.php, seed_part2_data.php, export_production_sql.php,
│   │                                  # build_deployment_package.php, generate_seo_files.php, provision_super_admin.php,
│   │                                  # cleanup_pending_registrations.php, cleanup_rate_limits.php
│   ├── storage/logs/.gitkeep          # Runtime log folder (app.log gitignored)
│   └── src/
│       ├── bootstrap.php              # PSR-4 autoloader & complete REST route table
│       ├── Controllers/               # 22 modular REST API controllers
│       ├── Core/                      # Router, Request, Response, Database, Env, SessionManager, UrlSecurity, Validator
│       ├── Middleware/                # Auth, AdminAuth, Role, Csrf, Cors, RateLimit middleware
│       └── Services/                  # Business logic, SMTP OTP, Google OAuth, AI client, RateLimiter, SEO
├── database/
│   ├── .htaccess                      # Denies HTTP download of SQL files
│   ├── database.sql                   # Standalone Part 1 schema DDL
│   ├── seed.sql                       # Standalone Part 1 seed data
│   ├── production_schema.sql          # Full 69-table production schema (InfinityFree phpMyAdmin ready)
│   ├── least_privilege_user.sql       # Dedicated application MySQL user privilege script
│   ├── backups/
│   │   ├── .htaccess                  # Denies HTTP access to backups
│   │   └── production_seed_curriculum.sql # Sanitized 1,294-row curriculum & RBAC seed (zero user PII/secrets)
│   └── migrations/                    # Sequential incremental SQL migrations 001 through 014
├── fronted/
│   ├── .env.example                   # VITE_SITE_URL, VITE_GSC_VERIFICATION, VITE_ADMIN_BASE_PATH
│   ├── index.html                     # Entry HTML with #np-boot-splash zero-JS preloader backdrop
│   ├── package.json                   # React 19, Vite 8, Tailwind CSS v4, React Router 7, Three.js, Lucide
│   ├── vite.config.js                 # Dynamic Apache /api proxy rewrite, optimizeDeps & Rolldown chunking
│   ├── public/                        # robots.txt, sitemap.xml, og-image.png, icons, .htaccess
│   └── src/
│       ├── App.jsx                    # Route tree, BootContext preloader wiring & lazy route suspense
│       ├── components/                # admin, ai, auth, bitcoin, bitcoin3d, brand, common, layout,
│       │                              # privacy, seo, simulators, ui, visualization3d
│       ├── config/seoCatalog.js       # Canonical routes, metadata rules & JSON-LD schema builders
│       ├── context/                   # AuthContext, AdminAuthContext, CookieConsentContext, ThemeContext, ToastContext
│       ├── engines/                   # NetworkVisualizationEngine, sha256TraceEngine, bitcoinAlgorithmTraceEngine
│       ├── features/                  # protocolSimulators (34 flows) & bitcoin cryptographic utilities
│       ├── hooks/                     # useDocumentTitle, useFullscreenWorkspace, useDebounce, useRetryCooldown
│       ├── pages/                     # Public, authenticated, simulator, bitcoin, error, and control-center pages
│       └── services/                  # Fetch API clients (api.js, authApi, platformApi, bitcoinApi, aiApi, controlCenterApi)
├── uploads/                           # User media directory with script-execution denial .htaccess
└── deployment/                        # Output target for build_deployment_package.php (see DEPLOYMENT_GUIDE.md)
```

---

## Preview & Brand Assets

The repository currently stores vector/raster brand and Open Graph assets under `fronted/public/`. *(Runtime UI screenshots of the dashboard, simulators, and admin console are not currently committed in the repository, and no public live URL is deployed in this repository.)*

<p align="center">
  <img src="fronted/public/og-image.png" alt="NETPROTOCOL EXPLORER Open Graph Preview Banner" width="760" />
</p>

- Brand vector mark: [`fronted/public/favicon.svg`](fronted/public/favicon.svg)
- Social sharing card (`1200x630`): [`fronted/public/og-image.png`](fronted/public/og-image.png)

---

## Installation Guide (Windows / XAMPP & Local Dev)

### Prerequisites
- **PHP**: `8.1+` (tested on `PHP 8.4`) with `pdo_mysql`, `openssl`, `mbstring`, `json`, `session`, `curl`, and `fileinfo` enabled
- **Database**: `MySQL 8.0+` or `MariaDB 10.4+` (tested on `10.4.32-MariaDB`)
- **Web Server**: XAMPP Apache (`mod_rewrite` enabled) or PHP built-in CLI server
- **Node.js & npm**: `Node.js 18+` (tested on `v24.19.0`)

### 1. Clone the Repository
Place the project inside your XAMPP web directory (for example `C:\xampp\htdocs\Netprotocol`):
```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git C:\xampp\htdocs\Netprotocol
cd C:\xampp\htdocs\Netprotocol
```

### 2. Configure Backend Environment
```powershell
copy backend\.env.example backend\.env
```
Edit `backend/.env` for local XAMPP development (e.g., `APP_ENV=local`, `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_NAME=netprotocol_explorer_pro`, `DB_USER=root`, `DB_PASS=` or your dedicated MySQL account, `APP_URL=http://localhost/Netprotocol`, `FRONTEND_URL=http://localhost:5173`, `ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost`).

### 3. Start Apache & MySQL and Run Database Migrations
Start **Apache** and **MySQL** in the **XAMPP Control Panel**, then run the idempotent migration runner and Part 2 curriculum seeder:
```bash
php backend/scripts/migrate.php
php backend/scripts/seed_part2_data.php
```
This creates `netprotocol_explorer_pro`, executes migrations `001` through `014` (`69` tables), and seeds the curriculum (protocols, languages, API architectures, tools, exam questions, Bitcoin lessons, and RBAC definitions).

### 4. Install Frontend Dependencies & Start Vite
```bash
cd fronted
npm install
npm run dev
```
`fronted/vite.config.js` binds to `http://127.0.0.1:5173` and automatically detects the Apache directory prefix under `htdocs/` to proxy `/api/*` requests to Apache while preserving same-origin cookies.

*(Optional without Apache)* You can also serve the PHP API with PHP's built-in server via `php -S 127.0.0.1:8000 backend/public/index.php` and point the `/api` proxy target in `fronted/vite.config.js` to `http://127.0.0.1:8000`.

### 5. Open the Application
- Verify API & DB health: `http://localhost/Netprotocol/api/health` (adjust prefix if nested)
- Open the frontend: `http://localhost:5173`

---

## Environment Configuration

Template files are provided without secrets:
- [`backend/.env.example`](backend/.env.example)
- [`backend/config/production.example.php`](backend/config/production.example.php)
- [`fronted/.env.example`](fronted/.env.example)

<details>
<summary>View complete Backend & Frontend environment variable reference</summary>

### Backend (`backend/.env` or `backend/config/production.php`)
| Variable | Purpose | Local Default / Example |
| --- | --- | --- |
| `APP_NAME` | Platform display name | `NETPROTOCOL EXPLORER PRO` |
| `APP_ENV` | Runtime mode (`local` or `production`) | `local` / `production` |
| `APP_DEBUG` | Never expose stack traces when `false` | `false` |
| `APP_URL` | Backend base URL | `http://localhost/Netprotocol` |
| `FRONTEND_URL` | Canonical frontend URL | `http://localhost:5173` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origin allowlist | `http://localhost:5173,http://127.0.0.1:5173` |
| `APP_KEY` | 64-hex symmetric key for encrypting stored AI API keys | `REPLACE_WITH_64_HEX_CHARACTER_SECRET` |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_CHARSET` | MySQL / MariaDB connection settings (`utf8mb4`) | `127.0.0.1` / `3306` / `netprotocol_explorer_pro` |
| `SESSION_NAME`, `SESSION_LIFETIME`, `SESSION_IDLE_TIMEOUT`, `SESSION_SECURE`, `SESSION_SAMESITE` | Hardened PHP session cookie configuration | `NETPROTOCOL_SID` / `86400` / `1800` / `false` (`true` on HTTPS) / `Lax` |
| `MAIL_ENABLED`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_ENCRYPTION`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | External SMTP configuration (Port `587` STARTTLS) for OTP & password reset emails | `smtp.gmail.com` / `587` / `tls` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Optional Google OAuth 2.0 Sign-In configuration | `https://yourdomain/api/auth/google/callback` |
| `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_API_BASE_URL`, `AI_TIMEOUT_SECONDS` | Server-side `NETPRO AI` LLM provider settings | `gemini` / `gemini-2.5-flash` / `30` |

### Frontend (`fronted/.env` / `fronted/.env.production`)
| Variable | Purpose | Example |
| --- | --- | --- |
| `VITE_SITE_URL` | Public HTTPS origin used for canonical URLs & Open Graph tags | `https://yourdomain.example` |
| `VITE_GSC_VERIFICATION` | Optional Google Search Console verification meta token | *(empty by default)* |
| `VITE_ADMIN_BASE_PATH` | Frontend route base for isolated Control Center portal | `/control-center` |
| `VITE_API_BASE` | Override API base prefix (defaults cleanly to `/api`) | `/api` |

</details>

---

## Demo Credentials

> **Development & Testing Only:** The credentials below come from [`database/migrations/002_seed_core_data.sql`](database/migrations/002_seed_core_data.sql) for local XAMPP testing. **Do not** import `002_seed_core_data.sql` credentials directly into a public production server without immediately rotating passwords. Use `database/backups/production_seed_curriculum.sql` (which contains zero user accounts) and `php backend/scripts/provision_super_admin.php` for production admin setup.

| Role | Email | Password |
| --- | --- | --- |
| **Student / Learner** | `learner@netprotocol.dev` | `Learner@12345` |
| **Administrator** | `admin@netprotocol.dev` | `Admin@12345` |

---

## API Documentation

- **Base URL (Vite Dev Proxy):** `/api`
- **Base URL (Apache Subdirectory):** `http://localhost/Netprotocol/api`
- **Standard JSON Envelope:**
  ```json
  {
    "success": true,
    "message": "Operation successful",
    "data": {}
  }
  ```
  Error responses include HTTP status (`400`, `401`, `403`, `404`, `405`, `422`, `429`, `500`), `"success": false`, a safe user-facing `"message"`, and a deterministic `"code"` (`INVALID_JSON`, `BAD_REQUEST`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`, `VALIDATION_ERROR`, `RATE_LIMIT_EXCEEDED`, `SERVER_ERROR`).

<details>
<summary>View Complete Verified REST API Endpoint Groups (backend/src/bootstrap.php + api/*.php)</summary>

| Group | Routes | Auth & Notes |
| --- | --- | --- |
| **Health & SEO** | `GET /`, `GET /health`, plus `/api/sitemap.php`, `/api/robots.php`, `/api/seo-page.php` | Public health check & MySQL-backed XML sitemap / robots / crawler HTML |
| **Authentication (`/auth/*`)** | `GET /auth/csrf`, `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET/POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/send-verification-otp`, `POST /auth/resend-verification-otp`, `POST /auth/verify-email-otp`, `GET /auth/verification-status`, `GET /auth/google/status`, `GET /auth/google`, `GET /auth/google/callback`, `POST /auth/change-password`, `POST /auth/account-recovery`, `POST /auth/account-recovery/confirm`, `GET /auth/sessions`, `DELETE /auth/sessions/{id}`, `POST /auth/logout-all`, `POST /auth/2fa/setup`, `POST /auth/2fa/verify-setup`, `POST /auth/2fa/verify-login`, `POST /auth/2fa/disable`, `POST /auth/2fa/recovery-codes` | Session cookies, CSRF, MySQL rate limits, Email OTP, PKCE Google OAuth, TOTP 2FA |
| **User Profile & Settings** | `GET/PATCH /profile`, `POST /profile/avatar`, `POST /profile/change-email`, `DELETE /profile/account`, `/user/profile`, `/user/change-password`, `/users/profile`, `/users/settings`, `/users/notifications`, `PUT /users/notifications/{id}/read`, `GET /users/activity` | Authenticated (`AuthMiddleware::requireAuth()`) |
| **Protocols & Bookmarks** | `GET /protocols`, `GET /protocols/categories`, `GET /protocols/{id}`, `GET /protocols/bookmarks`, `POST/PUT/DELETE /protocols`, `POST /protocols/{id}/bookmark` | Public catalog; RBAC permissions (`protocols.*`, `learning.track`) for mutations |
| **Catalogs & Diagnostics** | `GET /languages`, `GET /languages/{id}`, `GET /technologies`, `GET /technologies/{id}`, `GET /tools`, `GET /tools/{id}`, `POST /tools/dns-lookup`, `POST /tools/http-headers`, `POST /tools/ip-info` | Public read; SSRF-guarded & rate-limited outbound diagnostics |
| **Cookie Consent & Learning** | `GET/POST /cookie-consent`, `POST /cookie-consent/revoke`, `GET/POST /learning/progress`, `GET /learning/summary`, `GET /projects`, `POST /projects/{id}/progress` | Auth required for user progress & project milestones |
| **Exams** | `GET /exams/categories`, `GET /exams/questions`, `GET/POST /exams/attempts`, `GET /exams/attempts/{id}` | Auth + `exams.view` / `exams.take` permission |
| **Topologies, Simulators & Playground** | `GET/POST /topologies`, `DELETE /topologies/{id}`, `GET/POST /simulators/progress`, `POST /simulators/{id}/bookmark`, `POST /simulators/{id}/challenge`, `POST /playground/execute`, `POST /playground/demo-echo`, `GET/DELETE /playground/history` | Playground strictly guarded by `UrlSecurity` SSRF rules |
| **Bitcoin Learning Center** | `GET /bitcoin/overview`, `POST /bitcoin/progress`, `POST /bitcoin/bookmarks/{id}`, `GET/POST /bitcoin/history` | Public curriculum overview; auth required for progress/bookmarks |
| **NETPRO AI** | `GET /ai/status`, `GET /ai/usage`, `GET/POST /ai/conversations`, `GET/PATCH/DELETE /ai/conversations/{id}`, `POST /ai/attachments`, `POST /ai/feedback`, `POST /ai/chat` | Configurable rate limits; API keys never leave the PHP server |
| **Admin & Control Center** | `/admin/*` (`overview`, `users`, `roles`, `permissions`, `categories`, `languages`, `technologies`, `projects`, `questions`, `settings`, `audit-logs`, `security-events`, `security-analytics`, `ai/*`) and isolated `/admin/auth/*` + `/control-center/*` | Granular RBAC (`RoleMiddleware`) and separate `AdminAuthMiddleware` |

</details>

See [`API_DOCUMENTATION.md`](API_DOCUMENTATION.md) for payload schemas and response details.

---

## Database Documentation

- **Database Name:** `netprotocol_explorer_pro` (`InnoDB`, `utf8mb4` / `utf8mb4_unicode_ci`)
- **Total Tables:** `69` tables across migrations [`database/migrations/`](database/migrations) (`001`–`014`), consolidated into [`database/production_schema.sql`](database/production_schema.sql).

### Main Table Groups
- **Migrations & Config:** `schema_migrations`, `admin_settings`
- **Identity, Auth & Security:** `users`, `pending_registrations`, `roles`, `permissions`, `role_permissions`, `user_roles`, `user_sessions`, `user_devices`, `password_resets`, `email_verifications`, `two_factor_recovery_codes`, `remember_tokens`, `rate_limit_buckets`, `security_events`, `audit_logs`, `cookie_consents`
- **Isolated Control Center:** `admin_accounts`, `admin_roles`, `admin_permissions`, `admin_sessions`, `admin_audit_logs`
- **Protocols & Catalogs:** `categories`, `protocols`, `protocol_details`, `protocol_examples`, `protocol_bookmarks`, `programming_languages`, `api_technologies`, `network_tools`
- **Learning, Simulators, Exams & Bitcoin:** `learning_progress`, `projects`, `project_progress`, `exam_categories`, `exam_questions`, `exam_options`, `exam_attempts`, `exam_answers`, `saved_topologies`, `simulator_progress`, `simulator_bookmarks`, `simulator_challenges`, `api_playground_history`, `bitcoin_lessons`, `bitcoin_user_progress`, `bitcoin_bookmarks`, `bitcoin_simulation_history`
- **NETPRO AI:** `ai_settings`, `ai_knowledge_base`, `ai_conversations`, `ai_messages`, `ai_attachments`, `ai_usage_logs`, `ai_feedback`

See [`DATABASE.md`](DATABASE.md) and [`DATABASE_BACKUP_RESTORE.md`](DATABASE_BACKUP_RESTORE.md) for full ER diagrams, least-privilege MySQL user setup ([`database/least_privilege_user.sql`](database/least_privilege_user.sql)), and backup/restore instructions.

---

## Security

Security controls implemented directly in the backend and Apache configuration:
- **Password Hashing:** `password_hash()` (Argon2id/bcrypt) and `password_verify()`; plaintext passwords and raw OTP codes are never stored.
- **SQL Injection Prevention:** `PDO` with `ATTR_EMULATE_PREPARES => false` and bound parameters across all queries (`Database::connection()`).
- **Session Security:** `HttpOnly`, `SameSite=Lax`, auto `Secure` flag over HTTPS, strict mode, idle + absolute timeouts, session ID rotation (`session_regenerate_id(true)`), and server-side revocation via `user_sessions`.
- **CSRF Protection:** Cryptographically random session tokens enforced via `hash_equals()` and `X-CSRF-Token` headers (`CsrfMiddleware`), including explicit admin portal checks.
- **Role-Based Access Control:** Multi-permission middleware (`RoleMiddleware`, `AdminAuthMiddleware`) backed by MySQL RBAC tables on both regular and `/control-center/*` admin routes.
- **SSRF & Outbound HTTP Defense:** Centralized [`UrlSecurity.php`](backend/src/Core/UrlSecurity.php) blocks private ranges, loopback addresses, RFC 6598 CGNAT (`100.64.0.0/10`), link-local/metadata IPs (`169.254.169.254`), IPv6-mapped IPv4 (`[::ffff:127.0.0.1]`), disallowed ports, redirects (`CURLOPT_FOLLOWLOCATION=false`), and pins DNS via `CURLOPT_RESOLVE`.
- **Rate Limiting & Abuse Protection:** Atomic MySQL sliding-window [`RateLimiter.php`](backend/src/Services/RateLimiter.php) with deadlock retries protecting login, registration, OTP, password reset, search, AI chat, and diagnostics.
- **Upload & File Exposure Hardening:** Server-side `finfo` MIME + `getimagesize()` validation + `2 MB` size limit (`ProfileController`), script execution denial in [`uploads/.htaccess`](uploads/.htaccess), HTTP access denial in [`backend/.htaccess`](backend/.htaccess), [`database/.htaccess`](database/.htaccess), [`database/backups/.htaccess`](database/backups/.htaccess), and root [`.htaccess`](.htaccess), plus `ErrorHandler` hiding raw SQL errors and stack traces from HTTP clients.

---

## Deployment

NETPROTOCOL EXPLORER PRO is packaged for standard **Apache + PHP 8.1+/8.4 + MySQL/MariaDB shared hosting** (such as **InfinityFree**) without requiring Node.js on the server:

1. **Build the Frontend Production Bundle:**
   ```bash
   cd fronted
   npm run build
   ```
2. **Generate the Clean Deployment Package:**
   ```bash
   php backend/scripts/build_deployment_package.php
   ```
   This assembles `deployment/` (`frontend/`, `api/`, `backend/`, `uploads/`, `config/`, `database/`, `.htaccess`, `robots.txt`, `sitemap.xml`) excluding `node_modules`, `.env`, logs, and dev source files.
3. **Import Production SQL (`69` tables + `1,294` sanitized curriculum/RBAC rows):**
   - Import [`database/production_schema.sql`](database/production_schema.sql) and [`database/backups/production_seed_curriculum.sql`](database/backups/production_seed_curriculum.sql) via your host's phpMyAdmin.
4. **Configure Production Secrets:**
   - On shared hosts where storage outside `htdocs/` is blocked by `open_basedir`, copy [`backend/config/production.example.php`](backend/config/production.example.php) to `htdocs/backend/config/production.php` with `APP_ENV => 'production'`, `APP_DEBUG => false`, `SESSION_SECURE => true`, and your host's MySQL credentials.

For complete host-specific instructions, read [`INFINITYFREE_DEPLOYMENT_GUIDE.md`](INFINITYFREE_DEPLOYMENT_GUIDE.md), [`PRODUCTION_ENV_SETUP.md`](PRODUCTION_ENV_SETUP.md), and [`DEPLOYMENT_CHECKLIST.md`](DEPLOYMENT_CHECKLIST.md).

---

## Documentation Index

| Document | Description |
| --- | --- |
| [`AUDIT_REPORT.md`](AUDIT_REPORT.md) | Initial foundation audit report |
| [`INSTALLATION.md`](INSTALLATION.md) | Local XAMPP & Vite installation walkthrough |
| [`ENVIRONMENT_SETUP.md`](ENVIRONMENT_SETUP.md) | Local backend & frontend environment guide |
| [`DATABASE.md`](DATABASE.md) | Entity relationships & schema documentation |
| [`API_DOCUMENTATION.md`](API_DOCUMENTATION.md) | REST API contract, response format & endpoint reference |
| [`PROJECT_STRUCTURE.md`](PROJECT_STRUCTURE.md) | High-level project layout overview |
| [`GOOGLE_OAUTH_SETUP.md`](GOOGLE_OAUTH_SETUP.md) | Google Cloud OAuth 2.0 + PKCE setup guide |
| [`PRELOADER_DOCUMENTATION.md`](PRELOADER_DOCUMENTATION.md) | Full-screen startup preloader architecture & E2E checks |
| [`SEO_AUDIT_REPORT.md`](SEO_AUDIT_REPORT.md) | Technical SEO, schema, sitemap, robots & crawler HTML audit |
| [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md) & [`SECURITY_TESTING.md`](SECURITY_TESTING.md) | Security hardening register & OWASP Top 10 verification |
| [`BUG_FIX_REPORT.md`](BUG_FIX_REPORT.md) & [`ROOT_CAUSE_ANALYSIS.md`](ROOT_CAUSE_ANALYSIS.md) | HTTP 400/404/500/504 investigation & fixes |
| [`PRODUCTION_READINESS_AUDIT.md`](PRODUCTION_READINESS_AUDIT.md), [`PERFORMANCE_REPORT.md`](PERFORMANCE_REPORT.md), & [`TESTING_REPORT.md`](TESTING_REPORT.md) | Production readiness, bundle performance & test metrics |
| [`INFINITYFREE_DEPLOYMENT_GUIDE.md`](INFINITYFREE_DEPLOYMENT_GUIDE.md), [`PRODUCTION_ENV_SETUP.md`](PRODUCTION_ENV_SETUP.md), [`DATABASE_BACKUP_RESTORE.md`](DATABASE_BACKUP_RESTORE.md), & [`DEPLOYMENT_CHECKLIST.md`](DEPLOYMENT_CHECKLIST.md) | Hosting preparation, env templates, backups & launch checklist |

---

## Roadmap

### Completed
- Modular PHP 8.1+ REST API with PDO prepared statements, RBAC, session tracking, CSRF, SSRF protection, and MySQL sliding-window rate limiting
- React 19 + Vite 8 + Tailwind CSS v4 frontend with light/dark/system themes, website-wide shimmer skeleton system, and readiness-driven full-screen preloader
- `40` protocol guides, `34` 2D/3D protocol simulators, interactive topology simulator, packet byte inspector, `30` languages, `10` API technologies, `20` network tools, Web Dev Lab, guided projects, and `204` exam scenarios
- `18`-lesson Bitcoin Learning Center with Three.js 3D cryptographic algorithm labs
- `NETPRO AI` tutor integration, isolated `/control-center/*` admin portal, dynamic PHP XML sitemap + crawler SEO rendering, and automated InfinityFree deployment packager

### Pending Live Host Verification (Requires Remote Hosting Upload)
- End-to-end smoke testing on a live HTTPS domain (Google Search Console ownership verification & sitemap indexing, live InfinityFree outbound SMTP Port `587` / Google OAuth callback verification, and live Core Web Vitals telemetry)
- Optional post-deployment repository screenshots for the preview gallery

### Planned / Future Enhancements
- Additional protocol simulation scenarios and user-authored topology sharing
- Automated CI workflow for ESLint, Vite build, and PHP test suites on pull requests

---

## Contribution Guidelines

Contributions that improve protocol accuracy, simulation clarity, security, accessibility, or documentation are welcome:

1. **Fork** the repository and create a dedicated feature or fix branch (`git checkout -b fix/protocol-header-details`).
2. **Preserve** existing security guarantees (PDO prepared statements, input validation, CSRF checks, SSRF protections, and zero secrets in commits).
3. **Verify** changes locally before opening a pull request:
   - Run `npm run lint` and `npm run build` inside `fronted/`
   - Run `php -l` across any modified PHP files
4. **Report bugs** with reproduction steps, expected vs. actual HTTP status/UI behavior, and browser/PHP versions (redacting any local tokens or credentials).
5. **Submit a Pull Request** explaining *what* changed, *why* it is needed, and *how* it was tested.

---

## License & Acknowledgements

- **License:** This repository currently has **no specified open-source license** (no `LICENSE` file is included). Unless explicitly licensed later by the repository owner, all rights remain reserved.
- **Acknowledgements:** Built on open-source software including [React](https://react.dev/), [Vite](https://vite.dev/), [Tailwind CSS](https://tailwindcss.com/), [React Router](https://reactrouter.com/), [Three.js](https://threejs.org/), [Lucide Icons](https://lucide.dev/), [PHP](https://www.php.net/), and [MySQL](https://www.mysql.com/) / [MariaDB](https://mariadb.org/).
