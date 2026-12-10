const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL;

function isPrivateLanOrLocalHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.endsWith('.local') ||
    /^(10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168\.\d{1,3})\.\d{1,3}$/.test(hostname)
  );
}

export function resolveApiBaseUrl(
  explicitUrl = configuredApiBaseUrl,
  loc = typeof window !== 'undefined' ? window.location : null
) {
  if (explicitUrl) return String(explicitUrl).replace(/\/$/, '');

  if (loc?.hostname && loc.protocol === 'http:' && isPrivateLanOrLocalHost(loc.hostname)) {
    return `http://${loc.hostname}:4001/api`;
  }

  return 'http://localhost:4001/api';
}

export const appConfig = {
  appName: import.meta.env.VITE_APP_NAME || 'US — Our Private Universe',
  appVersion: import.meta.env.VITE_APP_VERSION || '0.2.0',
  apiBaseUrl: resolveApiBaseUrl(),
  allowedEmails: (import.meta.env.VITE_ALLOWED_USER_EMAILS || 'partner1@example.com,partner2@example.com')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 2),
  partners: {
    partner1Name: import.meta.env.VITE_PARTNER_1_NAME || 'Partner One',
    partner2Name: import.meta.env.VITE_PARTNER_2_NAME || 'Partner Two',
  },
};

export function isEmailAllowlistedClient(email, allowedList = appConfig.allowedEmails) {
  if (!email) return false;
  const normalized = String(email).trim().toLowerCase();
  return Array.isArray(allowedList) && allowedList.includes(normalized);
}
