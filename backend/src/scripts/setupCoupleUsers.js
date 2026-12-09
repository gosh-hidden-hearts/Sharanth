/**
 * Read-only Firebase -> Supabase sync script for manually created & verified couple accounts.
 * Does NOT create users in Firebase and does NOT bypass email verification.
 */
import { env } from '../config/env.js';
import { getFirebaseAdminAuth } from '../config/firebaseAdmin.js';
import { bootstrapCoupleProfile, syncSupabaseAuthenticatedClaim } from '../services/auth/authService.js';

async function main() {
  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) {
    console.error('Firebase Admin SDK is not configured. Fill FIREBASE_* in backend/.env first.');
    process.exit(1);
  }

  if (env.allowedUserEmails.length !== 2) {
    console.error('ALLOWED_USER_EMAILS must contain exactly 2 comma-separated couple emails.');
    process.exit(1);
  }

  for (let idx = 0; idx < env.allowedUserEmails.length; idx += 1) {
    const email = env.allowedUserEmails[idx];
    const defaultName = idx === 0 ? 'Partner One' : 'Partner Two';

    let userRecord;
    try {
      userRecord = await adminAuth.getUserByEmail(email);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        console.warn(`Pending manual creation in Firebase Console: ${email}`);
        continue;
      }
      throw err;
    }

    if (!userRecord.emailVerified) {
      console.warn(`Account exists but email is not verified yet for ${email}; skipping sync.`);
      continue;
    }

    await syncSupabaseAuthenticatedClaim(userRecord.uid, userRecord.customClaims || {}, adminAuth);
    const synced = await bootstrapCoupleProfile({
      uid: userRecord.uid,
      email,
      displayName: userRecord.displayName || defaultName,
    });
    console.log(
      synced.configured
        ? `Synced verified user ${email} (uid=${userRecord.uid}) to Supabase`
        : `Verified user ${email} (uid=${userRecord.uid}) ready; Supabase service_role pending.`
    );
  }
}

main().catch((err) => {
  console.error('Sync failed:', err.message);
  process.exit(1);
});
