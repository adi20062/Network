# Installation Guide — Netprotocol Explorer Pro

## Prerequisites
- **PHP**: 8.1 or higher (tested on PHP 8.2.12 and PHP 8.4.28) with `pdo_mysql`, `openssl`, `mbstring`, `json`, `session`, and `curl` extensions enabled.
- **Database**: MySQL 8.0+ or MariaDB 10.4+ (tested on `10.4.32-MariaDB`).
- **Web Server**: Apache (XAMPP) with `mod_rewrite` enabled, or PHP built-in development server.
- **Node.js & npm**: Node.js 18+ and npm 9+ (tested on Node `v24.19.0`, npm `11.17.0`).

---

## Step 1: Configure Backend Environment
```bash
copy backend\.env.example backend\.env
```
Update `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASS` inside `backend/.env` if your MySQL credentials differ from default XAMPP (`root` with empty password).

## Step 2: Create & Seed the MySQL Database
Option A — Run the idempotent PHP migration runner (recommended):
```bash
php backend/scripts/migrate.php
```

Option B — Import SQL files manually via MySQL CLI or phpMyAdmin:
```bash
mysql -u root -p < database/database.sql
mysql -u root -p < database/seed.sql
```

## Step 3: Install & Run the Frontend
```bash
cd fronted
npm install
npm run dev
```
Vite runs on `http://localhost:5173` and automatically proxies `/api/*` requests to `http://localhost/Netprotocol/api/*`.

## Step 4: Alternative Backend Serving (Without Apache)
If you are not running XAMPP Apache, you can serve the PHP REST API directly on port `8000`:
```bash
php -S 127.0.0.1:8000 backend/public/index.php
```
And temporarily point `fronted/vite.config.js` proxy target to `http://127.0.0.1:8000` (without rewriting `/Netprotocol`).

## Step 5: Verify Installation
1. Visit `http://localhost/Netprotocol/api/health` — should return `"success": true` and `"db_connected": true`.
2. Visit `http://localhost:5173` — sign in using `learner@netprotocol.dev` / `Learner@12345` or `admin@netprotocol.dev` / `Admin@12345`.
