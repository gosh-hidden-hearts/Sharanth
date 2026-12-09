import { getFirebaseAdminAuth } from '../config/firebaseAdmin.js';
import { env } from '../config/env.js';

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

export async function requireAuthorizedCouple(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ error: 'Authentication token required.' });
    }

    const adminAuth = getFirebaseAdminAuth();
    if (!adminAuth) {
      return res.status(503).json({
        error: 'Firebase Admin SDK is awaiting backend environment configuration.',
      });
    }

    const decoded = await adminAuth.verifyIdToken(token, true);
    if (!isAuthorizedCoupleUser(decoded)) {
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
  } catch (error) {
    return res.status(401).json({
      error: 'Invalid or expired authentication token.',
    });
  }
}
