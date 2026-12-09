const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const DEFAULT_KDF_PARAMS = {
  algorithm: 'PBKDF2',
  hash: 'SHA-256',
  iterations: 310000,
};

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getSubtleCrypto() {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error('Web Crypto API (AES-256-GCM) is unavailable in this environment.');
  }
  return cryptoObj;
}

export async function deriveVaultAesKey(passphrase, saltBytes, iterations = DEFAULT_KDF_PARAMS.iterations) {
  const { subtle } = getSubtleCrypto();
  const baseKey = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultPayload(plainObject, passphrase) {
  if (!passphrase || passphrase.length < 6) {
    throw new Error('Vault passphrase must be at least 6 characters.');
  }
  const cryptoObj = getSubtleCrypto();
  const salt = cryptoObj.getRandomValues(new Uint8Array(16));
  const iv = cryptoObj.getRandomValues(new Uint8Array(12));
  const key = await deriveVaultAesKey(passphrase, salt, DEFAULT_KDF_PARAMS.iterations);

  const plaintextBytes = encoder.encode(JSON.stringify(plainObject));
  const ciphertextBuffer = await cryptoObj.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintextBytes
  );

  return {
    encrypted_payload: bytesToBase64(new Uint8Array(ciphertextBuffer)),
    iv: bytesToBase64(iv),
    kdf_salt: bytesToBase64(salt),
    kdf_params: { ...DEFAULT_KDF_PARAMS },
    encryption_version: 'aes-256-gcm-v1',
  };
}

export async function decryptVaultPayload(record, passphrase) {
  if (!passphrase) {
    throw new Error('Passphrase required to decrypt vault record.');
  }
  const cryptoObj = getSubtleCrypto();
  const salt = base64ToBytes(record.kdf_salt);
  const iv = base64ToBytes(record.iv);
  const ciphertext = base64ToBytes(record.encrypted_payload);
  const iterations = record.kdf_params?.iterations || DEFAULT_KDF_PARAMS.iterations;

  const key = await deriveVaultAesKey(passphrase, salt, iterations);
  const decryptedBuffer = await cryptoObj.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );

  return JSON.parse(decoder.decode(decryptedBuffer));
}
