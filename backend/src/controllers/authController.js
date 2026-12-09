import { getAuthorizedUserProfile, syncSupabaseAuthenticatedClaim } from '../services/auth/authService.js';

export async function getSession(req, res, next) {
  try {
    const claimUpdated = await syncSupabaseAuthenticatedClaim(req.authUser.uid, req.authUser.claims);
    const profile = await getAuthorizedUserProfile(req.authUser.uid);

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
