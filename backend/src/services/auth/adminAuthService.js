import { env } from '../../config/env.js';
import { getSupabaseAdmin } from '../../config/supabaseAdmin.js';
import {
  isAdminEmail,
  normalizeEmail,
  signAdminSessionToken,
  verifySharedAdminPassword,
} from '../../utils/adminSession.js';
import {
  bootstrapCoupleProfile,
  getAuthorizedUserProfile,
  recordAuthAudit,
  touchUserLastSeen,
} from './authService.js';

const revokedSessionIds = new Map();

function pruneExpiredRevocations(nowMs = Date.now()) {
  for (const [sid, expiresAtMs] of revokedSessionIds.entries()) {
    if (expiresAtMs <= nowMs) {
      revokedSessionIds.delete(sid);
    }
  }
}

export function clearInMemoryRevokedSessions() {
  revokedSessionIds.clear();
}

export async function revokeAdminSession(
  { sid, email, exp } = {},
  { supabase = getSupabaseAdmin() } = {}
) {
  if (!sid) return false;

  pruneExpiredRevocations();
  const fallbackExpMs = Date.now() + env.admin.sessionTtlSeconds * 1000;
  const expiresAtMs = typeof exp === 'number' ? exp * 1000 : fallbackExpMs;
  revokedSessionIds.set(sid, expiresAtMs);

  if (supabase) {
    try {
      await supabase.from('activity_logs').insert({
        user_id: null,
        module: 'auth',
        action: 'auth.admin_logout_revoked',
        status: 'success',
        metadata: { sid, email: normalizeEmail(email) },
      });
    } catch {
      // In-memory revocation stays active even if DB audit logging fails.
    }
  }

  return true;
}

export async function isAdminSessionRevoked(sid, { supabase = getSupabaseAdmin() } = {}) {
  if (!sid) return true;

  pruneExpiredRevocations();
  if (revokedSessionIds.has(sid)) {
    return true;
  }

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('id')
        .eq('module', 'auth')
        .eq('action', 'auth.admin_logout_revoked')
        .contains('metadata', { sid })
        .limit(1);

      if (!error && Array.isArray(data) && data.length > 0) {
        revokedSessionIds.set(sid, Date.now() + env.admin.sessionTtlSeconds * 1000);
        return true;
      }
    } catch {
      // Do not fail open/closed unpredictably if DB query rejects; fall back to in-memory set.
    }
  }

  return false;
}

export async function syncAdminProfile({ uid, email }, { supabase = getSupabaseAdmin() } = {}) {
  if (!supabase) return null;

  let profile = await getAuthorizedUserProfile(uid);
  if (!profile) {
    const bootstrapped = await bootstrapCoupleProfile({ uid, email });
    profile = bootstrapped.profile || null;
  } else {
    await touchUserLastSeen(profile.id);
  }
  return profile;
}

export async function authenticateAdminCredentials(
  { email, password } = {},
  {
    adminEmails = env.admin.emails,
    sharedPassword = env.admin.sharedPassword,
    sessionSecret = env.admin.sessionSecret,
    sessionTtlSeconds = env.admin.sessionTtlSeconds,
    supabase = getSupabaseAdmin(),
    auditLogger = recordAuthAudit,
  } = {}
) {
  const normalizedEmail = normalizeEmail(email);

  if (!isAdminEmail(normalizedEmail, adminEmails)) {
    await auditLogger({
      userId: null,
      action: 'auth.admin_login_denied',
      status: 'denied',
      metadata: { email: normalizedEmail, reason: 'not_admin_email' },
    });
    const err = new Error('Access denied. This email is not an authorized Admin account.');
    err.statusCode = 403;
    throw err;
  }

  const passwordValid = verifySharedAdminPassword(password, sharedPassword);
  if (!passwordValid) {
    await auditLogger({
      userId: null,
      action: 'auth.admin_login_failed',
      status: 'failed',
      metadata: { email: normalizedEmail, reason: 'invalid_password' },
    });
    const err = new Error('Invalid email or password for Admin account.');
    err.statusCode = 401;
    throw err;
  }

  const { token, session } = signAdminSessionToken({
    email: normalizedEmail,
    ttlSeconds: sessionTtlSeconds,
    secret: sessionSecret,
  });

  const profile = await syncAdminProfile({ uid: session.uid, email: session.email }, { supabase });

  await auditLogger({
    userId: profile?.id || null,
    action: 'auth.admin_login_success',
    status: 'success',
    metadata: { email: session.email, sid: session.sid },
  });

  return {
    token,
    session,
    user: {
      uid: session.uid,
      email: session.email,
      emailVerified: true,
      role: 'admin',
      isAdmin: true,
      authMethod: 'admin-cookie',
    },
    profile,
  };
}

export async function authenticateLocalDevAdmin({
  adminEmails = env.admin.emails,
  sessionSecret = env.admin.sessionSecret,
  sessionTtlSeconds = env.admin.sessionTtlSeconds,
  supabase = getSupabaseAdmin(),
} = {}) {
  const defaultAdminEmail = normalizeEmail(adminEmails[0] || '');
  if (!defaultAdminEmail) {
    const err = new Error('No Admin email configured for local development session.');
    err.statusCode = 503;
    throw err;
  }

  const { token, session } = signAdminSessionToken({
    email: defaultAdminEmail,
    ttlSeconds: sessionTtlSeconds,
    secret: sessionSecret,
  });

  const profile = await syncAdminProfile({ uid: session.uid, email: session.email }, { supabase });

  return {
    token,
    session,
    user: {
      uid: session.uid,
      email: session.email,
      emailVerified: true,
      role: 'admin',
      isAdmin: true,
      authMethod: 'admin-cookie',
    },
    profile,
  };
}
