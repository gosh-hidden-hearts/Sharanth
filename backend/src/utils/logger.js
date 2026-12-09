const SENSITIVE_KEYS = new Set([
  'password',
  'megapassword',
  'privatekey',
  'servicerolekey',
  'authorization',
  'token',
  'secondfactorcode',
  'encrypted_payload',
  'secret',
]);

export function redactObject(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redactObject);

  return Object.entries(value).reduce((acc, [key, val]) => {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      acc[key] = '[REDACTED]';
    } else if (val && typeof val === 'object') {
      acc[key] = redactObject(val);
    } else {
      acc[key] = val;
    }
    return acc;
  }, {});
}

export const logger = {
  info(message, meta) {
    console.info(`[INFO] ${message}`, meta ? JSON.stringify(redactObject(meta)) : '');
  },
  warn(message, meta) {
    console.warn(`[WARN] ${message}`, meta ? JSON.stringify(redactObject(meta)) : '');
  },
  error(message, meta) {
    console.error(`[ERROR] ${message}`, meta ? JSON.stringify(redactObject(meta)) : '');
  },
};
