-- Migration 004: Part 3 Query Performance Indexes (Idempotent)

CREATE INDEX IF NOT EXISTS `idx_protocols_pub_pop_name`
  ON `protocols` (`is_published`, `popularity_score`, `name`);

CREATE INDEX IF NOT EXISTS `idx_eq_cat_active_diff`
  ON `exam_questions` (`exam_category_id`, `is_active`, `difficulty`);

CREATE INDEX IF NOT EXISTS `idx_al_created_at`
  ON `activity_logs` (`created_at`);

CREATE INDEX IF NOT EXISTS `idx_us_sid_uid_active`
  ON `user_sessions` (`session_id`, `user_id`, `is_active`);
