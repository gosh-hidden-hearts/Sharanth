import { getFirebaseAdminAuth } from '../../config/firebaseAdmin.js';
import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';
import { env } from '../../config/env.js';
import { logger, redactObject } from '../../utils/logger.js';

export async function syncSupabaseAuthenticatedClaim(
  uid,
  existingClaims = {},
  adminAuth = getFirebaseAdminAuth()
) {
  if (existingClaims.role === 'authenticated' && existingClaims.couple_member === true) {
    return false;
  }

  if (!adminAuth) return false;

  const userRecord = await adminAuth.getUser(uid);
  const currentCustomClaims = userRecord.customClaims || {};

  await adminAuth.setCustomUserClaims(uid, {
    ...currentCustomClaims,
    role: 'authenticated',
    couple_member: true,
  });

  logger.info('Synced Supabase authenticated custom claim for couple user', { uid });
  return true;
}

export async function revokeUserRefreshTokens(uid, adminAuth = getFirebaseAdminAuth()) {
  if (!adminAuth || !uid) return false;
  await adminAuth.revokeRefreshTokens(uid);
  logger.info('Revoked Firebase refresh tokens on logout', { uid });
  return true;
}

export function resolvePartnerRole(
  email,
  allowedEmails = env.allowedUserEmails.length ? env.allowedUserEmails : env.admin.emails
) {
  const effectiveAllowed = allowedEmails.length ? allowedEmails : env.admin.emails;
  const index = effectiveAllowed.indexOf(String(email || '').trim().toLowerCase());
  if (index === 0) return 'partner_1';
  if (index === 1) return 'partner_2';
  return null;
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

export async function touchUserLastSeen(userId) {
  const supabase = getSupabaseAdmin();
  if (!supabase || !userId) return;

  await supabase
    .from('users')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', userId);
}

export async function bootstrapCoupleProfile({ uid, email, displayName, bio }) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { configured: false, profile: null };
  }

  const role = resolvePartnerRole(email);
  if (!role) {
    const err = new Error('Email does not match partner allowlist slots.');
    err.statusCode = 403;
    throw err;
  }

  const defaultDisplay = role === 'partner_1' ? 'Partner One' : 'Partner Two';
  const updateFields = {
    firebase_uid: uid,
    email: String(email).toLowerCase(),
    last_seen_at: new Date().toISOString(),
    ...(displayName ? { display_name: displayName } : {}),
    ...(bio !== undefined ? { bio } : {}),
  };

  const { data: existingByRole, error: roleErr } = await supabase
    .from('users')
    .select('id')
    .eq('role', role)
    .maybeSingle();
  if (roleErr) throw roleErr;

  let profile;
  if (existingByRole) {
    const { data, error } = await supabase
      .from('users')
      .update(updateFields)
      .eq('id', existingByRole.id)
      .select('id, firebase_uid, email, display_name, avatar_url, role, bio, last_seen_at')
      .single();
    if (error) throw error;
    profile = data;
  } else {
    const { data, error } = await supabase
      .from('users')
      .insert({
        ...updateFields,
        display_name: displayName || defaultDisplay,
        role,
      })
      .select('id, firebase_uid, email, display_name, avatar_url, role, bio, last_seen_at')
      .single();
    if (error) throw error;
    profile = data;
  }

  await supabase
    .from('user_permissions')
    .upsert({ user_id: profile.id }, { onConflict: 'user_id' });

  return { configured: true, profile };
}

export async function recordAuthAudit({ userId = null, action, status = 'success', metadata = {} }) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;

  try {
    await supabase.from('activity_logs').insert({
      user_id: userId,
      module: 'auth',
      action,
      status,
      metadata: redactObject(metadata),
    });
  } catch (error) {
    logger.warn('Failed to write auth activity log', { message: error.message });
  }
}
