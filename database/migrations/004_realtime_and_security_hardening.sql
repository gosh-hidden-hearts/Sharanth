-- ==============================================================================
-- 004_realtime_and_security_hardening.sql
-- US - Our Private Universe | Email-Verified RLS, Immutable Message Guard & Realtime
-- ==============================================================================

-- 1. Enforce email_verified = true inside JWT RLS helper functions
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
    AND COALESCE((auth.jwt() ->> 'email_verified')::boolean, FALSE) = TRUE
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
      AND COALESCE((auth.jwt() ->> 'email_verified')::boolean, FALSE) = TRUE
  );
$$;

-- 2. Prevent a partner from altering another partner's chat message text on read-receipt updates
CREATE OR REPLACE FUNCTION public.guard_chat_message_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  acting_user UUID;
BEGIN
  acting_user := public.current_couple_user_id();

  IF acting_user IS NOT NULL AND acting_user <> OLD.sender_id THEN
    IF NEW.body IS DISTINCT FROM OLD.body
      OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
      OR NEW.message_type IS DISTINCT FROM OLD.message_type THEN
      RAISE EXCEPTION 'Only the sender may modify message content.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_chat_message_update ON public.chat_messages;
CREATE TRIGGER trg_guard_chat_message_update
  BEFORE UPDATE ON public.chat_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_chat_message_update();

-- 3. Safely register tables in supabase_realtime publication if present
DO $$
DECLARE
  tbl TEXT;
  realtime_tables TEXT[] := ARRAY['chat_messages', 'chat_attachments', 'memories', 'favourite_quotes'];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY realtime_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END;
$$;
