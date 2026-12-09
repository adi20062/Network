-- Migration 005: Part 4 Enterprise IAM, 8 RBAC Roles, Permissions, Remember Tokens, 2FA & Audit Tables
-- Safe, idempotent migration preserving existing users and curriculum data.

-- 1. Extend users table for full IAM lifecycle & 2FA
ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `account_status` ENUM('pending_verification', 'active', 'suspended', 'disabled', 'deleted') NOT NULL DEFAULT 'active' AFTER `status`,
  ADD COLUMN IF NOT EXISTS `pending_email` VARCHAR(191) DEFAULT NULL AFTER `email`,
  ADD COLUMN IF NOT EXISTS `failed_login_attempts` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `account_status`,
  ADD COLUMN IF NOT EXISTS `locked_until` DATETIME DEFAULT NULL AFTER `failed_login_attempts`,
  ADD COLUMN IF NOT EXISTS `password_changed_at` DATETIME DEFAULT NULL AFTER `last_login_ip`,
  ADD COLUMN IF NOT EXISTS `terms_accepted_at` DATETIME DEFAULT NULL AFTER `password_changed_at`,
  ADD COLUMN IF NOT EXISTS `two_factor_enabled` TINYINT(1) NOT NULL DEFAULT 0 AFTER `terms_accepted_at`,
  ADD COLUMN IF NOT EXISTS `two_factor_secret_enc` TEXT DEFAULT NULL AFTER `two_factor_enabled`,
  ADD COLUMN IF NOT EXISTS `deleted_at` DATETIME DEFAULT NULL AFTER `updated_at`;

UPDATE `users`
SET `account_status` = CASE
  WHEN `status` = 'suspended' THEN 'suspended'
  WHEN `status` = 'inactive' THEN 'disabled'
  ELSE 'active'
END
WHERE `account_status` = 'active';

UPDATE `users` SET `terms_accepted_at` = COALESCE(`terms_accepted_at`, `created_at`);

-- 2. Extend roles with hierarchy_level & permissions flag
ALTER TABLE `roles`
  ADD COLUMN IF NOT EXISTS `hierarchy_level` TINYINT UNSIGNED NOT NULL DEFAULT 10 AFTER `description`;

-- 3. Extend user_sessions with device/browser metadata & revocation timestamp
ALTER TABLE `user_sessions`
  ADD COLUMN IF NOT EXISTS `device_label` VARCHAR(120) DEFAULT NULL AFTER `user_agent`,
  ADD COLUMN IF NOT EXISTS `browser_name` VARCHAR(60) DEFAULT NULL AFTER `device_label`,
  ADD COLUMN IF NOT EXISTS `os_name` VARCHAR(60) DEFAULT NULL AFTER `browser_name`,
  ADD COLUMN IF NOT EXISTS `revoked_at` DATETIME DEFAULT NULL AFTER `expires_at`;

-- 4. Persistent Remember-Me Split Tokens (selector + SHA-256 validator hash)
CREATE TABLE IF NOT EXISTS `remember_tokens` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `selector` CHAR(24) NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `user_agent` VARCHAR(300) DEFAULT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `revoked_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_remember_selector` (`selector`),
  KEY `idx_remember_user_active` (`user_id`, `revoked_at`, `expires_at`),
  CONSTRAINT `fk_rt_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Password Reset Tokens (Part 4 canonical table)
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_prt_token_hash` (`token_hash`),
  KEY `idx_prt_user` (`user_id`),
  CONSTRAINT `fk_prt_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Email Verification Tokens (supports registration & email-change verification)
CREATE TABLE IF NOT EXISTS `email_verification_tokens` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `target_email` VARCHAR(191) NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `verified_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_evt_token_hash` (`token_hash`),
  KEY `idx_evt_user` (`user_id`),
  CONSTRAINT `fk_evt_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Login Attempts Telemetry
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `identifier` VARCHAR(191) NOT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `user_agent` VARCHAR(300) DEFAULT NULL,
  `success` TINYINT(1) NOT NULL DEFAULT 0,
  `failure_reason` VARCHAR(120) DEFAULT NULL,
  `attempted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_la_identifier` (`identifier`, `attempted_at`),
  KEY `idx_la_ip` (`ip_address`, `attempted_at`),
  CONSTRAINT `fk_la_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Security Events Log
CREATE TABLE IF NOT EXISTS `security_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `event_type` VARCHAR(80) NOT NULL,
  `severity` ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'info',
  `description` VARCHAR(500) NOT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `user_agent` VARCHAR(300) DEFAULT NULL,
  `correlation_id` CHAR(36) DEFAULT NULL,
  `metadata_json` TEXT DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_se_user_created` (`user_id`, `created_at`),
  KEY `idx_se_type` (`event_type`, `created_at`),
  CONSTRAINT `fk_se_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Enterprise Audit Logs
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `target_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `event_type` VARCHAR(80) NOT NULL,
  `action` VARCHAR(120) NOT NULL,
  `outcome` ENUM('success', 'failure', 'denied') NOT NULL DEFAULT 'success',
  `correlation_id` CHAR(36) DEFAULT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `metadata_json` TEXT DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_aud_actor` (`actor_user_id`, `created_at`),
  KEY `idx_aud_target` (`target_user_id`, `created_at`),
  KEY `idx_aud_event` (`event_type`, `created_at`),
  CONSTRAINT `fk_aud_actor` FOREIGN KEY (`actor_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_aud_target` FOREIGN KEY (`target_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. User Devices Registry
CREATE TABLE IF NOT EXISTS `user_devices` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `device_fingerprint` CHAR(64) NOT NULL,
  `device_name` VARCHAR(120) NOT NULL,
  `browser` VARCHAR(60) DEFAULT NULL,
  `os` VARCHAR(60) DEFAULT NULL,
  `last_ip` VARCHAR(45) DEFAULT NULL,
  `is_trusted` TINYINT(1) NOT NULL DEFAULT 1,
  `first_seen_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_seen_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ud_user_fp` (`user_id`, `device_fingerprint`),
  CONSTRAINT `fk_ud_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Hashed 2FA Backup Recovery Codes
CREATE TABLE IF NOT EXISTS `user_recovery_codes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `code_hash` VARCHAR(255) NOT NULL,
  `used_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_urc_user` (`user_id`, `used_at`),
  CONSTRAINT `fk_urc_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Account Recovery Requests
CREATE TABLE IF NOT EXISTS `account_recovery_requests` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `status` ENUM('pending', 'verified', 'completed', 'expired') NOT NULL DEFAULT 'pending',
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `completed_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_arr_token` (`token_hash`),
  KEY `idx_arr_user` (`user_id`),
  CONSTRAINT `fk_arr_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Seed All 8 Default RBAC Roles
INSERT INTO `roles` (`name`, `display_name`, `description`, `hierarchy_level`, `is_system`) VALUES
  ('guest', 'Guest', 'Unauthenticated or public browsing scope for public curriculum', 1, 1),
  ('student', 'Student', 'Registered learner with dashboard, bookmarks, progress, and exam access', 20, 1),
  ('premium_student', 'Premium Student', 'Enhanced learner with access to premium labs, projects, and advanced exam sets', 30, 1),
  ('content_editor', 'Content Editor', 'Author and maintain educational protocols, languages, APIs, and projects', 40, 1),
  ('moderator', 'Moderator', 'Review flagged user content and handle moderation queues', 50, 1),
  ('support_agent', 'Support Agent', 'View limited user support context and handle support workflows', 60, 1),
  ('admin', 'Admin', 'Manage users, educational content, exams, projects, and standard app settings', 80, 1),
  ('super_admin', 'Super Admin', 'Full platform authority including administrator management, roles, permissions, and security settings', 100, 1)
ON DUPLICATE KEY UPDATE
  `display_name` = VALUES(`display_name`),
  `description` = VALUES(`description`),
  `hierarchy_level` = VALUES(`hierarchy_level`);

-- 14. Seed Comprehensive Granular Permissions
INSERT INTO `permissions` (`name`, `module`, `description`) VALUES
  ('users.view', 'users', 'View user accounts and profiles'),
  ('users.create', 'users', 'Create new user accounts'),
  ('users.update', 'users', 'Update user profile metadata'),
  ('users.delete', 'users', 'Delete or disable user accounts'),
  ('users.suspend', 'users', 'Suspend active user accounts'),
  ('users.restore', 'users', 'Restore suspended or disabled accounts'),
  ('roles.view', 'roles', 'View roles and permission mappings'),
  ('roles.create', 'roles', 'Create custom RBAC roles'),
  ('roles.update', 'roles', 'Edit role details and permissions'),
  ('roles.delete', 'roles', 'Delete non-system RBAC roles'),
  ('roles.assign', 'roles', 'Assign and revoke user roles'),
  ('protocols.view', 'protocols', 'View protocol catalog and details'),
  ('protocols.create', 'protocols', 'Create new protocol entries'),
  ('protocols.update', 'protocols', 'Edit protocol specifications'),
  ('protocols.delete', 'protocols', 'Delete protocol entries'),
  ('protocols.publish', 'protocols', 'Publish or unpublish protocols'),
  ('protocols.manage', 'protocols', 'Legacy combined protocol management'),
  ('exams.view', 'exams', 'View and take certification exams'),
  ('exams.take', 'exams', 'Submit exam attempts'),
  ('exams.create', 'exams', 'Create exam questions and categories'),
  ('exams.update', 'exams', 'Modify exam questions'),
  ('exams.delete', 'exams', 'Delete exam questions'),
  ('exams.manage_results', 'exams', 'Inspect exam analytics and results'),
  ('exams.manage', 'exams', 'Manage exam categories and questions'),
  ('projects.view', 'projects', 'View hands-on projects'),
  ('projects.create', 'projects', 'Create guided projects'),
  ('projects.update', 'projects', 'Update guided projects'),
  ('projects.delete', 'projects', 'Delete guided projects'),
  ('learning.track', 'learning', 'Track personal learning and project progress'),
  ('premium.access', 'premium', 'Access premium projects and advanced exam tracks'),
  ('moderation.manage', 'moderation', 'Moderate user-generated notes and content reports'),
  ('support.view', 'support', 'View limited user support diagnostics'),
  ('analytics.view', 'analytics', 'View platform analytics and summaries'),
  ('settings.view', 'settings', 'View platform configuration settings'),
  ('settings.update', 'settings', 'Update standard application settings'),
  ('settings.security', 'settings', 'Modify security, RBAC, and Super Admin settings'),
  ('audit_logs.view', 'audit', 'View immutable audit logs and security events')
ON DUPLICATE KEY UPDATE
  `module` = VALUES(`module`),
  `description` = VALUES(`description`);

-- 15. Assign Role-Permission Matrix
-- Guest
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'guest' AND p.name IN ('protocols.view', 'projects.view');

-- Student
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'student' AND p.name IN ('protocols.view', 'learning.track', 'exams.view', 'exams.take', 'projects.view');

-- Premium Student
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'premium_student' AND p.name IN ('protocols.view', 'learning.track', 'exams.view', 'exams.take', 'projects.view', 'premium.access');

-- Content Editor
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'content_editor' AND p.name IN (
  'protocols.view', 'protocols.create', 'protocols.update', 'protocols.publish', 'protocols.manage',
  'exams.view', 'exams.create', 'exams.update', 'projects.view', 'projects.create', 'projects.update', 'learning.track'
);

-- Moderator
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'moderator' AND p.name IN ('protocols.view', 'projects.view', 'moderation.manage', 'users.view', 'learning.track');

-- Support Agent
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'support_agent' AND p.name IN ('protocols.view', 'users.view', 'support.view', 'users.restore');

-- Admin (all except settings.security and roles.delete/create super_admin)
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'admin' AND p.name NOT IN ('settings.security', 'roles.create', 'roles.delete');

-- Super Admin (all permissions)
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'super_admin';

-- Upgrade seeded primary administrator (user id 1) to super_admin while preserving existing admin assignment
INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`, `assigned_by`)
SELECT 1, r.id, 1 FROM roles r WHERE r.name = 'super_admin';

-- Add seeded demo accounts for Admin & Premium Student testing if not already present
INSERT IGNORE INTO `users` (`uuid`, `full_name`, `username`, `email`, `password_hash`, `bio`, `status`, `account_status`, `email_verified_at`, `terms_accepted_at`) VALUES
  ('33333333-3333-4333-8333-333333333333', 'Platform Admin', 'platformadmin', 'admin2@netprotocol.dev', '$2y$12$ngGV8C/L4n/Nh9kzyHbqueUGUzgVunj5h2/cPB.KfZixXQ6oO0Z6m', 'Operations Administrator', 'active', 'active', NOW(), NOW()),
  ('44444444-4444-4444-8444-444444444444', 'Maya Lin', 'mayapremium', 'premium@netprotocol.dev', '$2y$12$TcZuq8ikclwm2KCcC6Z2HumML6Ihb913iaIEptUcfY.WScWxniRhm', 'Premium Network Security Fellow', 'active', 'active', NOW(), NOW());

INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`, `assigned_by`)
SELECT u.id, r.id, 1 FROM users u JOIN roles r WHERE u.email = 'admin2@netprotocol.dev' AND r.name = 'admin';

INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`, `assigned_by`)
SELECT u.id, r.id, 1 FROM users u JOIN roles r WHERE u.email = 'premium@netprotocol.dev' AND r.name = 'premium_student';
