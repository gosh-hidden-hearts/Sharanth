import {
  bootstrapCoupleProfile,
  getAuthorizedUserProfile,
} from '../services/auth/authService.js';
import { isSupabaseAdminConfigured } from '../config/supabaseAdmin.js';

export async function resolveCoupleUser(authUser) {
  if (!authUser?.uid || !isSupabaseAdminConfigured()) {
    return null;
  }

  let profile = await getAuthorizedUserProfile(authUser.uid);
  if (!profile) {
    const bootstrapped = await bootstrapCoupleProfile({
      uid: authUser.uid,
      email: authUser.email,
    });
    profile = bootstrapped.profile || null;
  }
  return profile;
}
