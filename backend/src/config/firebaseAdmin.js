import fs from 'node:fs';
import admin from 'firebase-admin';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

const PLACEHOLDERS = ['your-project-id', 'YOUR_PRIVATE_KEY_HERE', 'xxxxx@'];

export function isFirebaseAdminConfigured() {
  if (env.firebase.serviceAccountPath && fs.existsSync(env.firebase.serviceAccountPath)) {
    return true;
  }
  const { projectId, clientEmail, privateKey } = env.firebase;
  if (!projectId || !clientEmail || !privateKey) return false;
  return !PLACEHOLDERS.some(
    (p) => projectId.includes(p) || clientEmail.includes(p) || privateKey.includes(p)
  );
}

let firebaseApp = null;

export function getFirebaseAdminAuth() {
  if (!isFirebaseAdminConfigured()) return null;

  if (!firebaseApp) {
    if (admin.apps.length > 0) {
      firebaseApp = admin.apps[0];
    } else if (env.firebase.serviceAccountPath && fs.existsSync(env.firebase.serviceAccountPath)) {
      const raw = JSON.parse(fs.readFileSync(env.firebase.serviceAccountPath, 'utf8'));
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(raw),
      });
    } else {
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert({
          projectId: env.firebase.projectId,
          clientEmail: env.firebase.clientEmail,
          privateKey: env.firebase.privateKey,
        }),
      });
    }
    logger.info('Firebase Admin SDK initialized');
  }

  return admin.auth(firebaseApp);
}
