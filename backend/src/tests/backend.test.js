import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { signMediaToken, verifyMediaToken } from '../utils/mediaToken.js';
import { redactObject } from '../utils/logger.js';
import { createRequireAuthorizedCouple, isAuthorizedCoupleUser } from '../middleware/authMiddleware.js';
import {
  resolvePartnerRole,
  revokeUserRefreshTokens,
  syncSupabaseAuthenticatedClaim,
} from '../services/auth/authService.js';
import { getMegaFolderPaths } from '../config/megaConfig.js';
import { createApp } from '../app.js';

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
        '/api/mega/status',
        '/api/couple',
        '/api/quotes/daily',
        '/api/memories/highlights',
      ]) {
        const res = await fetch(`http://127.0.0.1:${port}${route}`);
        assert.equal(res.status, 401);
      }

      const logoutRes = await fetch(`http://127.0.0.1:${port}/api/auth/logout`, { method: 'POST' });
      assert.equal(logoutRes.status, 401);
    } finally {
      server.close();
    }
  });
});
