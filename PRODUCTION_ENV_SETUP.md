# PRODUCTION ENVIRONMENT SETUP — NETPROTOCOL EXPLORER PRO

**Goal:** Separate local development settings from hardened InfinityFree/production credentials without exposing secrets over HTTP or in Git.

---

## 1. Dual Configuration Strategy (InfinityFree-Safe)

`backend/config/config.php` loads configuration in two safe stages via [`Env.php`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/backend/src/Core/Env.php):
1. `Env::load(__DIR__ . '/../.env')` (standard `.env` support, optional on shared hosts).
2. `Env::loadPhpConfig(__DIR__ . '/production.php')` (pure-PHP associative array, safe even when `.env` dotfiles or `putenv()` are restricted on InfinityFree!).

> **Why `backend/config/production.php` is recommended on InfinityFree:**
> InfinityFree locks `open_basedir` to `/htdocs/`. Keeping `production.php` inside `htdocs/backend/config/` provides two independent layers of defense: (a) [`backend/.htaccess`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/backend/.htaccess) denies HTTP requests (`403`), and (b) even if `.htaccess` were misconfigured, a `<?php return [...];` file executes and prints **zero bytes** instead of leaking plaintext credentials like `.env`.

---

## 2. Backend Variables Required in `htdocs/backend/config/production.php`

Copy [`backend/config/production.example.php`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/backend/config/production.example.php) to `htdocs/backend/config/production.php` and configure:

| Key | Development (Local XAMPP) | Production (InfinityFree HTTPS) |
| --- | --- | --- |
| `APP_ENV` | `local` | `production` |
| `APP_DEBUG` | `true` / `false` | **`false`** |
| `APP_URL` | `http://localhost/Netprotocol/Netprotocol` | `https://yourdomain.infinityfreeapp.com` |
| `FRONTEND_URL` | `http://localhost:5173` | `https://yourdomain.infinityfreeapp.com` |
| `ALLOWED_ORIGINS` | `http://localhost:5173,...` | `https://yourdomain.infinityfreeapp.com` |
| `APP_KEY` | local hex key | Fresh random 64-hex secret (`openssl rand -hex 32`) |
| `DB_HOST` | `127.0.0.1` | `sqlXXX.infinityfree.com` (from VistaPanel) |
| `DB_PORT` | `3306` | `3306` |
| `DB_NAME` | `netprotocol_explorer_pro` | `if0_XXXXXXX_netprotocol` |
| `DB_USER` | `root` (or `netprotocol_app`) | `if0_XXXXXXX` |
| `DB_PASS` | *(local dev password)* | Strong VistaPanel MySQL password |
| `SESSION_SECURE` | `false` | **`true`** (requires active HTTPS SSL) |
| `SESSION_SAMESITE` | `Lax` | `Lax` |
| `MAIL_ENABLED` | `true` / `false` | `true` (only after verifying Port 587 STARTTLS) |
| `GOOGLE_REDIRECT_URI` | `http://localhost/.../callback` | `https://yourdomain.../api/auth/google/callback` |
| `AI_API_KEY` | server `.env` | Server-side key (never `VITE_*`) |

---

## 3. Frontend Build Environment (`fronted/.env.production`)

Copy [`fronted/.env.example`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/fronted/.env.example) before running `npm --prefix fronted run build`:
- `VITE_SITE_URL=https://yourdomain.infinityfreeapp.com`
- `VITE_GSC_VERIFICATION=` *(optional Google Search Console HTML token)*
- **Never** put database passwords, SMTP passwords, `APP_KEY`, `AI_API_KEY`, or `GOOGLE_CLIENT_SECRET` in any `VITE_*` variable (Vite compiles `VITE_*` variables into public browser JS).
