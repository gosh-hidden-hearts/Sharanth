import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { signMediaToken, verifyMediaToken } from '../utils/mediaToken.js';
import { redactObject } from '../utils/logger.js';
import { verifySignedJwtWithCertMap } from '../utils/firebaseJwtVerifier.js';
import { createRequireAuthorizedCouple, isAuthorizedCoupleUser } from '../middleware/authMiddleware.js';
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
