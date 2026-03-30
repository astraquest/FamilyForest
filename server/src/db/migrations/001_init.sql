CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  subscription_status TEXT NOT NULL DEFAULT 'active'
    CHECK (subscription_status IN ('trial','active','grace','expired','cancelled')),
  is_demo_unlocked BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subject_name TEXT NOT NULL,
  subject_nickname TEXT,
  subject_dob DATE,
  subject_birth_country TEXT,
  subject_current_country TEXT,
  subject_is_living BOOLEAN NOT NULL DEFAULT TRUE,
  tree_mode TEXT NOT NULL CHECK (tree_mode IN ('autobiography','biography','family_forest')),
  tree_species TEXT NOT NULL CHECK (tree_species IN ('baobab','acacia','jacaranda')),
  story_count INTEGER NOT NULL DEFAULT 0,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_activated BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_consent_given BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  figure_role TEXT,
  figure_bio TEXT,
  family_forest_id UUID,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  contributor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT,
  content_text TEXT,
  content_type TEXT NOT NULL CHECK (content_type IN ('text','voice','photo','mixed')),
  voice_url TEXT,
  photo_urls TEXT[] NOT NULL DEFAULT '{}',
  tree_part TEXT CHECK (tree_part IN ('roots','trunk','bark','branches','leaves','flowers','fruits','crown')),
  archive_category TEXT CHECK (archive_category IN ('Childhood','Career','Faith','Community','Hobbies','Legacy','Family','Wisdom')),
  processing_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (processing_status IN ('pending','processing','complete','failed')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_shadow BOOLEAN NOT NULL DEFAULT FALSE,
  shadow_reason TEXT,
  shadow_type TEXT CHECK (shadow_type IN ('broken_branch','dry_leaves','diseased_fruits','scarred_bark')),
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  ai_prompt_id UUID,
  memory_date DATE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ai_prompts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  archive_category TEXT NOT NULL CHECK (archive_category IN ('Childhood','Career','Faith','Community','Hobbies','Legacy','Family','Wisdom')),
  tree_part_target TEXT NOT NULL CHECK (tree_part_target IN ('roots','trunk','bark','branches','leaves','flowers','fruits','crown')),
  answered BOOLEAN NOT NULL DEFAULT FALSE,
  answered_at TIMESTAMPTZ,
  story_id UUID REFERENCES stories(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS generated_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('audio','video')),
  title TEXT NOT NULL,
  chapter TEXT NOT NULL CHECK (chapter IN ('Childhood','Career','Faith','Community','Hobbies','Legacy','Family','Wisdom')),
  length TEXT NOT NULL CHECK (length IN ('short','medium','long')),
  duration TEXT,
  file_url TEXT,
  thumbnail_url TEXT,
  privacy TEXT NOT NULL DEFAULT 'private' CHECK (privacy IN ('private','family','public')),
  job_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','processing','completed','failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS generation_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('audio','video')),
  month TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  UNIQUE(user_id, type, month)
);

CREATE TABLE IF NOT EXISTS tree_contributors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  invited_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  phone_or_email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'contributor' CHECK (role IN ('contributor','viewer')),
  contribution_count INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS streaks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id UUID NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  current_streak_days INTEGER NOT NULL DEFAULT 0,
  longest_streak_days INTEGER NOT NULL DEFAULT 0,
  last_watered_at TIMESTAMPTZ,
  total_waterings INTEGER NOT NULL DEFAULT 0,
  UNIQUE(tree_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_trees_owner ON trees(owner_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_trees_featured ON trees(is_featured) WHERE is_featured = TRUE AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_trees_public ON trees(is_public) WHERE is_public = TRUE AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_stories_tree ON stories(tree_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_stories_category ON stories(archive_category) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_stories_status ON stories(processing_status);
CREATE INDEX IF NOT EXISTS idx_media_tree ON generated_media(tree_id);
CREATE INDEX IF NOT EXISTS idx_media_privacy ON generated_media(privacy);
CREATE INDEX IF NOT EXISTS idx_usage_user_month ON generation_usage(user_id, month);

CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION increment_version()
RETURNS TRIGGER AS $$
BEGIN
  NEW.version = OLD.version + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION sync_tree_story_count()
RETURNS TRIGGER AS $$
DECLARE
  target_tree UUID;
BEGIN
  target_tree := COALESCE(NEW.tree_id, OLD.tree_id);

  UPDATE trees
  SET story_count = (
    SELECT COUNT(*)
    FROM stories
    WHERE tree_id = target_tree
      AND processing_status = 'complete'
      AND deleted_at IS NULL
  ),
      updated_at = NOW()
  WHERE id = target_tree;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS touch_profiles ON profiles;
CREATE TRIGGER touch_profiles
BEFORE UPDATE ON profiles
FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS touch_trees ON trees;
CREATE TRIGGER touch_trees
BEFORE UPDATE ON trees
FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS touch_stories ON stories;
CREATE TRIGGER touch_stories
BEFORE UPDATE ON stories
FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS version_trees ON trees;
CREATE TRIGGER version_trees
BEFORE UPDATE ON trees
FOR EACH ROW EXECUTE FUNCTION increment_version();

DROP TRIGGER IF EXISTS version_stories ON stories;
CREATE TRIGGER version_stories
BEFORE UPDATE ON stories
FOR EACH ROW EXECUTE FUNCTION increment_version();

DROP TRIGGER IF EXISTS sync_story_counts ON stories;
CREATE TRIGGER sync_story_counts
AFTER INSERT OR UPDATE OR DELETE ON stories
FOR EACH ROW EXECUTE FUNCTION sync_tree_story_count();
