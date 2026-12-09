# API Documentation — NETPROTOCOL EXPLORER

Base URL (XAMPP Apache): `http://localhost/Netprotocol/api`  
Base URL (Vite Dev Proxy): `/api`

## Standard Response Envelope

Every endpoint returns JSON in the following format:
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```
Validation errors return HTTP `422` with an `errors` object. Unauthenticated requests return `401`. Unauthorized RBAC requests return `403`. Rate-limited requests return `429` with a `Retry-After` header.

---

## 1. Health
- `GET /health` — Verifies API and PDO MySQL connectivity.

## 2. Authentication (`/api/auth/*`)
| Method | Endpoint | Auth | Rate Limit | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | 8 / 15m | Register new user (`full_name`, `username`, `email`, `password`) |
| `POST` | `/auth/login` | Public | 8 / 15m | Authenticate via `identifier` (email/username) & `password`, sets `HttpOnly` session cookie |
| `POST` | `/auth/logout` | Any | — | Revokes DB session and clears cookie |
| `GET` | `/auth/me` | Required | — | Returns authenticated user, roles, and permissions |
| `POST` | `/auth/forgot-password` | Public | 5 / 15m | Generates password reset token in `password_resets` |
| `POST` | `/auth/reset-password` | Public | 5 / 15m | Consumes reset `token` and updates `password` |
| `POST` | `/auth/verify-email` | Public | — | Verifies email address using `token` |
| `POST` | `/auth/change-password` | Required | — | Updates password after verifying `current_password` |

## 3. Users (`/api/users/*`) — *Auth Required*
- `GET /users/profile` — Get profile and settings
- `PUT /users/profile` — Update `full_name` and `bio`
- `GET /users/settings` — Get user preferences
- `PUT /users/settings` — Update `theme`, `preferred_code_language`, `daily_goal_minutes`, `email_notifications`
- `GET /users/notifications` — List recent notifications + `unread_count`
- `PUT /users/notifications/{id}/read` — Mark single notification or `all` as read
- `GET /users/activity` — Recent user activity log

## 4. Protocols (`/api/protocols/*`)
- `GET /protocols` — Paginated list (`?search=&category=&osi_layer=&difficulty=&is_secure=&page=&limit=`)
- `GET /protocols/categories` — Active categories with protocol counts
- `GET /protocols/{idOrSlug}` — Full details, code examples, bookmark & progress state
- `POST /protocols` *(Admin/Instructor)* — Create protocol & details
- `PUT /protocols/{id}` *(Admin/Instructor)* — Update protocol & details
- `DELETE /protocols/{id}` *(Admin)* — Delete protocol
- `POST /protocols/{id}/bookmark` *(Auth)* — Toggle bookmark or save `personal_note`
- `GET /protocols/bookmarks` *(Auth)* — List user's bookmarked protocols

## 5. Technical Catalogs
- `GET /languages` & `GET /languages/{idOrSlug}`
- `GET /technologies` & `GET /technologies/{idOrSlug}`
- `GET /tools` & `GET /tools/{idOrSlug}`

## 6. Learning & Projects
- `GET /learning/summary` *(Auth)* — Dashboard metrics & OSI breakdown
- `GET /learning/progress` *(Auth)* — Per-protocol learning progress
- `POST /learning/progress` *(Auth)* — Upsert `{ protocol_id, status, study_minutes }`
- `GET /projects` — List hands-on projects (includes user progress when authenticated)
- `POST /projects/{id}/progress` *(Auth)* — Upsert `{ status, completed_steps, notes }`

## 7. Exams (`/api/exams/*`)
- `GET /exams/categories` — List published exam tracks
- `GET /exams/questions?category_id={id}` *(Auth)* — Fetch questions & options (without answer keys)
- `POST /exams/attempts` *(Auth)* — Submit `{ exam_category_id, answers, time_spent_seconds }`, grades server-side and stores attempt + answers
- `GET /exams/attempts` *(Auth)* — User's past exam attempts

## 8. Admin (`/api/admin/*`) — *Admin Role Required*
- `GET /admin/overview` — Platform counts and recent audit activity
- `GET /admin/users` — Paginated user list with roles (`?search=&page=&limit=`)
- `PUT /admin/users/{id}/role` — Assign role (`admin`, `instructor`, `student`)
- `PUT /admin/users/{id}/status` — Update status (`active`, `inactive`, `suspended`)
- `GET /admin/settings` — Fetch platform settings
- `PUT /admin/settings` — Update platform settings (`{ settings: { key: value } }`)
- `GET /admin/audit-logs` — Paginated system audit logs


---

## 9. Part 2 Additions (`/api/topologies/*`, `/api/playground/*`, `/api/admin/*`)
- `GET /topologies` *(Auth)* — List user's saved network topologies
- `POST /topologies` *(Auth)* — Save topology JSON (`nodes`, `links`) to `saved_topologies`
- `DELETE /topologies/{id}` *(Auth)* — Delete user's saved topology
- `POST /playground/execute` *(Auth, Rate-Limited)* — SSRF-hardened external HTTP/HTTPS proxy (blocks private, loopback, link-local, and reserved IPs; disables redirects; 8s timeout; 512KB cap)
- `POST /playground/demo-echo` *(Auth)* — Isolated educational mock echo response without outbound network calls
- `GET /playground/history` & `DELETE /playground/history/{id}` *(Auth)* — Persistent MySQL request history
- `GET /exams/attempts/{id}` *(Auth)* — Historical exam attempt review with explanations
- `POST /admin/categories`, `DELETE /admin/categories/{id}` *(Admin)*
- `POST /admin/languages`, `DELETE /admin/languages/{id}` *(Admin)*
- `POST /admin/technologies`, `DELETE /admin/technologies/{id}` *(Admin)*
- `POST /admin/projects`, `DELETE /admin/projects/{id}` *(Admin)*
- `GET /admin/questions`, `POST /admin/questions`, `DELETE /admin/questions/{id}` *(Admin)*

---

## 10. Part 4 Additions — Enterprise IAM, 2FA, Sessions & RBAC
- `GET /auth/csrf` — Issue session cookie & CSRF synchronizer token
- `POST /auth/2fa/setup`, `POST /auth/2fa/verify-setup`, `POST /auth/2fa/verify-login`, `POST /auth/2fa/disable`, `POST /auth/2fa/recovery-codes` — RFC 6238 TOTP two-factor lifecycle & hashed recovery codes
- `GET /auth/sessions`, `DELETE /auth/sessions/{id}`, `POST /auth/logout-all` — Active device/session management
- `POST /auth/resend-verification`, `POST /auth/account-recovery`, `POST /auth/account-recovery/confirm`
- `GET /profile`, `PATCH /profile`, `POST /profile/avatar`, `POST /profile/change-email`, `DELETE /profile/account` — Profile, validated upload, email verification, password-reauthenticated soft deletion
- `GET /admin/users/{id}`, `PATCH /admin/users/{id}`, `POST /admin/users/{id}/suspend`, `POST /admin/users/{id}/restore`
- `GET /admin/roles`, `POST /admin/roles`, `PATCH /admin/roles/{id}`, `DELETE /admin/roles/{id}`, `GET /admin/permissions`, `POST /admin/roles/{id}/permissions`, `DELETE /admin/roles/{id}/permissions/{permissionId}`
- `GET /admin/security-events`

---

## 11. Part 6 Additions — NETPRO AI Educational Assistant
- `GET /ai/status` *(Public, Safe Metadata Only)* — Provider configuration, health, language support (`English`, `Hindi`, `Hinglish`), and input cap
- `GET /ai/usage` *(Optional Auth)* — Daily request & token usage summary against role quota
- `GET /ai/conversations`, `POST /ai/conversations`, `GET /ai/conversations/{id}`, `PATCH /ai/conversations/{id}`, `DELETE /ai/conversations/{id}` — Strictly owner-scoped persistent chat memory
- `POST /ai/attachments` *(Auth, 2MB, MIME checked)* — Upload safe text/code/image context stored outside executable webroot
- `POST /ai/feedback` *(Auth)* — Record helpful / not_helpful / report message ratings
- `POST /ai/chat` *(Optional Auth, Rate-Limited, CSRF-Guarded)* — Supports standard JSON & SSE streaming (`stream: true`), 10 teaching modes, page context, and MySQL full-text/keyword RAG retrieval
- `GET /admin/ai/settings`, `PATCH /admin/ai/settings` *(Admin: `ai.manage`)* — Configure provider, model, encrypted API key (never returned in plaintext), quotas, streaming & retention
- `GET /admin/ai/usage`, `GET /admin/ai/logs` *(Admin: `ai.usage.view`)* — Token consumption, cost estimates (when pricing configured), latency & failure diagnostics
- `GET /admin/ai/knowledge`, `POST /admin/ai/knowledge`, `DELETE /admin/ai/knowledge/{id}` *(Admin: `ai.manage`)* — Curate full-text RAG knowledge base records
