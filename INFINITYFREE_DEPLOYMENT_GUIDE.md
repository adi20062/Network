# INFINITYFREE DEPLOYMENT GUIDE — NETPROTOCOL EXPLORER PRO

**Target Platform:** InfinityFree Shared Hosting (VistaPanel, PHP 8.4, MySQL/MariaDB, Apache `/htdocs`)  
**Prepared Package Directory:** [`deployment/`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/deployment)

---

## 1. InfinityFree Environment Constraints Checked

- **PHP Version:** InfinityFree runs **PHP 8.4** on free shared hosting (strictly compatible with all backend PHP 8.1+ files; zero `php_flag` or `php_value` directives in `.htaccess`, avoiding Apache 500 crashes under mod_lsapi/FastCGI).
- **Web Document Root (`htdocs/`):** Upload all web files inside `/htdocs/`. Do not place `backend/` outside `/htdocs/` because InfinityFree enforces `open_basedir` isolation around `/htdocs/`; instead, keep `backend/` inside `/htdocs/backend/` protected by `backend/.htaccess` (`Require all denied`) + `FilesMatch` rules + `.php` config files (`production.php`).
- **Max File Size Limit:** InfinityFree rejects files larger than **10 MB**. The largest file in `deployment/` is `frontend/assets/vendor-three-*.js` (`762,315` bytes = `~0.76 MB`).
- **MySQL Restrictions:** Remote connections (`127.0.0.1` / external IPs) and `CREATE DATABASE`, `USE`, `CREATE TEMPORARY TABLE`, `DEFINER`, and `GRANT` statements are blocked. [`database/production_schema.sql`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/database/production_schema.sql) and [`database/backups/production_seed_curriculum.sql`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/database/backups/production_seed_curriculum.sql) contain zero blocked statements.
- **Email (`mail()`):** PHP's `mail()` function is disabled on InfinityFree. Configure an external SMTP provider (`smtp.gmail.com` or Brevo on Port `587` STARTTLS) in `production.php`.

---

## 2. Step-by-Step Database Creation & Import

1. Log into **InfinityFree Client Area -> VistaPanel -> MySQL Databases**.
2. Create a database (e.g., `if0_XXXXXXX_netprotocol`) and note your VistaPanel values:
   - **MySQL Hostname:** `sqlXXX.infinityfree.com` (never `localhost` or `127.0.0.1`)
   - **MySQL Username:** `if0_XXXXXXX`
   - **MySQL Password:** Your VistaPanel / hosting account password
   - **MySQL Database Name:** `if0_XXXXXXX_netprotocol`
3. Open **phpMyAdmin** inside VistaPanel for your new database.
4. Click **Import**, choose `deployment/database/production_schema.sql`, keep format **SQL**, and click **Go** (creates all `69` UTF-8MB4 tables, indexes, and foreign keys).
5. Click **Import** again, choose `deployment/database/backups/production_seed_curriculum.sql`, and click **Go** (seeds `1,294` rows of categories, protocols, languages, API technologies, tools, projects, exam questions, Bitcoin lessons, and RBAC roles/permissions).

---

## 3. Exact FTP / File Manager Upload Layout (`htdocs/`)

Upload the contents of `deployment/` (do **NOT** upload `deployment/database/` or `deployment/config/` to `htdocs/`):

```text
htdocs/
├── .htaccess               <-- from deployment/.htaccess
├── robots.txt              <-- from deployment/robots.txt (or served dynamically by api/robots.php)
├── sitemap.xml             <-- from deployment/sitemap.xml (or served dynamically by api/sitemap.php)
├── index.html              <-- from deployment/frontend/index.html
├── site.webmanifest        <-- from deployment/frontend/site.webmanifest
├── og-image.png            <-- from deployment/frontend/og-image.png
├── favicon.* / *.png       <-- from deployment/frontend/
├── assets/                 <-- entire folder from deployment/frontend/assets/
├── api/                    <-- entire folder from deployment/api/
├── backend/                <-- entire folder from deployment/backend/
│   ├── .htaccess
│   ├── config/
│   │   ├── config.php
│   │   ├── rate_limits.php
│   │   └── production.php  <-- create on server from deployment/config/production.example.php
│   ├── src/
│   └── storage/logs/
└── uploads/                <-- entire folder from deployment/uploads/
    ├── .htaccess
    └── avatars/
```

---

## 4. Production Config Setup on Server

1. Rename/copy `deployment/config/production.example.php` to `htdocs/backend/config/production.php`.
2. Fill in real domain, random 64-hex `APP_KEY`, and VistaPanel MySQL host/db/user/password:
   - `APP_ENV => 'production'`
   - `APP_DEBUG => false`
   - `APP_URL => 'https://yourdomain.infinityfreeapp.com'`
   - `FRONTEND_URL => 'https://yourdomain.infinityfreeapp.com'`
   - `ALLOWED_ORIGINS => 'https://yourdomain.infinityfreeapp.com'`
   - `SESSION_SECURE => true` (enable HTTPS SSL certificate in VistaPanel / InfinityFree Free SSL first)
3. Update `htdocs/sitemap.xml` and `htdocs/robots.txt` domain URLs (or rely on Apache `.htaccess` routing `/sitemap.xml` → `/api/sitemap.php` and `/robots.txt` → `/api/robots.php`, which read live `HTTP_HOST` automatically).

---

## 5. Creating the First Production Admin Account

Because `production_seed_curriculum.sql` intentionally omits demo user credentials, create your production admin safely via:
1. Register a real account on your live site (or insert/promote via phpMyAdmin SQL if SMTP isn't configured yet), verify email, then assign the `super_admin` role in `user_roles` / `admin_accounts` using VistaPanel phpMyAdmin.
2. Delete or never expose any temporary setup scripts afterward.
