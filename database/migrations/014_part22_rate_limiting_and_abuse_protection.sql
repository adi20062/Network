-- Part 22: Production-Grade Rate Limiting & Abuse Protection Schema
-- Adds optimized sliding-window buckets (`rate_limit_buckets`) and throttled violation logs (`rate_limit_events`).

CREATE TABLE IF NOT EXISTS `rate_limit_buckets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `bucket_key` VARCHAR(191) NOT NULL,
  `scope` VARCHAR(32) NOT NULL DEFAULT 'ip',
  `endpoint` VARCHAR(80) NOT NULL,
  `hits` INT UNSIGNED NOT NULL DEFAULT 0,
  `prev_hits` INT UNSIGNED NOT NULL DEFAULT 0,
  `window_seconds` INT UNSIGNED NOT NULL DEFAULT 60,
  `window_start` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `blocked_until` DATETIME DEFAULT NULL,
  `strike_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `expires_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_rlb_key` (`bucket_key`),
  KEY `idx_rlb_expires` (`expires_at`),
  KEY `idx_rlb_blocked` (`blocked_until`),
  KEY `idx_rlb_endpoint` (`endpoint`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `rate_limit_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `endpoint` VARCHAR(80) NOT NULL,
  `scope` VARCHAR(32) NOT NULL DEFAULT 'ip',
  `bucket_key` VARCHAR(191) NOT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `subject_hash` CHAR(64) DEFAULT NULL,
  `reason` VARCHAR(80) NOT NULL DEFAULT 'window_exceeded',
  `retry_after` INT UNSIGNED NOT NULL DEFAULT 0,
  `user_agent` VARCHAR(255) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_rle_created` (`created_at`),
  KEY `idx_rle_endpoint` (`endpoint`, `created_at`),
  KEY `idx_rle_ip` (`ip_address`, `created_at`),
  KEY `idx_rle_user` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
