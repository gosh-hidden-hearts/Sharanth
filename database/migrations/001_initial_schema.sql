-- ==============================================================================
-- 001_initial_schema.sql
-- US - Our Private Universe | Initial Supabase PostgreSQL Schema
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Trigger helper to keep updated_at current
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Authorized couple users (strictly two accounts)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  role TEXT NOT NULL CHECK (role IN ('partner_1', 'partner_2')),
  bio TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT users_single_role_unique UNIQUE (role)
);

-- 2. Per-user permissions
CREATE TABLE IF NOT EXISTS public.user_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  can_manage_mega BOOLEAN NOT NULL DEFAULT TRUE,
  can_delete_memories BOOLEAN NOT NULL DEFAULT TRUE,
  can_manage_settings BOOLEAN NOT NULL DEFAULT TRUE,
  can_access_safety_locker BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT user_permissions_user_unique UNIQUE (user_id)
);

-- 3. Couple settings & MEGA folder mapping
CREATE TABLE IF NOT EXISTS public.couple_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  space_title TEXT NOT NULL DEFAULT 'US — Our Private Universe',
  relationship_intro TEXT NOT NULL DEFAULT 'Our quiet sanctuary for shared memories, thoughts, and milestones.',
  anniversary_date DATE,
  mega_folder_map JSONB NOT NULL DEFAULT '{
    "personalUser1": "MEGA/PERSONAL/USER_1",
    "personalUser2": "MEGA/PERSONAL/USER_2",
    "sharedMemories": "MEGA/SHARED/MEMORIES",
    "sharedPhotos": "MEGA/SHARED/PHOTOS",
    "sharedVideos": "MEGA/SHARED/VIDEOS",
    "sharedSpecialDays": "MEGA/SHARED/SPECIAL_DAYS",
    "sharedChat": "MEGA/SHARED/CHAT"
  }'::jsonb,
  theme_preferences JSONB NOT NULL DEFAULT '{"mode": "dark-luxury"}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Memory albums / categories
CREATE TABLE IF NOT EXISTS public.memory_albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  mega_folder_path TEXT,
  cover_mega_node_id TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Memories
CREATE TABLE IF NOT EXISTS public.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID REFERENCES public.memory_albums(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  caption TEXT DEFAULT '',
  description TEXT DEFAULT '',
  memory_date DATE NOT NULL DEFAULT CURRENT_DATE,
  location TEXT DEFAULT '',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Memory files (MEGA Cloud metadata references ONLY - no file binaries)
CREATE TABLE IF NOT EXISTS public.memory_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  memory_id UUID NOT NULL REFERENCES public.memories(id) ON DELETE CASCADE,
  mega_node_id TEXT NOT NULL,
  mega_parent_id TEXT,
  mega_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video', 'other')),
  file_size BIGINT NOT NULL DEFAULT 0,
  mega_created_at TIMESTAMPTZ,
  uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Private chat messages
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'file')),
  body TEXT DEFAULT '',
  reply_to_id UUID REFERENCES public.chat_messages(id) ON DELETE SET NULL,
  read_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Chat attachments (MEGA references ONLY)
CREATE TABLE IF NOT EXISTS public.chat_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  mega_node_id TEXT NOT NULL,
  mega_path TEXT,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Safety Locker records (Client-side AES-256-GCM ciphertext ONLY)
CREATE TABLE IF NOT EXISTS public.safety_vault_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'note',
  encrypted_payload TEXT NOT NULL,
  iv TEXT NOT NULL,
  kdf_salt TEXT NOT NULL,
  kdf_params JSONB NOT NULL DEFAULT '{"algorithm": "PBKDF2", "hash": "SHA-256", "iterations": 310000}'::jsonb,
  encryption_version TEXT NOT NULL DEFAULT 'aes-256-gcm-v1',
  is_locked_sensitive BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Romantic & daily love quotes
CREATE TABLE IF NOT EXISTS public.favourite_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_text TEXT NOT NULL,
  author TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'daily_love'
    CHECK (category IN ('daily_love', 'relationship', 'cute_message', 'romantic_thought', 'personalized')),
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  is_daily_featured BOOLEAN NOT NULL DEFAULT FALSE,
  added_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Extensible module registry table
CREATE TABLE IF NOT EXISTS public.app_modules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  route TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL,
  description TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Sanitized activity logs (never store plaintext secrets or tokens)
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'success',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_memories_date ON public.memories (memory_date DESC);
CREATE INDEX IF NOT EXISTS idx_memories_album ON public.memories (album_id);
CREATE INDEX IF NOT EXISTS idx_memory_files_memory ON public.memory_files (memory_id);
CREATE INDEX IF NOT EXISTS idx_memory_files_mega_node ON public.memory_files (mega_node_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created ON public.chat_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_attachments_msg ON public.chat_attachments (message_id);
CREATE INDEX IF NOT EXISTS idx_vault_owner ON public.safety_vault_records (owner_id);
CREATE INDEX IF NOT EXISTS idx_quotes_category ON public.favourite_quotes (category);
CREATE INDEX IF NOT EXISTS idx_activity_created ON public.activity_logs (created_at DESC);

-- Triggers for updated_at
CREATE TRIGGER trg_users_updated BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_user_permissions_updated BEFORE UPDATE ON public.user_permissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_couple_settings_updated BEFORE UPDATE ON public.couple_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_memory_albums_updated BEFORE UPDATE ON public.memory_albums FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_memories_updated BEFORE UPDATE ON public.memories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_memory_files_updated BEFORE UPDATE ON public.memory_files FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_chat_messages_updated BEFORE UPDATE ON public.chat_messages FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_vault_updated BEFORE UPDATE ON public.safety_vault_records FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_quotes_updated BEFORE UPDATE ON public.favourite_quotes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_app_modules_updated BEFORE UPDATE ON public.app_modules FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
