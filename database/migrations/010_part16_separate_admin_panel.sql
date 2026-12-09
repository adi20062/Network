-- Part 16: Separate Production-Level Admin Panel & Isolated Admin Identity System
-- Non-destructive migration. Preserves all existing public user and learning data.

CREATE TABLE IF NOT EXISTS admin_roles (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(64) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    hierarchy_level INT UNSIGNED NOT NULL DEFAULT 10,
    description VARCHAR(255) NULL,
    is_system TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_ar_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_permissions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    module VARCHAR(64) NOT NULL,
    description VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_ap_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_role_permissions (
    role_id BIGINT UNSIGNED NOT NULL,
    permission_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_arp_role FOREIGN KEY (role_id) REFERENCES admin_roles(id) ON DELETE CASCADE,
    CONSTRAINT fk_arp_perm FOREIGN KEY (permission_id) REFERENCES admin_permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_accounts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    uuid CHAR(36) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    username VARCHAR(60) NOT NULL,
    email VARCHAR(191) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role_id BIGINT UNSIGNED NOT NULL,
    status ENUM('active', 'suspended', 'disabled') NOT NULL DEFAULT 'active',
    failed_login_attempts INT UNSIGNED NOT NULL DEFAULT 0,
    locked_until DATETIME NULL,
    last_login_at DATETIME NULL,
    last_login_ip VARCHAR(45) NULL,
    password_changed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_aa_uuid (uuid),
    UNIQUE KEY uk_aa_username (username),
    UNIQUE KEY uk_aa_email (email),
    INDEX idx_aa_status (status),
    CONSTRAINT fk_aa_role FOREIGN KEY (role_id) REFERENCES admin_roles(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    admin_id BIGINT UNSIGNED NOT NULL,
    session_id_hash CHAR(64) NOT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    expires_at DATETIME NOT NULL,
    revoked_at DATETIME NULL,
    last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_as_sid_hash (session_id_hash),
    INDEX idx_as_admin_active (admin_id, revoked_at, expires_at),
    CONSTRAINT fk_as_admin FOREIGN KEY (admin_id) REFERENCES admin_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_login_attempts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    admin_id BIGINT UNSIGNED NULL,
    identifier VARCHAR(191) NOT NULL,
    success TINYINT(1) NOT NULL DEFAULT 0,
    reason VARCHAR(80) NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ala_identifier (identifier),
    INDEX idx_ala_created (created_at),
    CONSTRAINT fk_ala_admin FOREIGN KEY (admin_id) REFERENCES admin_accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_password_resets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    admin_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_apr_token (token_hash),
    CONSTRAINT fk_apr_admin FOREIGN KEY (admin_id) REFERENCES admin_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    admin_id BIGINT UNSIGNED NULL,
    action VARCHAR(100) NOT NULL,
    module VARCHAR(64) NOT NULL,
    target_type VARCHAR(64) NULL,
    target_id VARCHAR(64) NULL,
    details VARCHAR(500) NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_aal_admin (admin_id),
    INDEX idx_aal_module (module),
    INDEX idx_aal_created (created_at),
    CONSTRAINT fk_aal_admin FOREIGN KEY (admin_id) REFERENCES admin_accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_security_settings (
    setting_key VARCHAR(80) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_by_admin_id BIGINT UNSIGNED NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_ass_admin FOREIGN KEY (updated_by_admin_id) REFERENCES admin_accounts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed isolated Admin Roles
INSERT IGNORE INTO admin_roles (name, display_name, hierarchy_level, description, is_system) VALUES
('SUPER_ADMIN', 'Super Administrator', 100, 'Full control over admin accounts, RBAC, security settings, and all modules.', 1),
('ADMIN', 'Administrator', 80, 'Manage users, protocols, labs, and courses within assigned permissions.', 1),
('CONTENT_MANAGER', 'Content Manager', 50, 'Manage protocols, labs, courses, and educational documentation.', 1),
('SUPPORT_ADMIN', 'Support Administrator', 40, 'View user profiles and manage user support/suspension workflows.', 1),
('ANALYST', 'Security & Learning Analyst', 30, 'Read-only access to analytics, system health, and audit logs.', 1);

-- Seed Admin Permissions
INSERT IGNORE INTO admin_permissions (name, module, description) VALUES
('users.view', 'users', 'View registered user accounts and progress'),
('users.edit', 'users', 'Update user profile and account metadata'),
('users.suspend', 'users', 'Suspend and reactivate user accounts'),
('users.delete', 'users', 'Delete or soft-remove user accounts'),
('protocols.manage', 'protocols', 'Manage protocol catalog and simulator visibility'),
('labs.manage', 'labs', 'Manage cybersecurity virtual labs and quizzes'),
('courses.manage', 'courses', 'Manage courses, languages, technologies, and docs'),
('analytics.view', 'analytics', 'View dashboard analytics and system health'),
('admins.manage', 'admins', 'Create, update, and manage admin accounts & roles'),
('settings.manage', 'settings', 'Modify admin security settings'),
('audit_logs.view', 'audit_logs', 'View immutable administrative audit logs');

-- Assign all permissions to SUPER_ADMIN
INSERT IGNORE INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM admin_roles r CROSS JOIN admin_permissions p WHERE r.name = 'SUPER_ADMIN';

-- Assign least-privilege defaults to ADMIN
INSERT IGNORE INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM admin_roles r JOIN admin_permissions p
  ON p.name IN ('users.view', 'users.edit', 'users.suspend', 'protocols.manage', 'labs.manage', 'courses.manage', 'analytics.view', 'audit_logs.view')
WHERE r.name = 'ADMIN';

-- Assign defaults to CONTENT_MANAGER
INSERT IGNORE INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM admin_roles r JOIN admin_permissions p
  ON p.name IN ('protocols.manage', 'labs.manage', 'courses.manage', 'analytics.view')
WHERE r.name = 'CONTENT_MANAGER';

-- Assign defaults to SUPPORT_ADMIN
INSERT IGNORE INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM admin_roles r JOIN admin_permissions p
  ON p.name IN ('users.view', 'users.suspend', 'analytics.view')
WHERE r.name = 'SUPPORT_ADMIN';

-- Assign defaults to ANALYST
INSERT IGNORE INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM admin_roles r JOIN admin_permissions p
  ON p.name IN ('analytics.view', 'audit_logs.view', 'users.view')
WHERE r.name = 'ANALYST';

-- Default Admin Security Settings
INSERT IGNORE INTO admin_security_settings (setting_key, setting_value) VALUES
('admin_session_idle_minutes', '30'),
('admin_session_lifetime_hours', '12'),
('admin_max_failed_attempts', '5'),
('admin_lockout_minutes', '15'),
('admin_password_min_length', '12');
