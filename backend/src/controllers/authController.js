import { z } from 'zod';
import { env } from '../config/env.js';
import {
  bootstrapCoupleProfile,
  getAuthorizedUserProfile,
  recordAuthAudit,
  revokeUserRefreshTokens,
} from '../services/auth/authService.js';
import {
  authenticateAdminCredentials,
  authenticateLocalDevAdmin,
  isAdminSessionRevoked,
  revokeAdminSession,
  syncAdminProfile,
} from '../services/auth/adminAuthService.js';
import {
  buildAdminCookieOptions,
  parseCookieHeader,
  verifyAdminSessionToken,
} from '../utils/adminSession.js';
import { listRecentAuditLogs } from '../services/database/supabaseService.js';

const adminLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(200),
  password: z.string().min(1, 'Password is required.').max(200),
});

const bootstrapSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(300).optional(),
});

export async function adminLogin(req, res, next) {
  try {
    const payload = adminLoginSchema.parse(req.body || {});
    const result = await authenticateAdminCredentials({
      email: payload.email,
      password: payload.password,
    });

    res.cookie(
      env.admin.cookieName,
      result.token,
      buildAdminCookieOptions(req, { maxAgeSeconds: env.admin.sessionTtlSeconds })
    );

    res.json({
      authenticated: true,
      isAdmin: true,
      role: 'admin',
      authMethod: 'admin-cookie',
      user: result.user,
      profile: result.profile,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminSession(req, res, next) {
  try {
    const cookies = parseCookieHeader(req.headers.cookie || '');
    const token = cookies[env.admin.cookieName];

    if (!token) {
      return res.json({
        authenticated: false,
        isAdmin: false,
        user: null,
      });
    }

    const session = verifyAdminSessionToken(token);
    if (!session || (await isAdminSessionRevoked(session.sid))) {
      res.clearCookie(env.admin.cookieName, buildAdminCookieOptions(req));
      return res.status(401).json({
        authenticated: false,
        isAdmin: false,
        error: 'Admin session is invalid or expired.',
      });
    }

    const profile = await syncAdminProfile({ uid: session.uid, email: session.email });

    return res.json({
      authenticated: true,
      isAdmin: true,
      role: 'admin',
      authMethod: 'admin-cookie',
      user: {
        uid: session.uid,
        email: session.email,
        emailVerified: true,
        role: 'admin',
        isAdmin: true,
        authMethod: 'admin-cookie',
      },
      profile,
    });
  } catch (error) {
    return next(error);
  }
}

export async function adminLogout(req, res, next) {
  try {
    const cookies = parseCookieHeader(req.headers.cookie || '');
    const token = cookies[env.admin.cookieName];
    const session = token ? verifyAdminSessionToken(token, { nowSeconds: 0 }) : null;

    if (session?.sid) {
      await revokeAdminSession({
        sid: session.sid,
        email: session.email,
        exp: session.exp,
      });
    }

    res.clearCookie(env.admin.cookieName, buildAdminCookieOptions(req));

    res.json({
      loggedOut: true,
      sessionInvalidated: true,
    });
  } catch (error) {
    next(error);
  }
}

function isLoopbackOrPrivateHost(hostname = '') {
  const host = String(hostname || '').toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    /^(10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168\.\d{1,3})\.\d{1,3}$/.test(host)
  );
}

export async function devAdminSession(req, res, next) {
  try {
    const isAllowedEnv =
      env.allowDevLocalBypass === undefined
        ? env.admin.allowDevLocalBypass
        : env.allowDevLocalBypass;
    if (
      !isAllowedEnv ||
      env.nodeEnv !== 'development' ||
      process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      !isLoopbackOrPrivateHost(req.hostname)
    ) {
      return res.status(403).json({
        error: 'Local development auto-login is disabled outside localhost development.',
      });
    }

    const result = await authenticateLocalDevAdmin();

    res.cookie(
      env.admin.cookieName,
      result.token,
      buildAdminCookieOptions(req, { maxAgeSeconds: env.admin.sessionTtlSeconds })
    );

    return res.json({
      authenticated: true,
      isAdmin: true,
      role: 'admin',
      authMethod: 'admin-cookie',
      devAutoLogin: true,
      user: result.user,
      profile: result.profile,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSession(req, res, next) {
  try {
    if (req.authUser.isAdmin && req.authUser.authMethod === 'admin-cookie') {
      const profile = await syncAdminProfile({
        uid: req.authUser.uid,
        email: req.authUser.email,
      });

      await recordAuthAudit({
        userId: profile?.id || null,
        action: 'auth.admin_session_verified',
        metadata: { uid: req.authUser.uid, sid: req.authUser.sid },
      });

      return res.json({
        authenticated: true,
        isAdmin: true,
        role: 'admin',
        authMethod: 'admin-cookie',
        user: {
          uid: req.authUser.uid,
          email: req.authUser.email,
          emailVerified: true,
          role: 'admin',
          isAdmin: true,
          authMethod: 'admin-cookie',
        },
        profile,
      });
    }

    await recordAuthAudit({
      userId: null,
      action: 'auth.firebase_user_session_verified',
      metadata: { uid: req.authUser.uid, email: req.authUser.email },
    });

    return res.json({
      authenticated: true,
      isAdmin: false,
      role: 'user',
      authMethod: 'firebase',
      user: {
        uid: req.authUser.uid,
        email: req.authUser.email,
        emailVerified: req.authUser.emailVerified,
        role: 'user',
        isAdmin: false,
        authMethod: 'firebase',
      },
      permissions: {
        isAdmin: false,
        canAccessAdminDashboard: false,
      },
      profile: null,
    });
  } catch (error) {
    return next(error);
  }
}

export async function bootstrapProfile(req, res, next) {
  try {
    const payload = bootstrapSchema.parse(req.body || {});
    const result = await bootstrapCoupleProfile({
      uid: req.authUser.uid,
      email: req.authUser.email,
      displayName: payload.displayName,
      bio: payload.bio,
    });

    await recordAuthAudit({
      userId: result.profile?.id || null,
      action: 'auth.profile_bootstrapped',
      metadata: { uid: req.authUser.uid },
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function logoutSession(req, res, next) {
  try {
    if (req.authUser.isAdmin && req.authUser.authMethod === 'admin-cookie') {
      await revokeAdminSession({
        sid: req.authUser.sid,
        email: req.authUser.email,
        exp: req.authUser.exp,
      });
      res.clearCookie(env.admin.cookieName, buildAdminCookieOptions(req));

      return res.json({
        loggedOut: true,
        sessionInvalidated: true,
      });
    }

    await revokeUserRefreshTokens(req.authUser.uid);
    const profile = await getAuthorizedUserProfile(req.authUser.uid);

    await recordAuthAudit({
      userId: profile?.id || null,
      action: 'auth.logout_revoked',
      metadata: { uid: req.authUser.uid },
    });

    return res.json({ loggedOut: true, tokensRevoked: true });
  } catch (error) {
    return next(error);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const result = await listRecentAuditLogs(req.query.limit);
    res.json(result);
  } catch (error) {
    next(error);
  }
}
