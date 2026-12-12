import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

function parseCsvList(value, { lowercase = false, maxItems = Infinity } = {}) {
  return String(value || '')
    .split(',')
    .map((item) => (lowercase ? item.trim().toLowerCase() : item.trim()))
    .filter(Boolean)
    .slice(0, maxItems);
}

function toHttpsOrigin(hostOrUrl) {
  const trimmed = String(hostOrUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function buildCorsOrigins(envSource = process.env) {
  const configuredCors = parseCsvList(envSource.CORS_ORIGIN || 'http://localhost:5173');
  const nodeEnv = envSource.NODE_ENV || 'development';
  const devCorsExtras =
    nodeEnv === 'development' ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : [];
  const vercelOrigins = [
    envSource.VERCEL_URL,
    envSource.VERCEL_BRANCH_URL,
    envSource.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .map(toHttpsOrigin)
    .filter(Boolean);

  return Array.from(new Set([...configuredCors, ...devCorsExtras, ...vercelOrigins]));
}

const fallbackSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4001),
  corsOrigins: buildCorsOrigins(process.env),
  allowedUserEmails: parseCsvList(process.env.ALLOWED_USER_EMAILS, { lowercase: true, maxItems: 2 }),
  allowedUserUids: parseCsvList(process.env.ALLOWED_USER_UIDS, { maxItems: 2 }),
  mediaTokenSecret: process.env.MEDIA_TOKEN_SECRET || fallbackSecret,
  mediaTokenTtlSeconds: Number(process.env.MEDIA_TOKEN_TTL_SECONDS || 300),
  admin: {
    emails: parseCsvList(
      process.env.ADMIN_EMAILS || 'prasanthgokul736@gmail.com,sharanyasiva4@gmail.com',
      { lowercase: true, maxItems: 2 }
    ),
    sharedPassword: process.env.ADMIN_SHARED_PASSWORD || '',
    sessionSecret:
      process.env.ADMIN_SESSION_SECRET ||
      process.env.MEDIA_TOKEN_SECRET ||
      fallbackSecret,
    sessionTtlSeconds: Number(process.env.ADMIN_SESSION_TTL_SECONDS || 12 * 60 * 60),
    cookieName: process.env.ADMIN_SESSION_COOKIE_NAME || 'us_admin_session',
    loginRateLimitWindowMs: Number(process.env.ADMIN_LOGIN_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
    loginRateLimitMaxAttempts: Number(process.env.ADMIN_LOGIN_RATE_LIMIT_MAX_ATTEMPTS || 20),
    allowDevLocalBypass:
      (process.env.NODE_ENV || 'development') === 'development' &&
      !process.env.VERCEL &&
      !process.env.VERCEL_ENV &&
      process.env.ALLOW_LOCAL_DEV_AUTO_LOGIN !== 'false',
  },
  maxUploadBytes: Number(process.env.MAX_UPLOAD_FILE_SIZE_MB || 50) * 1024 * 1024,
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120),
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '',
  },
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },
  mega: {
    email: process.env.MEGA_EMAIL || '',
    password: process.env.MEGA_PASSWORD || '',
    secondFactorCode: process.env.MEGA_SECOND_FACTOR_CODE || '',
    rootFolder: process.env.MEGA_ROOT_FOLDER || 'MEGA',
    folders: {
      personalUser1: process.env.MEGA_PERSONAL_USER1_FOLDER || 'PERSONAL/USER_1',
      personalUser2: process.env.MEGA_PERSONAL_USER2_FOLDER || 'PERSONAL/USER_2',
      sharedMemories: process.env.MEGA_SHARED_MEMORIES_FOLDER || 'SHARED/MEMORIES',
      sharedPhotos: process.env.MEGA_SHARED_PHOTOS_FOLDER || 'SHARED/PHOTOS',
      sharedVideos: process.env.MEGA_SHARED_VIDEOS_FOLDER || 'SHARED/VIDEOS',
      sharedSpecialDays: process.env.MEGA_SHARED_SPECIAL_DAYS_FOLDER || 'SHARED/SPECIAL_DAYS',
      sharedChat: process.env.MEGA_SHARED_CHAT_FOLDER || 'SHARED/CHAT',
    },
  },
};
