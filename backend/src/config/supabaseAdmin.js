import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

export function isSupabaseAdminConfigured() {
  const { url, serviceRoleKey } = env.supabase;
  return Boolean(
    url &&
      serviceRoleKey &&
      !url.includes('your-project-ref') &&
      !serviceRoleKey.includes('your-supabase-service-role-key')
  );
}

let supabaseAdminClient = null;

export function getSupabaseAdmin() {
  if (!isSupabaseAdminConfigured()) return null;
  if (!supabaseAdminClient) {
    supabaseAdminClient = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return supabaseAdminClient;
}
