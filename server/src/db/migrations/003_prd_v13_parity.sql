CREATE EXTENSION IF NOT EXISTS vector;

ALTER TABLE profiles
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN password_hash DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS phone TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS voice_sample_url TEXT,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'KES',
  ADD COLUMN IF NOT EXISTS subscription_plan TEXT NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS grace_period_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{
    "daily_watering": true,
    "streak_warning": true,
    "family_activity": true,
    "milestones": false
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS device_push_token TEXT,
  ADD COLUMN IF NOT EXISTS device_platform TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_currency_check'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_currency_check
      CHECK (currency IN ('KES', 'USD', 'GBP', 'EUR'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_subscription_plan_check'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_subscription_plan_check
      CHECK (subscription_plan IN ('monthly', 'annual'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_device_platform_check'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_device_platform_check
      CHECK (device_platform IN ('ios', 'android'));
  END IF;
END $$;

ALTER TABLE trees
  ADD COLUMN IF NOT EXISTS avatar_activated BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS avatar_consent_given BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE stories
  ADD COLUMN IF NOT EXISTS embedding vector(1536);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'stories_shadow_type_check'
  ) THEN
    ALTER TABLE stories
      ADD CONSTRAINT stories_shadow_type_check
      CHECK (shadow_type IS NULL OR shadow_type IN ('broken_branch', 'dry_leaves', 'diseased_fruits', 'scarred_bark'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS prompt_bank (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_text TEXT NOT NULL,
  archive_category TEXT NOT NULL,
  tree_part TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en'
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tree_id UUID REFERENCES trees(id) ON DELETE SET NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('mpesa', 'stripe')),
  payment_type TEXT NOT NULL CHECK (payment_type IN ('tree_setup', 'subscription', 'additional_tree')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
  external_reference TEXT,
  idempotency_key TEXT UNIQUE,
  raw_callback JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_phone ON profiles(phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_profiles_country ON profiles(country_code);
CREATE INDEX IF NOT EXISTS idx_stories_embedding ON stories USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_media_status ON generated_media(status);
CREATE INDEX IF NOT EXISTS idx_contributors_user ON tree_contributors(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_idempotency ON payments(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_prompts_tree ON ai_prompts(tree_id);

