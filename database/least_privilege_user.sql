-- ============================================================================
-- NETPROTOCOL EXPLORER PRO — Least-Privilege Production MySQL/MariaDB Account
-- Replace 'CHANGE_ME_STRONG_PASSWORD' before running in production.
-- ============================================================================

CREATE USER IF NOT EXISTS 'netprotocol_app'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';

CREATE USER IF NOT EXISTS 'netprotocol_app'@'127.0.0.1'
  IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON `netprotocol_explorer_pro`.*
  TO 'netprotocol_app'@'localhost';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON `netprotocol_explorer_pro`.*
  TO 'netprotocol_app'@'127.0.0.1';

FLUSH PRIVILEGES;

-- After creating this user, update backend/.env:
-- DB_USER=netprotocol_app
-- DB_PASS=CHANGE_ME_STRONG_PASSWORD
