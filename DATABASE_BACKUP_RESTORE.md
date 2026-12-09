# DATABASE BACKUP & RESTORE GUIDE — NETPROTOCOL EXPLORER PRO

**Database Engine:** MySQL 8.0+ / MariaDB 10.4+ (`utf8mb4_unicode_ci`, `69` tables)

---

## 1. Repository Database Assets

| Artifact | Purpose | Compatibility |
| --- | --- | --- |
| [`database/production_schema.sql`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/database/production_schema.sql) | Full DDL for all `69` tables (`69,184` bytes), indexes, foreign keys, and constraints (`SET FOREIGN_KEY_CHECKS = 0/1`). | Clean for **InfinityFree phpMyAdmin** (zero `CREATE DATABASE`, `USE`, `DEFINER`, `GRANT`, `TRIGGER`, or `TEMPORARY TABLE`). |
| [`database/backups/production_seed_curriculum.sql`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/database/backups/production_seed_curriculum.sql) | Sanitized curriculum & RBAC seed (`1,294` rows, `144,914` bytes). Excludes personal user accounts, session tokens, OTPs, and encrypted API keys. | Clean for **InfinityFree phpMyAdmin** (`INSERT IGNORE INTO ...`). |
| [`database/migrations/`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/database/migrations) | Sequential incremental SQL migrations `001` through `014`. | Verified via `php backend/scripts/migrate.php` locally. |
| [`database/backups/.htaccess`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/database/backups/.htaccess) | Blocks all HTTP downloads (`Require all denied`). | Apache 2.2 / 2.4 compatible. |

---

## 2. Exporting a Full Production Backup

### Option A — Via InfinityFree VistaPanel / phpMyAdmin (Recommended for Shared Hosting)
1. Open **VistaPanel → phpMyAdmin** and select your database (`if0_XXXXXXX_netprotocol`).
2. Click the **Export** tab → **Custom** → verify all `69` tables are selected.
3. Choose **SQL**, enable `Add DROP TABLE / VIEW / PROCEDURE / FUNCTION / EVENT statement`, disable `CREATE DATABASE`, and click **Go**.
4. Store the `.sql` archive **offline / encrypted outside `htdocs/`** (never leave full user/password backups inside any web-accessible directory).

### Option B — Local Export Script
Run locally when refreshing clean curriculum backups:
```bash
php backend/scripts/export_production_sql.php
```

---

## 3. Restoring Database Backups

### Fresh Restore in phpMyAdmin (InfinityFree)
1. Empty/drop existing conflicting tables (or import into a newly created VistaPanel DB).
2. Import `database/production_schema.sql` first (`69` tables created).
3. Import `database/backups/production_seed_curriculum.sql` (or your full encrypted backup).

### Rollback Procedure
1. Put the site in maintenance or temporarily pause traffic if upgrading schema.
2. Drop newly added incompatible tables/columns or restore your pre-upgrade `.sql` export via phpMyAdmin.
3. Re-upload the previous known-good `deployment/` release folder to `htdocs/` and verify `/api/health` returns `200 OK`.
