import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function normalizeEmail(email = '') {
  return String(email || '').trim().toLowerCase();
}

export function isAdminEmail(email, adminEmails = env.admin.emails) {
  const normalized = normalizeEmail(email);
  return Boolean(normalized && Array.isArray(adminEmails) && adminEmails.includes(normalized));
}

export function buildAdminUid(email) {
  return `admin:${normalizeEmail(email)}`;
}

export function verifySharedAdminPassword(inputPassword, expectedPassword = env.admin.sharedPassword) {
  if (!expectedPassword) {
    const err = new Error('Admin authentication secret is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  if (typeof inputPassword !== 'string' || inputPassword.length === 0) {
    return false;
  }

  const inputDigest = crypto.createHash('sha256').update(inputPassword, 'utf8').digest();
  const expectedDigest = crypto.createHash('sha256').update(String(expectedPassword), 'utf8').digest();
  return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

export function signAdminSessionToken({
  email,
  sid = crypto.randomUUID(),
  ttlSeconds = env.admin.sessionTtlSeconds,
  secret = env.admin.sessionSecret,
  nowSeconds = Math.floor(Date.now() / 1000),
} = {}) {
  const normalized = normalizeEmail(email);
  const payload = {
    sid,
    uid: buildAdminUid(normalized),
    email: normalized,
    role: 'admin',
    isAdmin: true,
    authMethod: 'admin-cookie',
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  return {
    token: `${encodedPayload}.${signature}`,
    session: payload,
  };
}

export function verifyAdminSessionToken(
  token,
  {
    secret = env.admin.sessionSecret,
    adminEmails = env.admin.emails,
    nowSeconds = Math.floor(Date.now() / 1000),
  } = {}
) {
  if (!token || typeof token !== 'string' || !secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (
      !payload ||
      payload.role !== 'admin' ||
      payload.isAdmin !== true ||
      payload.authMethod !== 'admin-cookie' ||
      typeof payload.sid !== 'string' ||
      !payload.sid ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSeconds ||
      !isAdminEmail(payload.email, adminEmails)
    ) {
      return null;
    }

    return {
      ...payload,
      email: normalizeEmail(payload.email),
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
}

export function buildAdminCookieOptions(req, { maxAgeSeconds } = {}) {
  const forwardedProto = String(req?.headers?.['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isHttps = Boolean(req?.secure || forwardedProto === 'https');

  let isCrossHost = false;
  const originHeader = req?.headers?.origin;
  const hostHeader = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (originHeader && hostHeader) {
    try {
      const originHost = new URL(originHeader).hostname.toLowerCase();
      const apiHostname = hostHeader.split(':')[0];
      isCrossHost = Boolean(originHost && apiHostname && originHost !== apiHostname);
    } catch {
      isCrossHost = false;
    }
  }

  const sameSite = isHttps && isCrossHost ? 'none' : 'lax';
  const options = {
    httpOnly: true,
    secure: isHttps,
    sameSite,
    path: '/',
  };

  if (typeof maxAgeSeconds === 'number') {
    options.maxAge = maxAgeSeconds * 1000;
  }

  return options;
}
