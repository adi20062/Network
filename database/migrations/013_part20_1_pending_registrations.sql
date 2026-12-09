-- Part 20.1: Strict Pending Registration Database Architecture
-- Keeps unverified signups completely separate from the main `users` table until OTP verification succeeds.

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `normalized_email` VARCHAR(191)
  AS (LOWER(TRIM(`email`))) STORED AFTER `email`;

CREATE UNIQUE INDEX IF NOT EXISTS `uk_users_normalized_email`
  ON `users` (`normalized_email`);

CREATE TABLE IF NOT EXISTS `pending_registrations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(60) NOT NULL,
  `normalized_email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `otp_hash` CHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `max_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `resend_count` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `resend_window_start` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_sent_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `terms_accepted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_pending_reg_email` (`normalized_email`),
  KEY `idx_pending_reg_username` (`username`),
  KEY `idx_pending_reg_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
