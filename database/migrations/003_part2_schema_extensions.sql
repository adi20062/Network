-- Migration 003: Part 2 Schema Extensions
-- Adds rich educational fields and Part 2 persistence tables (saved_topologies, api_playground_history)

-- 1. Enrich protocols & protocol_details
ALTER TABLE `protocols`
  ADD COLUMN IF NOT EXISTS `full_form` VARCHAR(180) DEFAULT NULL AFTER `acronym`,
  ADD COLUMN IF NOT EXISTS `tcp_udp_usage` VARCHAR(100) DEFAULT NULL AFTER `transport_protocol`;

ALTER TABLE `protocol_details`
  ADD COLUMN IF NOT EXISTS `purpose` TEXT DEFAULT NULL AFTER `overview`,
  ADD COLUMN IF NOT EXISTS `header_fields_json` MEDIUMTEXT DEFAULT NULL AFTER `packet_structure`,
  ADD COLUMN IF NOT EXISTS `step_by_step_flow_json` MEDIUMTEXT DEFAULT NULL AFTER `handshake_flow`,
  ADD COLUMN IF NOT EXISTS `real_world_applications` TEXT DEFAULT NULL AFTER `use_cases`,
  ADD COLUMN IF NOT EXISTS `security_risks` TEXT DEFAULT NULL AFTER `limitations`,
  ADD COLUMN IF NOT EXISTS `diagram_steps_json` MEDIUMTEXT DEFAULT NULL AFTER `security_notes`,
  ADD COLUMN IF NOT EXISTS `related_protocols_json` TEXT DEFAULT NULL AFTER `diagram_steps_json`,
  ADD COLUMN IF NOT EXISTS `interview_questions_json` MEDIUMTEXT DEFAULT NULL AFTER `related_protocols_json`;

-- 2. Enrich programming_languages for 30-language deep explorer
ALTER TABLE `programming_languages`
  ADD COLUMN IF NOT EXISTS `icon_code` VARCHAR(30) DEFAULT NULL AFTER `slug`,
  ADD COLUMN IF NOT EXISTS `category` VARCHAR(60) NOT NULL DEFAULT 'General Purpose' AFTER `paradigm`,
  ADD COLUMN IF NOT EXISTS `history` TEXT DEFAULT NULL AFTER `description`,
  ADD COLUMN IF NOT EXISTS `features_json` TEXT DEFAULT NULL AFTER `history`,
  ADD COLUMN IF NOT EXISTS `syntax_examples_json` MEDIUMTEXT DEFAULT NULL AFTER `sample_code`,
  ADD COLUMN IF NOT EXISTS `advantages` TEXT DEFAULT NULL AFTER `syntax_examples_json`,
  ADD COLUMN IF NOT EXISTS `disadvantages` TEXT DEFAULT NULL AFTER `advantages`,
  ADD COLUMN IF NOT EXISTS `use_cases` TEXT DEFAULT NULL AFTER `disadvantages`,
  ADD COLUMN IF NOT EXISTS `popular_frameworks` VARCHAR(400) DEFAULT NULL AFTER `use_cases`,
  ADD COLUMN IF NOT EXISTS `related_apis` VARCHAR(400) DEFAULT NULL AFTER `popular_frameworks`,
  ADD COLUMN IF NOT EXISTS `learning_resources_json` TEXT DEFAULT NULL AFTER `related_apis`;

-- 3. Enrich api_technologies for 10-technology explorer
ALTER TABLE `api_technologies`
  ADD COLUMN IF NOT EXISTS `definition` TEXT DEFAULT NULL AFTER `summary`,
  ADD COLUMN IF NOT EXISTS `architecture` TEXT DEFAULT NULL AFTER `definition`,
  ADD COLUMN IF NOT EXISTS `working_process` TEXT DEFAULT NULL AFTER `architecture`,
  ADD COLUMN IF NOT EXISTS `request_example` MEDIUMTEXT DEFAULT NULL AFTER `working_process`,
  ADD COLUMN IF NOT EXISTS `response_example` MEDIUMTEXT DEFAULT NULL AFTER `request_example`,
  ADD COLUMN IF NOT EXISTS `auth_methods` VARCHAR(300) DEFAULT NULL AFTER `response_example`,
  ADD COLUMN IF NOT EXISTS `advantages` TEXT DEFAULT NULL AFTER `auth_methods`,
  ADD COLUMN IF NOT EXISTS `disadvantages` TEXT DEFAULT NULL AFTER `advantages`,
  ADD COLUMN IF NOT EXISTS `security_considerations` TEXT DEFAULT NULL AFTER `disadvantages`;

-- 4. Enrich exam_questions with topic mapping
ALTER TABLE `exam_questions`
  ADD COLUMN IF NOT EXISTS `topic` VARCHAR(100) DEFAULT NULL AFTER `protocol_id`;

-- 5. Saved Network Topologies (Network Topology Simulator persistence)
CREATE TABLE IF NOT EXISTS `saved_topologies` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(140) NOT NULL,
  `description` VARCHAR(400) DEFAULT NULL,
  `topology_json` MEDIUMTEXT NOT NULL,
  `device_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `link_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_st_user` (`user_id`, `updated_at`),
  CONSTRAINT `fk_st_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. API Playground Request History
CREATE TABLE IF NOT EXISTS `api_playground_history` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `method` VARCHAR(10) NOT NULL,
  `url` VARCHAR(500) NOT NULL,
  `request_headers_json` TEXT DEFAULT NULL,
  `request_query_json` TEXT DEFAULT NULL,
  `request_body` MEDIUMTEXT DEFAULT NULL,
  `status_code` SMALLINT UNSIGNED DEFAULT NULL,
  `response_time_ms` INT UNSIGNED DEFAULT NULL,
  `response_headers_json` TEXT DEFAULT NULL,
  `response_preview` MEDIUMTEXT DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_aph_user_created` (`user_id`, `created_at`),
  CONSTRAINT `fk_aph_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
