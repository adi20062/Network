# Environment Setup

## Backend Configuration (`backend/.env`)

Never commit `backend/.env` to version control (`.gitignore` excludes it automatically). Use `backend/.env.example` as your template.

| Variable | Default (Local) | Description |
| --- | --- | --- |
| `APP_NAME` | `Netprotocol Explorer Pro` | Application name |
| `APP_ENV` | `local` | `local` or `production` |
| `APP_DEBUG` | `true` | Set `false` in production to hide stack/file details |
| `APP_URL` | `http://localhost/Netprotocol` | Base backend URL |
| `FRONTEND_URL` | `http://localhost:5173` | Frontend origin |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost` | Comma-separated CORS allowlist |
| `DB_HOST` | `127.0.0.1` | MySQL/MariaDB hostname |
| `DB_PORT` | `3306` | MySQL/MariaDB port |
| `DB_NAME` | `netprotocol_explorer_pro` | Target database name |
| `DB_USER` | `root` | Database username |
| `DB_PASS` | *(empty)* | Database password |
| `DB_CHARSET` | `utf8mb4` | Database charset |
| `SESSION_NAME` | `NETPROTOCOL_SID` | PHP session cookie name |
| `SESSION_LIFETIME` | `86400` | Session TTL in seconds (24 hours) |
| `SESSION_SECURE` | `false` | Set `true` under HTTPS in production |
| `SESSION_SAMESITE` | `Lax` | Cookie SameSite policy (`Lax` or `Strict`) |
| `MAIL_ENABLED` | `false` | Set `true` when SMTP mail delivery is configured |
| `MAIL_FROM` | `noreply@netprotocol.dev` | Sender email address |

## Frontend Configuration (`fronted/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE` | `/api` | Base URL prefix for Fetch API calls |

In local development, `fronted/vite.config.js` proxies `/api/*` to `http://localhost/Netprotocol/api/*` so cookies stay on the same origin (`localhost:5173`).

## Production Hardening Checklist
- Set `APP_ENV=production` and `APP_DEBUG=false`.
- Set `SESSION_SECURE=true` behind HTTPS.
- Use a dedicated least-privilege MySQL user instead of `root`.
- Rotate demo account passwords immediately after seeding.
