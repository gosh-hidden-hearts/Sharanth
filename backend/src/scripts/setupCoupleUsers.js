/**
 * Local CLI script to provision or verify the two authorized couple accounts
 * in Firebase Authentication and sync Supabase partner rows.
 *
 * Never hardcode passwords in this file. Passwords are read at runtime from
 * interactive stdin or the transient SETUP_INITIAL_PASSWORD environment variable.
 */
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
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

  const rl = readline.createInterface({ input, output });
  try {
    for (let idx = 0; idx < env.allowedUserEmails.length; idx += 1) {
      const email = env.allowedUserEmails[idx];
      const defaultName = idx === 0 ? 'Partner One' : 'Partner Two';
      let userRecord = null;

      try {
        userRecord = await adminAuth.getUserByEmail(email);
        console.log(`Found existing Firebase user for ${email} (uid=${userRecord.uid})`);
      } catch (err) {
        if (err.code !== 'auth/user-not-found') throw err;
        const password =
          process.env.SETUP_INITIAL_PASSWORD ||
          (await rl.question(`Enter initial password (>= 8 chars) for ${email}: `));

        if (!password || password.length < 8) {
          throw new Error(`Password for ${email} must be at least 8 characters.`);
        }

        const displayName =
          (await rl.question(`Display name for ${email} [${defaultName}]: `)).trim() || defaultName;

        userRecord = await adminAuth.createUser({
          email,
          password,
          displayName,
          emailVerified: true,
        });
        console.log(`Created verified Firebase user for ${email} (uid=${userRecord.uid})`);
      }

      if (!userRecord.emailVerified) {
        await adminAuth.updateUser(userRecord.uid, { emailVerified: true });
        console.log(`Marked ${email} as emailVerified=true`);
      }

      await syncSupabaseAuthenticatedClaim(userRecord.uid, userRecord.customClaims || {}, adminAuth);
      const synced = await bootstrapCoupleProfile({
        uid: userRecord.uid,
        email,
        displayName: userRecord.displayName || defaultName,
      });
      console.log(
        synced.configured
          ? `Synced Supabase users row for ${email}`
          : 'Supabase service_role not configured yet; skipped DB sync.'
      );
    }
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error('Setup failed:', err.message);
  process.exit(1);
});
