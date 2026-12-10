import { describe, expect, it } from 'vitest';
import { formatFirebaseAuthError } from './firebaseClient.js';
import { isSupabaseConfigured, subscribeToCoupleTable } from '../supabase/supabaseClient.js';

describe('Firebase error formatting for Option 1 manual setup', () => {
  it('maps unregistered account, wrong password, disabled provider, and rate limit cleanly', () => {
    expect(formatFirebaseAuthError({ code: 'auth/user-not-found' })).toContain('not been registered yet');
    expect(formatFirebaseAuthError({ code: 'auth/wrong-password' })).toContain('Incorrect password');
    expect(formatFirebaseAuthError({ code: 'auth/invalid-credential' })).toContain('not registered yet');
    expect(formatFirebaseAuthError({ code: 'auth/invalid-email' })).toContain('valid authorized email');
    expect(formatFirebaseAuthError({ code: 'auth/operation-not-allowed' })).toContain('currently disabled');
    expect(formatFirebaseAuthError({ code: 'auth/too-many-requests' })).toContain('Too many requests');
  });
});

describe('Supabase client guards', () => {
  it('rejects placeholder configuration and accepts real values', () => {
    expect(isSupabaseConfigured('https://your-project-ref.supabase.co', 'your-supabase-anon-key')).toBe(
      false
    );
    expect(isSupabaseConfigured('https://abcxyz.supabase.co', 'sb_publishable_valid_key')).toBe(true);
  });

  it('returns a safe unsubscribe function when client is unavailable', () => {
    const unsub = subscribeToCoupleTable({ table: 'chat_messages', onChange: () => {}, client: null });
    expect(typeof unsub).toBe('function');
    unsub();
  });
});
