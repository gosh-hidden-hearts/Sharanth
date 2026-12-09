-- ==============================================================================
-- 002_rls_policies.sql
-- US - Our Private Universe | Strict Row Level Security (Two-User Private Mode)
-- ==============================================================================

-- Helper: maps Firebase UID (`sub` claim in JWT) to active couple user UUID
CREATE OR REPLACE FUNCTION public.current_couple_user_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.users
  WHERE firebase_uid = (auth.jwt() ->> 'sub')
    AND is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_couple_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE firebase_uid = (auth.jwt() ->> 'sub')
      AND is_active = TRUE
  );
$$;

-- Revoke all public/anon privileges explicitly
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_vault_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourite_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- users: couple members can read both profiles, update only their own profile
CREATE POLICY "Couple can view profiles"
  ON public.users FOR SELECT TO authenticated
  USING (public.is_couple_member());

CREATE POLICY "Partner can update own profile"
  ON public.users FOR UPDATE TO authenticated
  USING (id = public.current_couple_user_id())
  WITH CHECK (id = public.current_couple_user_id());

-- user_permissions: read own permissions
CREATE POLICY "Partner can view own permissions"
  ON public.user_permissions FOR SELECT TO authenticated
  USING (user_id = public.current_couple_user_id());

-- couple_settings: shared read/update for verified couple members
CREATE POLICY "Couple can manage settings"
  ON public.couple_settings FOR ALL TO authenticated
  USING (public.is_couple_member())
  WITH CHECK (public.is_couple_member());

-- memory_albums & memories & memory_files: shared couple access
CREATE POLICY "Couple can access memory_albums"
  ON public.memory_albums FOR ALL TO authenticated
  USING (public.is_couple_member())
  WITH CHECK (public.is_couple_member());

CREATE POLICY "Couple can access memories"
  ON public.memories FOR ALL TO authenticated
  USING (public.is_couple_member())
  WITH CHECK (public.is_couple_member());

CREATE POLICY "Couple can access memory_files"
  ON public.memory_files FOR ALL TO authenticated
  USING (public.is_couple_member())
  WITH CHECK (public.is_couple_member());

-- chat_messages & chat_attachments: strict couple access
CREATE POLICY "Couple can read chat messages"
  ON public.chat_messages FOR SELECT TO authenticated
  USING (public.is_couple_member());

CREATE POLICY "Partner can send own chat messages"
  ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = public.current_couple_user_id());

CREATE POLICY "Couple can update read status or own message"
  ON public.chat_messages FOR UPDATE TO authenticated
  USING (public.is_couple_member())
  WITH CHECK (public.is_couple_member());

CREATE POLICY "Couple can access chat attachments"
  ON public.chat_attachments FOR ALL TO authenticated
  USING (public.is_couple_member())
  WITH CHECK (public.is_couple_member());

-- safety_vault_records: STRICT OWNER-ONLY ISOLATION
CREATE POLICY "Owner only vault access"
  ON public.safety_vault_records FOR ALL TO authenticated
  USING (owner_id = public.current_couple_user_id())
  WITH CHECK (owner_id = public.current_couple_user_id());

-- favourite_quotes: shared couple access
CREATE POLICY "Couple can access quotes"
  ON public.favourite_quotes FOR ALL TO authenticated
  USING (public.is_couple_member())
  WITH CHECK (public.is_couple_member());

-- app_modules: shared couple read access
CREATE POLICY "Couple can read modules"
  ON public.app_modules FOR SELECT TO authenticated
  USING (public.is_couple_member());

-- activity_logs: couple read-only; inserts performed via backend service_role
CREATE POLICY "Couple can view sanitized activity logs"
  ON public.activity_logs FOR SELECT TO authenticated
  USING (public.is_couple_member());
