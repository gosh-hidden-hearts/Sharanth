export const appConfig = {
  appName: import.meta.env.VITE_APP_NAME || 'US — Our Private Universe',
  appVersion: import.meta.env.VITE_APP_VERSION || '0.2.0',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4001/api',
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
