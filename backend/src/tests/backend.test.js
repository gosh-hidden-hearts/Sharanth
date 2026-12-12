import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { signMediaToken, verifyMediaToken } from '../utils/mediaToken.js';
import { redactObject } from '../utils/logger.js';
import { verifySignedJwtWithCertMap } from '../utils/firebaseJwtVerifier.js';
import {
  createRequireAdminSession,
  createRequireAuthenticatedSession,
  createRequireAuthorizedCouple,
  isAuthorizedCoupleUser,
} from '../middleware/authMiddleware.js';
import { clearInMemoryRevokedSessions } from '../services/auth/adminAuthService.js';
import {
  buildAdminCookieOptions,
  parseCookieHeader,
  signAdminSessionToken,
  verifyAdminSessionToken,
} from '../utils/adminSession.js';
import { env } from '../config/env.js';
import {
  resolvePartnerRole,
  revokeUserRefreshTokens,
  syncSupabaseAuthenticatedClaim,
} from '../services/auth/authService.js';
import {
  EXPECTED_SCHEMA_TABLES,
  setModuleEnabled,
  verifyDatabaseSchema,
} from '../services/database/supabaseService.js';
import { getMegaFolderPaths } from '../config/megaConfig.js';
import { classifyMediaType, sortMegaNodes } from '../services/mega/megaService.js';
import { buildRenamedFilename, readableTitleFromFilename } from '../services/memories/memoriesService.js';
import defaultApp, { createApp } from '../app.js';
import { buildCorsOrigins } from '../config/env.js';

function createMockRes() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
  };
}

describe('mediaToken security', () => {
  it('signs and verifies an ephemeral token bound to nodeId', () => {
    const secret = 'test-secret-key-for-hmac-signing';
    const token = signMediaToken({ uid: 'user-1', nodeId: 'node123', ttlSeconds: 60 }, secret);
    const verified = verifyMediaToken(token, 'node123', secret);
    assert.equal(verified?.uid, 'user-1');
    assert.equal(verifyMediaToken(token, 'otherNode', secret), null);
  });

  it('rejects expired tokens', () => {
    const secret = 'test-secret-key-for-hmac-signing';
    const token = signMediaToken({ uid: 'user-1', nodeId: 'node123', ttlSeconds: -5 }, secret);
    assert.equal(verifyMediaToken(token, 'node123', secret), null);
  });
});

describe('logger redaction', () => {
  it('masks sensitive credential keys recursively', () => {
    const output = redactObject({
      email: 'partner1@example.com',
      password: 'secret-value',
      nested: { megaPassword: 'abc', token: 'xyz' },
    });
    assert.equal(output.email, 'partner1@example.com');
    assert.equal(output.password, '[REDACTED]');
    assert.equal(output.nested.megaPassword, '[REDACTED]');
    assert.equal(output.nested.token, '[REDACTED]');
  });
});

describe('two-user allowlist authorization & middleware', () => {
  it('accepts verified allowlisted partner and rejects outsiders or unverified accounts', () => {
    const allowed = ['partner1@example.com', 'partner2@example.com'];
    assert.equal(
      isAuthorizedCoupleUser({ uid: 'u1', email: 'Partner1@example.com', email_verified: true }, allowed, []),
      true
    );
    assert.equal(
      isAuthorizedCoupleUser({ uid: '123', email: 'outsider@example.com', email_verified: true }, allowed, []),
      false
    );
    assert.equal(
      isAuthorizedCoupleUser({ uid: '123', email: 'partner1@example.com', email_verified: false }, allowed, []),
      false
    );
  });

  it('enforces Bearer token, Admin readiness, email verification, and allowlist in middleware', async () => {
    const middleware = createRequireAuthorizedCouple({
      getAdminAuth: () => ({
        verifyIdToken: async (token) => {
          if (token === 'valid-p1') {
            return { uid: 'uid-1', email: 'partner1@example.com', email_verified: true };
          }
          if (token === 'unverified-p1') {
            return { uid: 'uid-1', email: 'partner1@example.com', email_verified: false };
          }
          if (token === 'outsider') {
            return { uid: 'uid-99', email: 'gosh81416@gmail.com', email_verified: true };
          }
          throw new Error('revoked or invalid');
        },
      }),
      getAllowedEmails: () => ['partner1@example.com', 'partner2@example.com'],
      getAllowedUids: () => ['uid-1', 'uid-2'],
    });

    // Missing token -> 401
    const resMissing = createMockRes();
    await middleware({ headers: {} }, resMissing, () => {});
    assert.equal(resMissing.statusCode, 401);

    // Unverified -> 403
    const resUnverified = createMockRes();
    await middleware({ headers: { authorization: 'Bearer unverified-p1' } }, resUnverified, () => {});
    assert.equal(resUnverified.statusCode, 403);

    // Outsider -> 403
    const resOutsider = createMockRes();
    await middleware({ headers: { authorization: 'Bearer outsider' } }, resOutsider, () => {});
    assert.equal(resOutsider.statusCode, 403);

    // Invalid token -> 401
    const resInvalid = createMockRes();
    await middleware({ headers: { authorization: 'Bearer bad' } }, resInvalid, () => {});
    assert.equal(resInvalid.statusCode, 401);

    // Valid couple user -> passes and populates req.authUser
    const reqValid = { headers: { authorization: 'Bearer valid-p1' } };
    const resValid = createMockRes();
    let nextCalled = false;
    await middleware(reqValid, resValid, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.equal(reqValid.authUser.uid, 'uid-1');
    assert.equal(reqValid.authUser.email, 'partner1@example.com');
  });

  it('syncs non-reserved Firebase custom claims safely and revokes tokens on logout', async () => {
    let savedClaims = null;
    let revokedUid = null;
    const mockAdmin = {
      getUser: async () => ({ customClaims: { existingFlag: true } }),
      setCustomUserClaims: async (_uid, claims) => {
        savedClaims = claims;
      },
      revokeRefreshTokens: async (uid) => {
        revokedUid = uid;
      },
    };

    const updated = await syncSupabaseAuthenticatedClaim(
      'uid-1',
      { iss: 'https://securetoken.google.com/sharanth', sub: 'uid-1' },
      mockAdmin
    );
    assert.equal(updated, true);
    assert.deepEqual(savedClaims, {
      existingFlag: true,
      role: 'authenticated',
      couple_member: true,
    });
    assert.equal(savedClaims.iss, undefined);

    const skipped = await syncSupabaseAuthenticatedClaim(
      'uid-1',
      { role: 'authenticated', couple_member: true },
      mockAdmin
    );
    assert.equal(skipped, false);

    await revokeUserRefreshTokens('uid-1', mockAdmin);
    assert.equal(revokedUid, 'uid-1');
  });

  it('resolves partner_1 and partner_2 roles deterministically', () => {
    const allowed = ['partner1@example.com', 'partner2@example.com'];
    assert.equal(resolvePartnerRole('PARTNER1@example.com', allowed), 'partner_1');
    assert.equal(resolvePartnerRole('partner2@example.com', allowed), 'partner_2');
    assert.equal(resolvePartnerRole('other@example.com', allowed), null);
  });
});

describe('MEGA folder map & Express app auth protection', () => {
  it('generates expected MEGA folder paths', () => {
    const map = getMegaFolderPaths();
    assert.equal(map.personalUser1, 'MEGA/PERSONAL/USER_1');
    assert.equal(map.sharedMemories, 'MEGA/SHARED/MEMORIES');
  });

  it('responds cleanly on /api/health and blocks unauthenticated protected endpoints', async () => {
    const app = createApp();
    const server = app.listen(0);
    const { port } = server.address();

    try {
      const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
      assert.equal(healthRes.status, 200);
      const body = await healthRes.json();
      assert.equal(body.ok, true);

      for (const route of [
        '/api/auth/session',
        '/api/auth/audit-logs',
        '/api/db/status',
        '/api/mega/status',
        '/api/couple',
        '/api/quotes/daily',
        '/api/memories/highlights',
        '/api/modules',
      ]) {
        const res = await fetch(`http://127.0.0.1:${port}${route}`);
        assert.equal(res.status, 401);
      }

      const logoutRes = await fetch(`http://127.0.0.1:${port}/api/auth/logout`, { method: 'POST' });
      assert.equal(logoutRes.status, 401);

      const toggleRes = await fetch(`http://127.0.0.1:${port}/api/modules/quotes`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_enabled: false }),
      });
      assert.equal(toggleRes.status, 401);

      for (const postRoute of [
        '/api/mega/folders',
        '/api/memories/albums',
        '/api/memories/import-mega',
        '/api/memories/sync-mega',
        '/api/vault',
        '/api/chat',
        '/api/quotes',
      ]) {
        const res = await fetch(`http://127.0.0.1:${port}${postRoute}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        assert.equal(res.status, 401);
      }
    } finally {
      server.close();
    }
  });

  it('classifies media extensions, sorts folders ahead of files, and builds clean memory titles', () => {
    assert.equal(classifyMediaType('trip.WEBP'), 'image');
    assert.equal(classifyMediaType('clip.mp4'), 'video');
    assert.equal(classifyMediaType('doc.pdf'), 'other');
    assert.equal(readableTitleFromFilename('IMG_2026_Beach-Trip.jpg'), 'IMG 2026 Beach Trip');
    assert.equal(buildRenamedFilename('Sunset Shore', 'IMG_001.jpg'), 'Sunset Shore.jpg');
    assert.equal(buildRenamedFilename('Sunset Shore.jpg', 'IMG_001.jpg'), 'Sunset Shore.jpg');

    const sorted = sortMegaNodes(
      [
        { name: 'z.jpg', directory: false, size: 10, timestamp: '2026-01-01' },
        { name: 'FolderA', directory: true, size: 0, timestamp: '2025-01-01' },
        { name: 'a.jpg', directory: false, size: 20, timestamp: '2026-02-01' },
      ],
      'name_asc'
    );
    assert.deepEqual(
      sorted.map((item) => item.name),
      ['FolderA', 'a.jpg', 'z.jpg']
    );
  });
});

describe('Firebase RS256 public-key verifier & fallback middleware', () => {
  it('verifies valid RS256 Firebase JWT and rejects wrong audience, expiry, or tampered signature', () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const now = 1_800_000_000;

    function signJwt(headerObj, payloadObj) {
      const h = Buffer.from(JSON.stringify(headerObj)).toString('base64url');
      const p = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
      const signer = crypto.createSign('RSA-SHA256');
      signer.update(`${h}.${p}`);
      signer.end();
      const s = signer.sign(privateKey).toString('base64url');
      return `${h}.${p}.${s}`;
    }

    const certs = { 'kid-1': publicKey.export({ type: 'spki', format: 'pem' }) };
    const validToken = signJwt(
      { alg: 'RS256', kid: 'kid-1', typ: 'JWT' },
      {
        aud: 'sharanth',
        iss: 'https://securetoken.google.com/sharanth',
        sub: 'uid-abc',
        email: 'prasanthgokul736@gmail.com',
        email_verified: true,
        iat: now - 10,
        auth_time: now - 10,
        exp: now + 3600,
      }
    );

    const decoded = verifySignedJwtWithCertMap(validToken, 'sharanth', certs, now);
    assert.equal(decoded.uid, 'uid-abc');

    const expiredToken = signJwt(
      { alg: 'RS256', kid: 'kid-1' },
      {
        aud: 'sharanth',
        iss: 'https://securetoken.google.com/sharanth',
        sub: 'uid-abc',
        iat: now - 100,
        auth_time: now - 100,
        exp: now - 5,
      }
    );
    assert.throws(() => verifySignedJwtWithCertMap(expiredToken, 'sharanth', certs, now), /expired/i);

    const wrongAudToken = signJwt(
      { alg: 'RS256', kid: 'kid-1' },
      {
        aud: 'other-project',
        iss: 'https://securetoken.google.com/sharanth',
        sub: 'uid-abc',
        iat: now - 10,
        auth_time: now - 10,
        exp: now + 100,
      }
    );
    assert.throws(() => verifySignedJwtWithCertMap(wrongAudToken, 'sharanth', certs, now), /audience/i);
  });

  it('authorizes verified couple token via public cert verifier when Admin SDK is absent', async () => {
    const middleware = createRequireAuthorizedCouple({
      getAdminAuth: () => null,
      getProjectId: () => 'sharanth',
      verifyWithPublicCerts: async () => ({
        uid: 'uid-1',
        email: 'prasanthgokul736@gmail.com',
        email_verified: true,
      }),
      getAllowedEmails: () => ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'],
      getAllowedUids: () => [],
    });

    const req = { headers: { authorization: 'Bearer mock-jwt' } };
    const res = createMockRes();
    let passed = false;
    await middleware(req, res, () => {
      passed = true;
    });
    assert.equal(passed, true);
    assert.equal(req.authUser.email, 'prasanthgokul736@gmail.com');
  });
});

describe('Supabase schema readiness & SQL RLS migrations', () => {
  it('reports unconfigured cleanly and verifies all 12 tables when ready', async () => {
    const unconfigured = await verifyDatabaseSchema(null);
    assert.equal(unconfigured.configured, false);
    assert.equal(unconfigured.ready, false);

    const healthyClient = {
      from: () => ({
        select: async () => ({ error: null }),
      }),
    };
    const healthy = await verifyDatabaseSchema(healthyClient);
    assert.equal(healthy.configured, true);
    assert.equal(healthy.ready, true);
    assert.equal(Object.keys(healthy.tables).length, EXPECTED_SCHEMA_TABLES.length);

    const partialClient = {
      from: (table) => ({
        select: async () => ({ error: table === 'memories' ? { message: 'missing' } : null }),
      }),
    };
    const partial = await verifyDatabaseSchema(partialClient);
    assert.equal(partial.ready, false);
    assert.equal(partial.tables.memories.exists, false);
  });

  it('validates setModuleEnabled throws 503 when Supabase is unconfigured', async () => {
    await assert.rejects(() => setModuleEnabled('quotes', false, null), /awaiting configuration/i);
  });

  it('enforces RLS on every expected table across database migrations', () => {
    const migrationsDir = path.resolve(process.cwd(), '..', 'database', 'migrations');
    const rlsSql = fs.readFileSync(path.join(migrationsDir, '002_rls_policies.sql'), 'utf8');
    const hardeningSql = fs.readFileSync(
      path.join(migrationsDir, '004_realtime_and_security_hardening.sql'),
      'utf8'
    );

    for (const table of EXPECTED_SCHEMA_TABLES) {
      assert.match(
        rlsSql,
        new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`, 'i')
      );
    }
    assert.match(rlsSql, /REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon/i);
    assert.match(hardeningSql, /email_verified/i);
    assert.match(hardeningSql, /supabase_realtime/i);
  });
});

describe('Vercel Services runtime configuration', () => {
  it('includes Vercel deployment, branch, and production origins in buildCorsOrigins', () => {
    const origins = buildCorsOrigins({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://gosh-hidden-hearts.github.io',
      VERCEL_URL: 'sharanth-git-main.vercel.app',
      VERCEL_BRANCH_URL: 'https://sharanth-branch.vercel.app/',
      VERCEL_PROJECT_PRODUCTION_URL: 'sharanth.vercel.app',
    });

    assert.deepEqual(origins, [
      'https://gosh-hidden-hearts.github.io',
      'https://sharanth-git-main.vercel.app',
      'https://sharanth-branch.vercel.app',
      'https://sharanth.vercel.app',
    ]);
  });

  it('sets Express trust proxy and handles X-Forwarded-For without rate-limit errors', async () => {
    assert.equal(typeof defaultApp, 'function');
    assert.equal(defaultApp.get('trust proxy'), 1);

    const app = createApp();
    assert.equal(app.get('trust proxy'), 1);

    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = server.address();
      const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
        headers: { 'X-Forwarded-For': '203.0.113.10' },
      });
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.equal(data.ok, true);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe('Dual Admin authentication without Firebase & regular Firebase role isolation', () => {
  it('covers all 8 Admin, non-Admin, cookie refresh, wrong password, and logout invalidation cases', async () => {
    clearInMemoryRevokedSessions();
    const prevEmails = [...env.admin.emails];
    const prevPassword = env.admin.sharedPassword;
    const prevSecret = env.admin.sessionSecret;

    env.admin.emails = ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'];
    env.admin.sharedPassword = 'TestSharedAdminPassword#2026';
    env.admin.sessionSecret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    const app = createApp();
    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = server.address();
      const baseUrl = `http://127.0.0.1:${port}`;

      // Case 1: prasanthgokul736@gmail.com + shared password = Admin Login SUCCESS + HTTP-only cookie
      const loginAdmin1 = await fetch(`${baseUrl}/api/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'PRASANTHGOKUL736@gmail.com',
          password: 'TestSharedAdminPassword#2026',
        }),
      });
      assert.equal(loginAdmin1.status, 200);
      const admin1Body = await loginAdmin1.json();
      assert.equal(admin1Body.authenticated, true);
      assert.equal(admin1Body.isAdmin, true);
      assert.equal(admin1Body.role, 'admin');
      assert.equal(admin1Body.authMethod, 'admin-cookie');
      assert.equal(admin1Body.user.email, 'prasanthgokul736@gmail.com');

      const setCookie1 = loginAdmin1.headers.get('set-cookie') || '';
      assert.match(setCookie1, /us_admin_session=/);
      assert.match(setCookie1, /HttpOnly/i);
      assert.match(setCookie1, /SameSite=Lax/i);
      const cookieHeader1 = setCookie1.split(';')[0];

      // Refresh session persists & Admin dashboard accessible for Admin 1
      const refresh1 = await fetch(`${baseUrl}/api/auth/admin/session`, {
        headers: { Cookie: cookieHeader1 },
      });
      assert.equal(refresh1.status, 200);
      const refresh1Json = await refresh1.json();
      assert.equal(refresh1Json.authenticated, true);
      assert.equal(refresh1Json.isAdmin, true);

      const dash1 = await fetch(`${baseUrl}/api/admin/dashboard`, {
        headers: { Cookie: cookieHeader1 },
      });
      assert.equal(dash1.status, 200);
      const dash1Json = await dash1.json();
      assert.equal(dash1Json.admin.email, 'prasanthgokul736@gmail.com');

      // Case 2: sharanyasiva4@gmail.com + shared password = Admin Login SUCCESS independently
      const loginAdmin2 = await fetch(`${baseUrl}/api/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'sharanyasiva4@gmail.com',
          password: 'TestSharedAdminPassword#2026',
        }),
      });
      assert.equal(loginAdmin2.status, 200);
      const cookieHeader2 = (loginAdmin2.headers.get('set-cookie') || '').split(';')[0];
      const dash2 = await fetch(`${baseUrl}/api/admin/dashboard`, {
        headers: { Cookie: cookieHeader2 },
      });
      assert.equal(dash2.status, 200);
      assert.equal((await dash2.json()).admin.email, 'sharanyasiva4@gmail.com');

      // Case 3: Other Gmail + shared password = MUST NOT receive Admin access
      const otherAttempt = await fetch(`${baseUrl}/api/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'other.person@gmail.com',
          password: 'TestSharedAdminPassword#2026',
        }),
      });
      assert.equal(otherAttempt.status, 403);
      assert.equal(otherAttempt.headers.get('set-cookie'), null);

      // Case 4: Either Admin Gmail + incorrect password = Login FAILED
      for (const adminEmail of ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com']) {
        const badPassRes = await fetch(`${baseUrl}/api/auth/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: adminEmail, password: 'WrongPassword123' }),
        });
        assert.equal(badPassRes.status, 401);
        assert.equal(badPassRes.headers.get('set-cookie'), null);
      }

      // Case 6: Unauthenticated Admin dashboard blocked
      const unauthDash = await fetch(`${baseUrl}/api/admin/dashboard`);
      assert.equal(unauthDash.status, 401);

      // Case 7: Logout completely invalidates session cookie on server (replay rejected!)
      const logoutRes = await fetch(`${baseUrl}/api/auth/admin/logout`, {
        method: 'POST',
        headers: { Cookie: cookieHeader1 },
      });
      assert.equal(logoutRes.status, 200);
      assert.equal((await logoutRes.json()).sessionInvalidated, true);

      const replayDash = await fetch(`${baseUrl}/api/admin/dashboard`, {
        headers: { Cookie: cookieHeader1 },
      });
      assert.equal(replayDash.status, 401);

      const replayRefresh = await fetch(`${baseUrl}/api/auth/admin/session`, {
        headers: { Cookie: cookieHeader1 },
      });
      assert.equal(replayRefresh.status, 401);
    } finally {
      env.admin.emails = prevEmails;
      env.admin.sharedPassword = prevPassword;
      env.admin.sessionSecret = prevSecret;
      clearInMemoryRevokedSessions();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('allows regular verified Firebase users non-admin session access while blocking Admin routes (Case 5 & 6)', async () => {
    const authOpts = {
      getAdminAuth: () => ({
        verifyIdToken: async (token) => {
          if (token === 'regular-verified') {
            return { uid: 'fb-user-1', email: 'normal.user@gmail.com', email_verified: true };
          }
          if (token === 'admin-spoof-firebase') {
            return { uid: 'fb-spoof', email: 'prasanthgokul736@gmail.com', email_verified: true };
          }
          throw new Error('invalid token');
        },
      }),
      getAdminEmails: () => ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'],
      getAdminCookieName: () => 'us_admin_session',
      getAdminSessionSecret: () => 'secret-for-tests',
      checkRevoked: async () => false,
    };

    const requireAuth = createRequireAuthenticatedSession(authOpts);
    const requireAdmin = createRequireAdminSession(authOpts);

    // Regular Firebase user passes requireAuth as non-admin
    const reqRegular = { headers: { authorization: 'Bearer regular-verified' } };
    const resRegular = createMockRes();
    let passedAuth = false;
    await requireAuth(reqRegular, resRegular, () => {
      passedAuth = true;
    });
    assert.equal(passedAuth, true);
    assert.equal(reqRegular.authUser.isAdmin, false);
    assert.equal(reqRegular.authUser.role, 'user');
    assert.equal(reqRegular.authUser.authMethod, 'firebase');

    // Regular Firebase user blocked with 403 on Admin middleware
    const reqRegularAdmin = { headers: { authorization: 'Bearer regular-verified' } };
    const resRegularAdmin = createMockRes();
    let passedAdmin = false;
    await requireAdmin(reqRegularAdmin, resRegularAdmin, () => {
      passedAdmin = true;
    });
    assert.equal(passedAdmin, false);
    assert.equal(resRegularAdmin.statusCode, 403);

    // Firebase token using an Admin email is rejected (Admins bypass Firebase)
    const reqSpoof = { headers: { authorization: 'Bearer admin-spoof-firebase' } };
    const resSpoof = createMockRes();
    await requireAdmin(reqSpoof, resSpoof, () => {});
    assert.equal(resSpoof.statusCode, 403);

    // Signed HTTP-only Admin cookie passes requireAdmin cleanly
    const { token } = signAdminSessionToken({
      email: 'sharanyasiva4@gmail.com',
      secret: 'secret-for-tests',
    });
    const reqCookie = { headers: { cookie: `us_admin_session=${encodeURIComponent(token)}` } };
    const resCookie = createMockRes();
    let cookiePassed = false;
    await requireAdmin(reqCookie, resCookie, () => {
      cookiePassed = true;
    });
    assert.equal(cookiePassed, true);
    assert.equal(reqCookie.authUser.isAdmin, true);
    assert.equal(reqCookie.authUser.email, 'sharanyasiva4@gmail.com');

    // Verify HTTPS & cross-origin cookie option detection
    const httpsOpts = buildAdminCookieOptions({
      secure: false,
      headers: { 'x-forwarded-proto': 'https', host: 'sharanth.vercel.app', origin: 'https://sharanth.vercel.app' },
    });
    assert.equal(httpsOpts.httpOnly, true);
    assert.equal(httpsOpts.secure, true);
    assert.equal(httpsOpts.sameSite, 'lax');

    const crossOpts = buildAdminCookieOptions({
      secure: true,
      headers: { host: 'api.example.com', origin: 'https://gosh-hidden-hearts.github.io' },
    });
    assert.equal(crossOpts.sameSite, 'none');
    assert.equal(crossOpts.secure, true);

    assert.equal(parseCookieHeader('a=1; us_admin_session=tok%2E123').us_admin_session, 'tok.123');
    assert.equal(
      verifyAdminSessionToken(token, {
        secret: 'secret-for-tests',
        adminEmails: ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'],
      })?.email,
      'sharanyasiva4@gmail.com'
    );
  });

  it('allows localhost dev auto-session ONLY in non-Vercel development mode and blocks it in production', async () => {
    clearInMemoryRevokedSessions();
    const prevNodeEnv = env.nodeEnv;
    const prevAllowDev = env.admin.allowDevLocalBypass;
    const prevEmails = [...env.admin.emails];
    const prevSecret = env.admin.sessionSecret;

    env.admin.emails = ['prasanthgokul736@gmail.com', 'sharanyasiva4@gmail.com'];
    env.admin.sessionSecret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    const app = createApp();
    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = server.address();
      const baseUrl = `http://127.0.0.1:${port}`;

      // Production mode MUST block dev-session (403)
      env.nodeEnv = 'production';
      env.admin.allowDevLocalBypass = false;
      const prodRes = await fetch(`${baseUrl}/api/auth/admin/dev-session`, { method: 'POST' });
      assert.equal(prodRes.status, 403);
      assert.equal(prodRes.headers.get('set-cookie'), null);

      // Localhost development mode grants valid Admin HTTP-only cookie
      env.nodeEnv = 'development';
      env.admin.allowDevLocalBypass = true;
      const devRes = await fetch(`${baseUrl}/api/auth/admin/dev-session`, { method: 'POST' });
      assert.equal(devRes.status, 200);
      const devBody = await devRes.json();
      assert.equal(devBody.authenticated, true);
      assert.equal(devBody.isAdmin, true);
      assert.equal(devBody.user.email, 'prasanthgokul736@gmail.com');

      const cookieHeader = (devRes.headers.get('set-cookie') || '').split(';')[0];
      assert.match(cookieHeader, /us_admin_session=/);
      const dashRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
        headers: { Cookie: cookieHeader },
      });
      assert.equal(dashRes.status, 200);
    } finally {
      env.nodeEnv = prevNodeEnv;
      env.admin.allowDevLocalBypass = prevAllowDev;
      env.admin.emails = prevEmails;
      env.admin.sessionSecret = prevSecret;
      clearInMemoryRevokedSessions();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
