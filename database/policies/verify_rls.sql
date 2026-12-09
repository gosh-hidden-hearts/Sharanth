-- ==============================================================================
-- verify_rls.sql
-- Read-only audit queries to verify RLS & zero anon privileges in Supabase.
-- ==============================================================================

-- 1. Confirm RLS is enabled on all 12 application tables
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
ORDER BY c.relname;

-- 2. Confirm anon role has zero table privileges
SELECT
  table_name,
  privilege_type
FROM information_schema.role_table_grants
WHERE grantee = 'anon'
  AND table_schema = 'public';

-- 3. List all active RLS policies in public schema
SELECT
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
