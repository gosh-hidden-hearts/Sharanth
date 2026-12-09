import { getFirebaseAdminAuth } from '../../config/firebaseAdmin.js';
import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';
import { logger } from '../../utils/logger.js';

export async function syncSupabaseAuthenticatedClaim(uid, existingClaims = {}) {
  if (existingClaims.role === 'authenticated' && existingClaims.couple_member === true) {
    return false;
  }

  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) return false;

  await adminAuth.setCustomUserClaims(uid, {
    ...existingClaims,
    role: 'authenticated',
    couple_member: true,
  });

  logger.info('Synced Supabase authenticated custom claim for couple user', { uid });
  return true;
}

export async function getAuthorizedUserProfile(uid) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('users')
    .select('id, firebase_uid, email, display_name, avatar_url, role, bio, last_seen_at')
    .eq('firebase_uid', uid)
    .maybeSingle();

  if (error) {
    logger.warn('Failed to fetch user profile from Supabase', { message: error.message });
    return null;
  }
  return data;
}
