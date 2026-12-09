-- Migration 008: Part 9 Google OAuth 2.0 (`google_sub`), Nullable Password Hash & 6-Digit Email OTP Verification
-- Safe, idempotent migration preserving all existing user accounts and RBAC mappings.

ALTER TABLE `users`
  MODIFY COLUMN `password_hash` VARCHAR(255) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `google_sub` VARCHAR(64) DEFAULT NULL AFTER `password_hash`,
  ADD COLUMN IF NOT EXISTS `auth_provider` ENUM('local', 'google', 'hybrid') NOT NULL DEFAULT 'local' AFTER `google_sub`;

CREATE UNIQUE INDEX IF NOT EXISTS `uk_users_google_sub`
  ON `users` (`google_sub`);

CREATE TABLE IF NOT EXISTS `email_otps` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `target_email` VARCHAR(191) NOT NULL,
  `otp_hash` CHAR(64) NOT NULL,
  `purpose` ENUM('registration', 'email_change', 'login') NOT NULL DEFAULT 'registration',
  `expires_at` DATETIME NOT NULL,
  `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `resend_count` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `last_sent_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `verified_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_email_otps_user_purpose` (`user_id`, `purpose`, `verified_at`, `expires_at`),
  KEY `idx_email_otps_email` (`target_email`),
  CONSTRAINT `fk_eo_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
