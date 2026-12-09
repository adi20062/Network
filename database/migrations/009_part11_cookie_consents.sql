-- Part 11: Privacy & Cookie Consent Management System
-- Non-destructive migration for authenticated and guest cookie consent persistence.

CREATE TABLE IF NOT EXISTS cookie_consents (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    consent_token_hash CHAR(64) NULL,
    essential_enabled TINYINT(1) NOT NULL DEFAULT 1,
    analytics_enabled TINYINT(1) NOT NULL DEFAULT 0,
    functional_enabled TINYINT(1) NOT NULL DEFAULT 0,
    marketing_enabled TINYINT(1) NOT NULL DEFAULT 0,
    policy_version VARCHAR(32) NOT NULL DEFAULT '2026-12-01',
    consent_action ENUM('accept_all', 'reject_optional', 'custom', 'revoked') NOT NULL DEFAULT 'reject_optional',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_cc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_cc_user_id (user_id),
    UNIQUE KEY uk_cc_token_hash (consent_token_hash),
    INDEX idx_cc_policy_version (policy_version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
