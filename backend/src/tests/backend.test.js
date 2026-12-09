import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { signMediaToken, verifyMediaToken } from '../utils/mediaToken.js';
import { redactObject } from '../utils/logger.js';
import { isAuthorizedCoupleUser } from '../middleware/authMiddleware.js';
import { getMegaFolderPaths } from '../config/megaConfig.js';
import { createApp } from '../app.js';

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

describe('two-user allowlist authorization', () => {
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
});

describe('MEGA folder map & Express app health', () => {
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

      const protectedRes = await fetch(`http://127.0.0.1:${port}/api/mega/status`);
      assert.equal(protectedRes.status, 401);

      const coupleRes = await fetch(`http://127.0.0.1:${port}/api/couple`);
      assert.equal(coupleRes.status, 401);

      const dailyQuoteRes = await fetch(`http://127.0.0.1:${port}/api/quotes/daily`);
      assert.equal(dailyQuoteRes.status, 401);

      const highlightsRes = await fetch(`http://127.0.0.1:${port}/api/memories/highlights`);
      assert.equal(highlightsRes.status, 401);
    } finally {
      server.close();
    }
  });
});
