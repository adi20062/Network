# Database Documentation — Netprotocol Explorer Pro

- **Engine**: InnoDB (MySQL 8.0+ / MariaDB 10.4+)
- **Charset / Collation**: `utf8mb4` / `utf8mb4_unicode_ci`
- **Database Name**: `netprotocol_explorer_pro`
- **Schema Files**:
  - `database/database.sql` (Complete standalone DDL)
  - `database/seed.sql` (Complete standalone idempotent seed data)
  - `database/migrations/001_initial_schema.sql`
  - `database/migrations/002_seed_core_data.sql`
  - `backend/scripts/migrate.php` (Idempotent migration runner)

---

## Entity Relationship Overview

```
users ──┬──< user_roles >── roles ──< role_permissions >── permissions
        ├──< user_sessions
        ├──< password_resets
        ├──< email_verifications
        ├─── user_settings (1:1)
        ├──< notifications
        ├──< activity_logs
        ├──< protocol_bookmarks >── protocols
        ├──< learning_progress >── protocols
        ├──< project_progress >── projects
        └──< exam_attempts ──< exam_answers >── exam_questions ──< exam_options
                                                      │
categories ──< protocols ──┬── protocol_details (1:1) │
                           ├──< protocol_examples     │
                           └──────────────────────────┘
```

## Table Reference (30 Tables)

| Group | Table | Purpose |
| --- | --- | --- |
| **Migrations** | `schema_migrations` | Tracks applied SQL migration filenames & batch numbers |
| **Auth & RBAC** | `users` | Registered accounts (`uuid`, `username`, `email`, `password_hash`, `status`) |
| | `roles` | System roles (`admin`, `instructor`, `student`) |
| | `permissions` | Fine-grained capability keys (`protocols.manage`, `users.manage`, etc.) |
| | `role_permissions` | Many-to-many role ↔ permission grants |
| | `user_roles` | Many-to-many user ↔ role assignments |
| | `user_sessions` | Active PHP session tracking, IP, UA, expiration & revocation |
| | `password_resets` | SHA-256 hashed single-use password reset tokens |
| | `email_verifications` | SHA-256 hashed email verification tokens |
| | `rate_limits` | IP-bucketed rate limit counters for auth endpoints |
| **Protocols** | `categories` | Functional protocol groupings |
| | `protocols` | Core protocol metadata (OSI layer, TCP/IP layer, port, RFC, difficulty) |
| | `protocol_details` | 1:1 deep-dive text (overview, packet structure, handshake, security notes) |
| | `protocol_examples` | Multi-language code examples linked to protocols |
| | `protocol_bookmarks` | User bookmarks with optional personal notes |
| **Learning & Telemetry** | `learning_progress` | Per-user protocol completion percentage & study minutes |
| | `user_settings` | Theme, preferred code language, daily study goal, notification toggles |
| | `notifications` | In-app user notifications with read timestamps |
| | `activity_logs` | Audit trail for auth, CRUD, exam, and admin actions |
| **Catalogs** | `programming_languages` | Networking languages, libraries, and code samples |
| | `api_technologies` | REST, gRPC, GraphQL, SSE comparisons & payloads |
| | `network_tools` | Wireshark, tcpdump, curl, Nmap, dig, iperf3 references |
| **Projects** | `projects` | Hands-on networking projects with JSON milestones |
| | `project_progress` | Per-user project status & step completion |
| **Exams** | `exam_categories` | Certification exam tracks, duration, passing threshold |
| | `exam_questions` | Questions optionally linked to a protocol |
| | `exam_options` | Multiple-choice options (`is_correct` flag) |
| | `exam_attempts` | Graded attempt summary (`score_percent`, `passed`, `time_spent_seconds`) |
| | `exam_answers` | Per-question user selection and correctness |
| **Platform** | `admin_settings` | Runtime feature flags (`registration_enabled`, `maintenance_mode`, etc.) |

---

## Part 2 Schema Extensions (`003_part2_schema_extensions.sql`)
- **`saved_topologies`**: Stores user-saved network topology graphs (`topology_json`, `device_count`, `link_count`).
- **`api_playground_history`**: Stores API Playground requests, status codes, response times, headers, and previews per user.
- **Enriched Columns**: Added `full_form` & `tcp_udp_usage` to `protocols`; `purpose`, `header_fields_json`, `step_by_step_flow_json`, `real_world_applications`, `security_risks`, `diagram_steps_json`, `related_protocols_json`, `interview_questions_json` to `protocol_details`; deep syntax/history/framework fields to `programming_languages`; definition/architecture/request/response/security fields to `api_technologies`; and `topic` to `exam_questions`.
