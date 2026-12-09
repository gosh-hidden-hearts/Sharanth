import { describe, expect, it } from 'vitest';
import { decryptVaultPayload, encryptVaultPayload } from './services/vaultCrypto.js';

describe('Safety Locker AES-256-GCM client-side encryption', () => {
  it('encrypts sensitive fields into opaque ciphertext and decrypts with matching passphrase', async () => {
    const secretRecord = {
      title: 'Private Bank PIN',
      username: 'gokul',
      password: 'ultra-secret-password-999',
      notes: 'Keep safe',
    };

    const encrypted = await encryptVaultPayload(secretRecord, 'my-strong-locker-key');
    expect(encrypted.encryption_version).toBe('aes-256-gcm-v1');
    expect(encrypted.encrypted_payload).not.toContain('ultra-secret-password-999');
    expect(encrypted.encrypted_payload).not.toContain('Private Bank PIN');
    expect(encrypted.iv).toBeTruthy();
    expect(encrypted.kdf_salt).toBeTruthy();

    const decrypted = await decryptVaultPayload(encrypted, 'my-strong-locker-key');
    expect(decrypted).toEqual(secretRecord);
  });

  it('rejects wrong passphrase and short passphrases', async () => {
    await expect(encryptVaultPayload({ title: 'Test' }, '123')).rejects.toThrow(/at least 6/);
    const encrypted = await encryptVaultPayload({ title: 'Secret' }, 'correct-passphrase');
    await expect(decryptVaultPayload(encrypted, 'wrong-passphrase')).rejects.toThrow();
  });
});
