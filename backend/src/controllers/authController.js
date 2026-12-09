import { z } from 'zod';
import {
  bootstrapCoupleProfile,
  getAuthorizedUserProfile,
  recordAuthAudit,
  revokeUserRefreshTokens,
  syncSupabaseAuthenticatedClaim,
  touchUserLastSeen,
} from '../services/auth/authService.js';
import { listRecentAuditLogs } from '../services/database/supabaseService.js';

const bootstrapSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(300).optional(),
});

export async function getSession(req, res, next) {
  try {
    const claimUpdated = await syncSupabaseAuthenticatedClaim(req.authUser.uid, req.authUser.claims);
    let profile = await getAuthorizedUserProfile(req.authUser.uid);

    if (!profile) {
      const bootstrapped = await bootstrapCoupleProfile({
        uid: req.authUser.uid,
        email: req.authUser.email,
      });
      profile = bootstrapped.profile || null;
    } else {
      await touchUserLastSeen(profile.id);
    }

    await recordAuthAudit({
      userId: profile?.id || null,
      action: 'auth.session_verified',
      metadata: { uid: req.authUser.uid },
    });

    res.json({
      authenticated: true,
      claimUpdated,
      user: {
        uid: req.authUser.uid,
        email: req.authUser.email,
        emailVerified: req.authUser.emailVerified,
      },
      profile,
    });
  } catch (error) {
    next(error);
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
    await revokeUserRefreshTokens(req.authUser.uid);
    const profile = await getAuthorizedUserProfile(req.authUser.uid);

    await recordAuthAudit({
      userId: profile?.id || null,
      action: 'auth.logout_revoked',
      metadata: { uid: req.authUser.uid },
    });

    res.json({ loggedOut: true, tokensRevoked: true });
  } catch (error) {
    next(error);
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
