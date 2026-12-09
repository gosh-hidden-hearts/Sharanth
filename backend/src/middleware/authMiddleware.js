import { getFirebaseAdminAuth } from '../config/firebaseAdmin.js';
import { env } from '../config/env.js';
import { verifyFirebaseIdTokenWithPublicCerts } from '../utils/firebaseJwtVerifier.js';

export function isAuthorizedCoupleUser(
  decodedToken,
  allowedEmails = env.allowedUserEmails,
  allowedUids = env.allowedUserUids
) {
  if (!decodedToken || !decodedToken.email || decodedToken.email_verified !== true) {
    return false;
  }

  const email = String(decodedToken.email).trim().toLowerCase();
  if (!allowedEmails.includes(email)) {
    return false;
  }

  if (allowedUids.length > 0 && !allowedUids.includes(decodedToken.uid)) {
    return false;
  }

  return true;
}

export function createRequireAuthorizedCouple({
  getAdminAuth = getFirebaseAdminAuth,
  verifyWithPublicCerts = verifyFirebaseIdTokenWithPublicCerts,
  getProjectId = () => env.firebase.projectId,
  getAllowedEmails = () => env.allowedUserEmails,
  getAllowedUids = () => env.allowedUserUids,
} = {}) {
  return async function requireAuthorizedCoupleMiddleware(req, res, next) {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

      if (!token) {
        return res.status(401).json({ error: 'Authentication token required.' });
      }

      const adminAuth = getAdminAuth();
      let decoded;
      if (adminAuth) {
        decoded = await adminAuth.verifyIdToken(token, true);
      } else {
        const projectId = getProjectId();
        if (!projectId || projectId.includes('your-project-id')) {
          return res.status(503).json({
            error: 'Firebase Authentication is awaiting backend FIREBASE_PROJECT_ID configuration.',
          });
        }
        decoded = await verifyWithPublicCerts(token, projectId);
      }

      if (!isAuthorizedCoupleUser(decoded, getAllowedEmails(), getAllowedUids())) {
        return res.status(403).json({
          error: 'Access denied. Only verified allowlisted couple accounts are permitted.',
        });
      }

      req.authUser = {
        uid: decoded.uid,
        email: String(decoded.email).toLowerCase(),
        emailVerified: decoded.email_verified,
        claims: decoded,
      };

      return next();
    } catch {
      return res.status(401).json({
        error: 'Invalid or expired authentication token.',
      });
    }
  };
}

export const requireAuthorizedCouple = createRequireAuthorizedCouple();
