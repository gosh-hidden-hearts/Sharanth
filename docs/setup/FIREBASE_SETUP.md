# Firebase Authentication Setup Guide

## 1. Create Firebase Project
1. Open the Firebase Console and create a project (Free Spark plan is sufficient for Email/Password Authentication).
2. Enable **Authentication** -> **Sign-in method** -> **Email/Password**.
3. Do **not** enable public self-registration in your app or Google/anonymous providers unless explicitly intended.

## 2. Create Only the Two Authorized Accounts
1. In **Firebase Console -> Authentication -> Users**, manually add the two authorized partner accounts.
2. Ensure both users verify their email addresses (`email_verified = true` is strictly enforced and never bypassed).
3. Optional after manual creation and verification: run `cd backend && npm run setup:users` to sync existing verified users into Supabase without creating users via Admin SDK.

## 3. Configure Frontend Environment (`.env`)
From **Project Settings -> Your apps (Web app)**, populate:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_ALLOWED_USER_EMAILS=partner1@example.com,partner2@example.com`

## 4. Configure Backend Admin SDK (`backend/.env`)
From **Project Settings -> Service accounts -> Generate new private key**, either:
- Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in `backend/.env`, **OR**
- Save the downloaded JSON outside version control and set `FIREBASE_SERVICE_ACCOUNT_PATH` (ensure it matches `*firebase-adminsdk*.json` or `service-account*.json` so `.gitignore` excludes it).

Set the strict server-side allowlist:
- `ALLOWED_USER_EMAILS=partner1@example.com,partner2@example.com`
- Optional after creating users: `ALLOWED_USER_UIDS=uid1,uid2`
