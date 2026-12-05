-- ============================================================
-- Migration: Create refresh_tokens table
-- Run once against your PostgreSQL database:
--   psql -U postgres -d himasetu -f db/migrations/001_create_refresh_tokens.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS himasetuapp.refresh_tokens (
  id          BIGSERIAL     PRIMARY KEY,
  user_id     BIGINT        NOT NULL REFERENCES himasetuapp.users(id) ON DELETE CASCADE,
  token_hash  TEXT          NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ   NOT NULL,
  revoked_at  TIMESTAMPTZ   DEFAULT NULL,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id  ON himasetuapp.refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash     ON himasetuapp.refresh_tokens (token_hash);

-- Optional: auto-purge expired/revoked tokens older than 90 days (run via cron or pg_cron)
-- DELETE FROM himasetuapp.refresh_tokens
-- WHERE (revoked_at IS NOT NULL OR expires_at < NOW())
--   AND created_at < NOW() - INTERVAL '90 days';
