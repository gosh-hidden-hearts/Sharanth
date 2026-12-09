import { createClient } from '@supabase/supabase-js';
import { getFirebaseIdToken } from '../firebase/firebaseClient.js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export function isSupabaseConfigured(url = supabaseUrl, anonKey = supabaseAnonKey) {
  return Boolean(
    url &&
      anonKey &&
      !url.includes('your-project-ref') &&
      !anonKey.includes('your-supabase-anon')
  );
}

let supabaseInstance = null;

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseInstance) {
    supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      accessToken: async () => {
        const token = await getFirebaseIdToken(false);
        return token || '';
      },
    });
  }
  return supabaseInstance;
}

export function resetSupabaseClient() {
  supabaseInstance = null;
}

export function subscribeToCoupleTable({
  table,
  event = '*',
  schema = 'public',
  filter,
  onChange,
  client = getSupabaseClient(),
}) {
  if (!client || !table || typeof onChange !== 'function') {
    return () => {};
  }

  const channelName = `couple-${schema}-${table}-${Date.now()}`;
  const channel = client
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event,
        schema,
        table,
        ...(filter ? { filter } : {}),
      },
      (payload) => onChange(payload)
    )
    .subscribe();

  return () => {
    client.removeChannel(channel).catch(() => {});
  };
}
