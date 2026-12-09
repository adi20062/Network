-- Migration 006: Part 6 NETPRO AI Chatbot, RAG Full-Text Knowledge Base, Memory, Usage & Admin Governance
-- Safe, idempotent migration preserving all Parts 1-5 tables and user records.

-- 1. Persistent AI Conversations (per authenticated owner, or ephemeral guest token hash)
CREATE TABLE IF NOT EXISTS `ai_conversations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `guest_token_hash` CHAR(64) DEFAULT NULL,
  `title` VARCHAR(200) NOT NULL DEFAULT 'New NETPRO AI Chat',
  `mode` VARCHAR(50) NOT NULL DEFAULT 'standard',
  `context_page` VARCHAR(120) DEFAULT NULL,
  `context_entity` VARCHAR(120) DEFAULT NULL,
  `summary` TEXT DEFAULT NULL,
  `is_archived` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ai_conv_uuid` (`uuid`),
  KEY `idx_ai_conv_user_updated` (`user_id`, `is_archived`, `updated_at`),
  KEY `idx_ai_conv_guest` (`guest_token_hash`),
  FULLTEXT KEY `ft_ai_conv_title` (`title`),
  CONSTRAINT `fk_ai_conv_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. AI Chat Messages with Source Attribution & Token Telemetry
CREATE TABLE IF NOT EXISTS `ai_messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `conversation_id` BIGINT UNSIGNED NOT NULL,
  `sender_type` ENUM('user', 'assistant', 'system') NOT NULL,
  `message_content` LONGTEXT NOT NULL,
  `mode` VARCHAR(50) DEFAULT 'standard',
  `sources_json` LONGTEXT DEFAULT NULL,
  `context_snapshot_json` LONGTEXT DEFAULT NULL,
  `input_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
  `output_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
  `token_usage` INT UNSIGNED NOT NULL DEFAULT 0,
  `provider` VARCHAR(50) DEFAULT NULL,
  `model` VARCHAR(120) DEFAULT NULL,
  `status` ENUM('completed', 'error', 'stopped') NOT NULL DEFAULT 'completed',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ai_msg_conv_time` (`conversation_id`, `created_at`),
  FULLTEXT KEY `ft_ai_msg_content` (`message_content`),
  CONSTRAINT `fk_ai_msg_conv` FOREIGN KEY (`conversation_id`) REFERENCES `ai_conversations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Message Quality Feedback (Helpful / Needs Improvement / Report)
CREATE TABLE IF NOT EXISTS `ai_feedback` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `message_id` BIGINT UNSIGNED NOT NULL,
  `feedback_type` ENUM('helpful', 'not_helpful', 'report') NOT NULL,
  `feedback_text` VARCHAR(500) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ai_fb_user_msg` (`user_id`, `message_id`),
  KEY `idx_ai_fb_msg` (`message_id`),
  CONSTRAINT `fk_ai_fb_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ai_fb_msg` FOREIGN KEY (`message_id`) REFERENCES `ai_messages` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. AI Request & Usage Governance Telemetry
CREATE TABLE IF NOT EXISTS `ai_usage_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `provider` VARCHAR(50) NOT NULL,
  `model` VARCHAR(120) NOT NULL,
  `input_usage` INT UNSIGNED NOT NULL DEFAULT 0,
  `output_usage` INT UNSIGNED NOT NULL DEFAULT 0,
  `estimated_cost_usd` DECIMAL(10, 6) DEFAULT NULL,
  `request_status` ENUM('success', 'failed', 'rate_limited', 'quota_exceeded', 'unconfigured') NOT NULL,
  `error_code` VARCHAR(60) DEFAULT NULL,
  `error_message` VARCHAR(255) DEFAULT NULL,
  `latency_ms` INT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ai_usage_user_time` (`user_id`, `created_at`),
  KEY `idx_ai_usage_status_time` (`request_status`, `created_at`),
  KEY `idx_ai_usage_ip_time` (`ip_address`, `created_at`),
  CONSTRAINT `fk_ai_usage_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Server-Side AI Provider & Policy Configuration Table
CREATE TABLE IF NOT EXISTS `ai_settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` TEXT DEFAULT NULL,
  `is_secret` TINYINT(1) NOT NULL DEFAULT 0,
  `description` VARCHAR(255) DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ai_settings_key` (`setting_key`),
  CONSTRAINT `fk_ai_set_user` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. RAG Curated Documentation & Cheat Sheets with Full-Text Index
CREATE TABLE IF NOT EXISTS `ai_knowledge_documents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(140) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `tags` VARCHAR(255) DEFAULT NULL,
  `content` LONGTEXT NOT NULL,
  `source_reference` VARCHAR(255) DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ai_kb_slug` (`slug`),
  KEY `idx_ai_kb_active_cat` (`is_active`, `category`),
  FULLTEXT KEY `ft_ai_kb` (`title`, `category`, `tags`, `content`),
  CONSTRAINT `fk_ai_kb_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Optional Validated File/Code Attachments for AI Context
CREATE TABLE IF NOT EXISTS `ai_attachments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` CHAR(36) NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `conversation_id` BIGINT UNSIGNED DEFAULT NULL,
  `original_filename` VARCHAR(255) NOT NULL,
  `stored_filename` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(120) NOT NULL,
  `file_size` INT UNSIGNED NOT NULL,
  `extracted_text` LONGTEXT DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ai_att_uuid` (`uuid`),
  KEY `idx_ai_att_user` (`user_id`, `created_at`),
  CONSTRAINT `fk_ai_att_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ai_att_conv` FOREIGN KEY (`conversation_id`) REFERENCES `ai_conversations` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Full-Text Indexes across Core Curriculum Tables for Real MySQL Keyword RAG
CREATE FULLTEXT INDEX IF NOT EXISTS `ft_protocols_rag`
  ON `protocols` (`name`, `acronym`, `summary`);

CREATE FULLTEXT INDEX IF NOT EXISTS `ft_protocol_details_rag`
  ON `protocol_details` (`overview`, `how_it_works`, `security_notes`);

CREATE FULLTEXT INDEX IF NOT EXISTS `ft_languages_rag`
  ON `programming_languages` (`name`, `networking_strength`, `description`);

CREATE FULLTEXT INDEX IF NOT EXISTS `ft_api_tech_rag`
  ON `api_technologies` (`name`, `architecture_style`, `summary`);

CREATE FULLTEXT INDEX IF NOT EXISTS `ft_projects_rag`
  ON `projects` (`title`, `protocols_covered`, `summary`);

-- 9. Seed Default AI Governance & Usage Settings
INSERT INTO `ai_settings` (`setting_key`, `setting_value`, `is_secret`, `description`) VALUES
  ('ai_enabled', '1', 0, 'Master toggle for NETPRO AI chatbot endpoints and UI'),
  ('ai_provider', '', 0, 'Override provider (gemini | openai_compatible | ollama) or blank to use server env'),
  ('ai_model', '', 0, 'Override model name or blank to use server env AI_MODEL'),
  ('ai_api_base_url', '', 0, 'Override base URL or blank to use server env AI_API_BASE_URL'),
  ('ai_api_key_enc', '', 1, 'AES-256-GCM encrypted admin-configured API key (never returned in plaintext)'),
  ('ai_streaming_enabled', '1', 0, 'Allow SSE streaming when supported by provider'),
  ('ai_guest_enabled', '1', 0, 'Allow limited unauthenticated educational guest queries'),
  ('ai_guest_daily_limit', '8', 0, 'Maximum daily AI requests per guest IP/session'),
  ('ai_student_daily_limit', '40', 0, 'Maximum daily AI requests for student accounts'),
  ('ai_premium_daily_limit', '200', 0, 'Maximum daily AI requests for premium_student / staff accounts'),
  ('ai_admin_daily_limit', '500', 0, 'Maximum daily AI requests for admin and super_admin accounts'),
  ('ai_max_input_chars', '4000', 0, 'Maximum character length per user prompt'),
  ('ai_max_context_messages', '10', 0, 'Maximum prior turns included as conversation memory'),
  ('ai_retention_days', '90', 0, 'Configured retention period for archived chat histories and usage logs'),
  ('ai_timeout_seconds', '30', 0, 'Upstream AI provider HTTP request timeout in seconds'),
  ('ai_price_per_1k_input_usd', '', 0, 'Optional configured input token pricing per 1K tokens in USD'),
  ('ai_price_per_1k_output_usd', '', 0, 'Optional configured output token pricing per 1K tokens in USD')
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`);

-- 10. Seed Platform Educational Knowledge Base Documents for RAG
INSERT INTO `ai_knowledge_documents` (`slug`, `title`, `category`, `tags`, `content`, `source_reference`, `is_active`) VALUES
  (
    'npe-topology-simulator-guide',
    'NETPROTOCOL EXPLORER — Network Topology Simulator Guide',
    'Platform Simulator',
    'topology,simulator,router,switch,firewall,subnet,gateway,packet,arp,ping',
    'The interactive Network Topology Simulator lets learners place Routers, L2 Switches, Workstations, Application Servers, Firewalls, and Wireless Access Points on a canvas, configure IPv4 addresses, subnet masks (CIDR / prefix lengths), default gateways, and service ports, wire links between interfaces, and run deterministic educational packet-forwarding simulations with step-by-step transmission logs and connection diagnostics.',
    'NETPROTOCOL EXPLORER — Topology Simulator (/simulators/topology)',
    1
  ),
  (
    'npe-protocol-simulators-guide',
    'NETPROTOCOL EXPLORER — Interactive Protocol Simulators',
    'Platform Simulator',
    'tcp,handshake,tls,https,dhcp,dora,dns,smtp,websocket,icmp,bgp,ipsec,wireguard,quic',
    'Protocol Simulators provide deterministic state-machine walkthroughs for TCP 3-way handshake (SYN, SYN-ACK, ACK), TCP teardown (FIN-ACK), UDP datagrams, DNS recursive/authoritative resolution, HTTP request-response, HTTPS/TLS 1.3 key exchange, DHCP DORA (Discover, Offer, Request, Acknowledge), SMTP mail transaction, WebSocket upgrade, ICMP echo, BGP path-vector exchange, IPsec IKEv2 SA setup, WireGuard Noise_IKpsk2 handshake, and QUIC 0-RTT/1-RTT.',
    'NETPROTOCOL EXPLORER — Protocol Simulators (/simulators/protocols)',
    1
  ),
  (
    'npe-packet-inspector-guide',
    'NETPROTOCOL EXPLORER — Packet Inspector & Header Analyzer',
    'Platform Tool',
    'packet,ethernet,ipv4,ipv6,tcp,udp,dns,http,hex,headers,flags',
    'The Packet Inspector parses structured Ethernet II frames, IPv4/IPv6 headers, TCP flags (SYN, ACK, FIN, RST, PSH, URG), UDP datagrams, DNS queries/answers, and HTTP payloads, displaying exact bit offsets, byte fields, checksums, and educational interpretations.',
    'NETPROTOCOL EXPLORER — Packet Inspector (/packet-inspector)',
    1
  ),
  (
    'npe-security-lab-guide',
    'NETPROTOCOL EXPLORER — Cybersecurity Defense Lab',
    'Cybersecurity',
    'sqli,xss,csrf,cors,ssrf,jwt,hashing,tls,rbac,owasp,defense',
    'The Security Lab interactively demonstrates SQL Injection vs PDO prepared statements, Reflected/Stored XSS vs HTML output encoding and CSP headers, CSRF vs Synchronizer Tokens and SameSite cookies, password hashing (Argon2id/bcrypt), SSRF allowlisting/private-IP blocking, and RBAC least-privilege patterns.',
    'NETPROTOCOL EXPLORER — Security Lab (/security-lab)',
    1
  ),
  (
    'npe-web-dev-api-playground',
    'NETPROTOCOL EXPLORER — Web Dev Lab & SSRF-Guarded API Playground',
    'Web & APIs',
    'react,php,pdo,mysql,rest,graphql,grpc,playground,ssrf,fetch,csrf',
    'NETPROTOCOL EXPLORER uses React 19 JSX (Fetch API with credentials: include and X-CSRF-Token) communicating with a PHP 8.1+ REST API backed by PDO prepared statements and MariaDB/MySQL. The API Playground supports Mock Demo mode and SSRF-protected Live HTTP testing (blocking loopback, link-local metadata 169.254.169.254, and private RFC1918 ranges).',
    'NETPROTOCOL EXPLORER — Web Dev Lab & API Playground (/web-dev-lab, /api-playground)',
    1
  ),
  (
    'npe-subnetting-cidr-cheatsheet',
    'IPv4 Subnetting & CIDR Calculation Quick Reference',
    'Networking Concepts',
    'subnetting,cidr,netmask,vlsm,broadcast,network id,hosts,ipv4',
    'For an IPv4 CIDR prefix /n: subnet mask has n leading 1 bits. Host bits = 32 - n. Usable host count (for /0../30) = 2^(32 - n) - 2 (subtracting Network ID and Broadcast address). Block size in the interesting octet = 256 - mask_octet. Common prefixes: /24 = 255.255.255.0 (254 hosts), /25 = .128 (126 hosts), /26 = .192 (62 hosts), /27 = .224 (30 hosts), /28 = .240 (14 hosts), /29 = .248 (6 hosts), /30 = .252 (2 point-to-point hosts).',
    'NETPROTOCOL EXPLORER — Subnet & VLSM Tools (/tools)',
    1
  ),
  (
    'npe-iam-auth-architecture',
    'NETPROTOCOL EXPLORER — Enterprise Auth, 2FA & RBAC Architecture',
    'Authentication & RBAC',
    'auth,session,2fa,totp,rbac,remember,csrf,argon2id,permissions',
    'Authentication enforces Argon2id/bcrypt password hashing, PHP HttpOnly/SameSite=Lax session regeneration, database session tracking with idle and absolute timeouts, SHA-256 selector+validator Remember-Me cookie rotation, RFC 6238 TOTP 2FA with encrypted secrets and single-use backup recovery codes, brute-force temporary lockouts, and 8 RBAC hierarchy roles (guest through super_admin) guarded by granular permission middleware in PHP.',
    'NETPROTOCOL EXPLORER — Security & Identity Settings (/security-settings, /admin)',
    1
  )
ON DUPLICATE KEY UPDATE
  `title` = VALUES(`title`),
  `category` = VALUES(`category`),
  `tags` = VALUES(`tags`),
  `content` = VALUES(`content`),
  `source_reference` = VALUES(`source_reference`);

-- 11. Seed AI Permissions & Assign to Roles
INSERT INTO `permissions` (`name`, `module`, `description`) VALUES
  ('ai.chat', 'ai', 'Use NETPRO AI educational chat, RAG, and personal conversation history'),
  ('ai.usage.view', 'ai', 'View global NETPRO AI usage logs and analytics'),
  ('ai.manage', 'ai', 'Configure AI providers, models, rate quotas, retention, and knowledge docs')
ON DUPLICATE KEY UPDATE
  `module` = VALUES(`module`),
  `description` = VALUES(`description`);

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id
FROM `roles` r
JOIN `permissions` p ON p.name = 'ai.chat'
WHERE r.name IN ('student', 'premium_student', 'content_editor', 'moderator', 'support_agent', 'admin', 'super_admin');

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id
FROM `roles` r
JOIN `permissions` p ON p.name IN ('ai.usage.view', 'ai.manage')
WHERE r.name IN ('admin', 'super_admin');
