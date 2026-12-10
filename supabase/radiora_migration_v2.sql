-- ============================================================================
-- RADIORA — Migration v2 (Idempotent: safe to run on existing radiora_* DB)
-- Adds real online presence (last_seen_at) and WhatsApp-style replies/station filter
-- ============================================================================

ALTER TABLE public.radiora_users
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_radiora_users_last_seen
  ON public.radiora_users (last_seen_at DESC);

ALTER TABLE public.radiora_livechat_messages
  ADD COLUMN IF NOT EXISTS station_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reply_to_id UUID,
  ADD COLUMN IF NOT EXISTS reply_to_user TEXT,
  ADD COLUMN IF NOT EXISTS reply_to_excerpt TEXT;

CREATE INDEX IF NOT EXISTS idx_radiora_livechat_station
  ON public.radiora_livechat_messages (station_id, created_at DESC);
