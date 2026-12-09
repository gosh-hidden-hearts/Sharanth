import crypto from 'node:crypto';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let certsExpiresAtMs = 0;

function parseJwtSegment(segment) {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
}

async function fetchGooglePublicCerts() {
  const now = Date.now();
  if (cachedCerts && now < certsExpiresAtMs) {
    return cachedCerts;
  }

  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Unable to fetch Firebase public certificates (${response.status}).`);
  }

  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = await response.json();
  certsExpiresAtMs = now + Math.max(60, maxAgeSeconds) * 1000;
  return cachedCerts;
}

export function verifySignedJwtWithCertMap(token, projectId, certsMap, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!token || typeof token !== 'string') {
    throw new Error('Missing Firebase ID token.');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = parseJwtSegment(headerB64);
  const payload = parseJwtSegment(payloadB64);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token header.');
  }

  const publicKeyPem = certsMap?.[header.kid];
  if (!publicKeyPem) {
    throw new Error('Unknown Firebase signing key id.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signatureValid = verifier.verify(publicKeyPem, Buffer.from(signatureB64, 'base64url'));
  if (!signatureValid) {
    throw new Error('Invalid Firebase token signature.');
  }

  if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
    throw new Error('Firebase token expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSeconds + 300) {
    throw new Error('Invalid Firebase token issued-at timestamp.');
  }
  if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSeconds + 300) {
    throw new Error('Invalid Firebase token auth_time.');
  }
  if (payload.aud !== projectId) {
    throw new Error('Firebase token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Firebase token issuer mismatch.');
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Firebase token missing valid subject.');
  }

  return {
    ...payload,
    uid: payload.sub,
  };
}

export async function verifyFirebaseIdTokenWithPublicCerts(token, projectId) {
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID is required to verify Firebase tokens.');
  }
  const certs = await fetchGooglePublicCerts();
  return verifySignedJwtWithCertMap(token, projectId, certs);
}
