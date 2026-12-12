import { getFirebaseAdminAuth } from '../config/firebaseAdmin.js';
import { env } from '../config/env.js';
import { verifyFirebaseIdTokenWithPublicCerts } from '../utils/firebaseJwtVerifier.js';
import {
  isAdminEmail,
  normalizeEmail,
  parseCookieHeader,
  verifyAdminSessionToken,
} from '../utils/adminSession.js';
import { isAdminSessionRevoked } from '../services/auth/adminAuthService.js';

export function isAuthorizedCoupleUser(
  decodedToken,
  allowedEmails = env.allowedUserEmails,
  allowedUids = env.allowedUserUids
) {
  if (!decodedToken || !decodedToken.email || decodedToken.email_verified !== true) {
    return false;
  }

  const email = normalizeEmail(decodedToken.email);
  if (!allowedEmails.includes(email)) {
    return false;
  }

  if (allowedUids.length > 0 && !allowedUids.includes(decodedToken.uid)) {
    return false;
  }

  return true;
}

export async function verifyAdminRequestCookie(
  req,
  {
    cookieName = env.admin.cookieName,
    secret = env.admin.sessionSecret,
    adminEmails = env.admin.emails,
    checkRevoked = isAdminSessionRevoked,
  } = {}
) {
  const cookies = parseCookieHeader(req?.headers?.cookie || '');
  const token = cookies[cookieName];
  if (!token) return { present: false, session: null };

  const session = verifyAdminSessionToken(token, { secret, adminEmails });
  if (!session) {
    return { present: true, session: null };
  }

  const revoked = await checkRevoked(session.sid);
  if (revoked) {
    return { present: true, session: null };
  }

  return { present: true, session };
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
            error: 'Authentication service is awaiting server configuration.',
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
        email: normalizeEmail(decoded.email),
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

export function createRequireAuthenticatedSession({
  getAdminAuth = getFirebaseAdminAuth,
  verifyWithPublicCerts = verifyFirebaseIdTokenWithPublicCerts,
  getProjectId = () => env.firebase.projectId,
  getAdminEmails = () => env.admin.emails,
  getAdminCookieName = () => env.admin.cookieName,
  getAdminSessionSecret = () => env.admin.sessionSecret,
  checkRevoked = isAdminSessionRevoked,
} = {}) {
  return async function requireAuthenticatedSessionMiddleware(req, res, next) {
    try {
      const adminEmails = getAdminEmails();
      const authHeader = req.headers.authorization || '';
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

      if (bearerToken) {
        let decoded;
        const adminAuth = getAdminAuth();
        if (adminAuth) {
          decoded = await adminAuth.verifyIdToken(bearerToken, true);
        } else {
          const projectId = getProjectId();
          if (!projectId || projectId.includes('your-project-id')) {
            return res.status(503).json({
              error: 'Authentication service is awaiting server configuration.',
            });
          }
          decoded = await verifyWithPublicCerts(bearerToken, projectId);
        }

        const email = normalizeEmail(decoded?.email);
        if (isAdminEmail(email, adminEmails)) {
          return res.status(403).json({
            error: 'Admin accounts must authenticate through the backend Admin login, not Firebase.',
          });
        }

        if (!decoded || !email || decoded.email_verified !== true) {
          return res.status(403).json({
            error: 'Email verification is required for Firebase user sessions.',
          });
        }

        req.authUser = {
          uid: decoded.uid,
          email,
          emailVerified: true,
          role: 'user',
          isAdmin: false,
          authMethod: 'firebase',
          claims: decoded,
        };
        return next();
      }

      const cookieResult = await verifyAdminRequestCookie(req, {
        cookieName: getAdminCookieName(),
        secret: getAdminSessionSecret(),
        adminEmails,
        checkRevoked,
      });

      if (cookieResult.session) {
        const { session } = cookieResult;
        req.authUser = {
          uid: session.uid,
          sid: session.sid,
          exp: session.exp,
          email: session.email,
          emailVerified: true,
          role: 'admin',
          isAdmin: true,
          authMethod: 'admin-cookie',
          claims: { admin: true },
        };
        return next();
      }

      return res.status(401).json({
        error: cookieResult.present
          ? 'Invalid or expired Admin session.'
          : 'Authentication session required.',
      });
    } catch {
      return res.status(401).json({
        error: 'Invalid or expired authentication session.',
      });
    }
  };
}

export function createRequireAdminSession(options = {}) {
  const requireAuthenticated = createRequireAuthenticatedSession(options);
  const getAdminEmails = options.getAdminEmails || (() => env.admin.emails);

  return async function requireAdminSessionMiddleware(req, res, next) {
    let authenticated = false;
    await requireAuthenticated(req, res, (err) => {
      if (!err && req.authUser) {
        authenticated = true;
      }
    });

    if (!authenticated) {
      return undefined;
    }

    if (
      req.authUser.isAdmin !== true ||
      req.authUser.authMethod !== 'admin-cookie' ||
      !isAdminEmail(req.authUser.email, getAdminEmails())
    ) {
      return res.status(403).json({
        error: 'Admin access required. Regular Firebase accounts cannot access Admin routes.',
      });
    }

    return next();
  };
}

export const requireAuthenticatedSession = createRequireAuthenticatedSession();
export const requireAdminSession = createRequireAdminSession();
export const requireAuthorizedCouple = requireAdminSession;
