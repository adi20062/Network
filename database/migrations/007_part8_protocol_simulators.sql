-- Migration 007: Part 8 Protocol Simulators Progress, Bookmarks, Challenge Attempts & Activity
-- Safe, idempotent migration preserving all Parts 1-7 tables.

CREATE TABLE IF NOT EXISTS `protocol_simulator_progress` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `simulator_id` VARCHAR(80) NOT NULL,
  `status` ENUM('not_started', 'in_progress', 'completed') NOT NULL DEFAULT 'in_progress',
  `last_completed_step` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `total_steps` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `best_challenge_score` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `attempt_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `last_scenario` VARCHAR(80) DEFAULT 'success',
  `completed_at` DATETIME DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_psp_user_sim` (`user_id`, `simulator_id`),
  KEY `idx_psp_user_status` (`user_id`, `status`),
  CONSTRAINT `fk_psp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `protocol_simulator_bookmarks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `simulator_id` VARCHAR(80) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_psb_user_sim` (`user_id`, `simulator_id`),
  CONSTRAINT `fk_psb_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `protocol_simulator_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `simulator_id` VARCHAR(80) NOT NULL,
  `selected_option` VARCHAR(120) NOT NULL,
  `is_correct` TINYINT(1) NOT NULL DEFAULT 0,
  `score_percent` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_psa_user_sim` (`user_id`, `simulator_id`, `created_at`),
  CONSTRAINT `fk_psa_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
