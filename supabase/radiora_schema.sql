-- ============================================================================
-- RADIORA — Dedicated Supabase PostgreSQL Schema
-- All tables strictly prefixed with `radiora_` to isolate from other apps.
-- RLS is ENABLED and LOCKED on every table (no anon/authenticated policies):
-- access is exclusively server-side via SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================

-- 1. Pioneer profiles (strictly keyed by Pi Network UID)
CREATE TABLE IF NOT EXISTS public.radiora_users (
  pioneer_uid TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  avatar_data_url TEXT,
  preferred_lang TEXT NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'fr')),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_radiora_users_last_seen ON public.radiora_users (last_seen_at DESC);

-- 2. Verified Pi Network micro-payments (strictly Pi-denominated, zero fiat)
CREATE TABLE IF NOT EXISTS public.radiora_payments (
  payment_id TEXT PRIMARY KEY,
  pioneer_uid TEXT NOT NULL REFERENCES public.radiora_users(pioneer_uid) ON DELETE CASCADE,
  username TEXT NOT NULL,
  payment_type TEXT NOT NULL CHECK (payment_type IN ('subscription', 'superchat')),
  plan_id TEXT,
  amount_pi NUMERIC(18, 7) NOT NULL CHECK (amount_pi > 0),
  txid TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'completed', 'cancelled', 'failed')),
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet', 'mainnet')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_radiora_payments_uid ON public.radiora_payments (pioneer_uid, created_at DESC);

-- 3. Server-verified premium access entitlements
CREATE TABLE IF NOT EXISTS public.radiora_entitlements (
  pioneer_uid TEXT PRIMARY KEY REFERENCES public.radiora_users(pioneer_uid) ON DELETE CASCADE,
  plan_id TEXT NOT NULL CHECK (plan_id IN ('plan_3m', 'plan_6m', 'plan_1y', 'plan_vip')),
  is_lifetime BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ,
  last_payment_id TEXT REFERENCES public.radiora_payments(payment_id),
  last_txid TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Server-side 3-minute (180s) preview tracker for premium stations
CREATE TABLE IF NOT EXISTS public.radiora_station_trials (
  pioneer_uid TEXT NOT NULL REFERENCES public.radiora_users(pioneer_uid) ON DELETE CASCADE,
  station_id TEXT NOT NULL,
  seconds_used INTEGER NOT NULL DEFAULT 0 CHECK (seconds_used >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (pioneer_uid, station_id)
);

-- 5. Personal notifications strictly isolated per pioneer_uid
CREATE TABLE IF NOT EXISTS public.radiora_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pioneer_uid TEXT NOT NULL REFERENCES public.radiora_users(pioneer_uid) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  pi_notify_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_radiora_notifications_uid ON public.radiora_notifications (pioneer_uid, created_at DESC);

-- 6. Real community On-Air & Debates messages + verified Pi Dedications
CREATE TABLE IF NOT EXISTS public.radiora_livechat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pioneer_uid TEXT NOT NULL REFERENCES public.radiora_users(pioneer_uid) ON DELETE CASCADE,
  username TEXT NOT NULL,
  flag TEXT NOT NULL DEFAULT '🌍',
  country TEXT NOT NULL DEFAULT 'Global',
  station_id TEXT NOT NULL DEFAULT '',
  station_name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 280),
  reply_to_id UUID,
  reply_to_user TEXT,
  reply_to_excerpt TEXT,
  is_superchat BOOLEAN NOT NULL DEFAULT FALSE,
  amount_pi NUMERIC(18, 7),
  payment_id TEXT REFERENCES public.radiora_payments(payment_id),
  txid TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_radiora_livechat_created ON public.radiora_livechat_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_radiora_livechat_uid_created ON public.radiora_livechat_messages (pioneer_uid, created_at DESC);

-- ============================================================================
-- LOCKED ROW LEVEL SECURITY (RLS)
-- Enabling RLS with ZERO client policies denies all anon/authenticated API access.
-- Only the server backend using SUPABASE_SERVICE_ROLE_KEY can read/write.
-- ============================================================================
ALTER TABLE public.radiora_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.radiora_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.radiora_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.radiora_station_trials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.radiora_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.radiora_livechat_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.radiora_users FROM anon, authenticated;
REVOKE ALL ON TABLE public.radiora_payments FROM anon, authenticated;
REVOKE ALL ON TABLE public.radiora_entitlements FROM anon, authenticated;
REVOKE ALL ON TABLE public.radiora_station_trials FROM anon, authenticated;
REVOKE ALL ON TABLE public.radiora_notifications FROM anon, authenticated;
REVOKE ALL ON TABLE public.radiora_livechat_messages FROM anon, authenticated;
