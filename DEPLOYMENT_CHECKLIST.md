# LIVE DEPLOYMENT VERIFICATION CHECKLIST — NETPROTOCOL EXPLORER PRO

Use this checklist before and immediately after uploading [`deployment/`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/deployment) to **InfinityFree** (`/htdocs`).

---

## A. Pre-Upload Preparation (Local Machine)
- [ ] Run `php backend/scripts/generate_seo_files.php https://yourdomain.infinityfreeapp.com` to stamp live domain into `robots.txt` and `sitemap.xml`.
- [ ] Set `VITE_SITE_URL=https://yourdomain.infinityfreeapp.com` (and optional `VITE_GSC_VERIFICATION`) in `fronted/.env.production` and run `npm --prefix fronted run build`.
- [ ] Run `php backend/scripts/build_deployment_package.php` to refresh `deployment/` (`0` `.env`, `0` `node_modules`, `0` logs, every file `< 10 MB`).
- [ ] Enable Free SSL / HTTPS in InfinityFree Client Area before setting `SESSION_SECURE => true`.

## B. Database Setup (VistaPanel -> phpMyAdmin)
- [ ] Create MySQL database in VistaPanel and record `DB_HOST` (`sqlXXX.infinityfree.com`), `DB_NAME`, `DB_USER`, `DB_PASS`.
- [ ] Import `deployment/database/production_schema.sql` (`69` tables created without errors).
- [ ] Import `deployment/database/backups/production_seed_curriculum.sql` (`1,294` seed rows imported).

## C. Server Upload & Configuration (`/htdocs`)
- [ ] Upload `deployment/frontend/*`, `deployment/.htaccess`, `deployment/robots.txt`, and `deployment/sitemap.xml` directly to `/htdocs/`.
- [ ] Upload `deployment/api/` to `/htdocs/api/`.
- [ ] Upload `deployment/backend/` to `/htdocs/backend/`.
- [ ] Upload `deployment/uploads/` to `/htdocs/uploads/`.
- [ ] Create `/htdocs/backend/config/production.php` from `deployment/config/production.example.php` with real VistaPanel DB credentials and `APP_DEBUG => false`.

## D. Live Post-Deploy Verification (On Live HTTPS Domain)
- [ ] `GET https://yourdomain/api/health` returns `HTTP 200` with `db_time` populated (`"success": true`).
- [ ] `GET https://yourdomain/backend/.env` and `GET https://yourdomain/backend/config/production.php` are blocked (`403`) or return zero secret bytes (`0` bytes).
- [ ] Direct browser open & hard refresh (`F5`) on `/`, `/protocols`, `/protocols/tcp`, `/simulators/protocols`, `/bitcoin`, `/login` all render with the preloader and zero `404` asset errors.
- [ ] `GET https://yourdomain/nonexistent-test-404` returns `HTTP 404` and displays the custom 404 UI.
- [ ] `GET https://yourdomain/sitemap.xml` returns valid XML (`81` URLs) and `GET https://yourdomain/robots.txt` returns `HTTP 200`.
- [ ] Test user registration, OTP email delivery (if SMTP enabled on host tier), login, CSRF-protected dashboard actions, and logout.
- [ ] Submit `https://yourdomain/sitemap.xml` in Google Search Console after verifying ownership.
