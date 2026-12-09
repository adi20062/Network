-- Part 20: Email OTP Registration Verification Enforcement
-- Non-destructive migration preserving all existing user records.

ALTER TABLE email_otps
    ADD COLUMN IF NOT EXISTS max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 5 AFTER attempts;

-- Ensure existing active accounts from prior parts retain verified status without interruption
UPDATE users
SET email_verified_at = COALESCE(email_verified_at, created_at, NOW())
WHERE account_status = 'active' AND email_verified_at IS NULL;

INSERT INTO admin_settings (setting_key, setting_value)
VALUES ('email_verification_required', '1')
ON DUPLICATE KEY UPDATE setting_value = '1';
