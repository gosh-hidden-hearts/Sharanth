const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const isVercelRuntimeBuild = import.meta.env.VITE_VERCEL_BUILD === '1';

function isPrivateLanOrLocalHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.endsWith('.local') ||
    /^(10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168\.\d{1,3})\.\d{1,3}$/.test(hostname)
  );
}

export function isLocalhostUrl(url = '') {
  try {
    const parsed = new URL(url);
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export function resolveApiBaseUrl(
  explicitUrl = configuredApiBaseUrl,
  loc = typeof window !== 'undefined' ? window.location : null,
  isProd = Boolean(import.meta.env.PROD),
  isVercelBuild = isVercelRuntimeBuild
) {
  const cleaned = String(explicitUrl || '').trim().replace(/\/$/, '');
  if (cleaned) {
    if (isLocalhostUrl(cleaned) && (isProd || isVercelBuild)) {
      return isVercelBuild ? '/api' : '';
    }
    return cleaned;
  }

  if (isVercelBuild) {
    return '/api';
  }

  if (!isProd && loc?.hostname && loc.protocol === 'http:' && isPrivateLanOrLocalHost(loc.hostname)) {
    return `http://${loc.hostname}:4001/api`;
  }

  return isProd ? '' : 'http://localhost:4001/api';
}

const resolvedApiBaseUrl = resolveApiBaseUrl();

export const appConfig = {
  appName: import.meta.env.VITE_APP_NAME || 'US — Our Private Universe',
  appVersion: import.meta.env.VITE_APP_VERSION || '0.2.0',
  apiBaseUrl: resolvedApiBaseUrl,
  isBackendConfigured: Boolean(resolvedApiBaseUrl),
  allowedEmails: (import.meta.env.VITE_ALLOWED_USER_EMAILS || 'partner1@example.com,partner2@example.com')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 2),
  adminEmails: (
    import.meta.env.VITE_ADMIN_EMAILS ||
    import.meta.env.VITE_ALLOWED_USER_EMAILS ||
    'prasanthgokul736@gmail.com,sharanyasiva4@gmail.com'
  )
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

export function isAdminEmailClient(email, adminList = appConfig.adminEmails) {
  if (!email) return false;
  const normalized = String(email).trim().toLowerCase();
  return Array.isArray(adminList) && adminList.includes(normalized);
}

export function isLocalDevAuthBypass({
  isDev = Boolean(import.meta.env.DEV),
  isProd = Boolean(import.meta.env.PROD),
  mode = import.meta.env.MODE,
  isVercelBuild = isVercelRuntimeBuild,
  loc = typeof window !== 'undefined' ? window.location : null,
  hasManualSignOut = typeof window !== 'undefined' &&
    window.sessionStorage?.getItem('us_dev_manual_login') === '1',
} = {}) {
  if (!isDev || isProd || mode === 'test' || isVercelBuild || hasManualSignOut) {
    return false;
  }
  const hostname = String(loc?.hostname || '').toLowerCase();
  return Boolean(hostname && isPrivateLanOrLocalHost(hostname));
}
