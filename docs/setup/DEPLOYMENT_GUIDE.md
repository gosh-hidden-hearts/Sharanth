# Deployment & Free-Tier Guide

Frontend and backend deployments are intentionally separated so static SPA hosting does not constrain stateful MEGA Cloud streaming.

## 1. Frontend Hosting (Free-Tier Compatible)
### Option A: GitHub Pages (Configured for `https://gosh-hidden-hearts.github.io/Sharanth/`)
- Vite is configured with `base: '/Sharanth/'` in `vite.config.js` and basename handling in `src/app/router.jsx`.
- Client-side route refreshes and deep links are supported via `public/404.html` and the restore script in `index.html`.
- `.github/workflows/deploy.yml` installs dependencies with `npm ci`, builds into `dist/` with `npm run build`, and deploys **only** `./dist` using `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3`, and `actions/deploy-pages@v4`.
- Required one-time GitHub setup before pushing:
  1. In GitHub **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions** (not "Deploy from a branch").
  2. In GitHub **Settings → Secrets and variables → Actions**, add public frontend **Variables** (`VITE_API_BASE_URL`, `VITE_ALLOWED_USER_EMAILS`, `VITE_PARTNER_1_NAME`, `VITE_PARTNER_2_NAME`, `VITE_FIREBASE_*`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Never store `FIREBASE_PRIVATE_KEY`, `MEGA_EMAIL`, `MEGA_PASSWORD`, or `SUPABASE_SERVICE_ROLE_KEY` in frontend variables.
  3. Add `gosh-hidden-hearts.github.io` under **Firebase Console → Authentication → Settings → Authorized domains**.
  4. Set `CORS_ORIGIN=https://gosh-hidden-hearts.github.io` (plus localhost for dev) on your deployed backend.

### Option B: Vercel / Netlify / Cloudflare Pages
If deploying to a root domain (`/`), set `base: '/'` in `vite.config.js` or deploy to:
- **Vercel**, **Netlify**, or **Cloudflare Pages**
- Configure SPA fallback routing (`/* -> /index.html`)
- Add `VITE_*` environment variables in the platform dashboard and set `VITE_API_BASE_URL` to your HTTPS backend URL.

## 2. Backend Hosting (Persistent Node.js Server)
Deploy `backend/` (`npm start`) to a persistent Node.js host:
- **Render**, **Railway**, **Fly.io**, or a small VPS
- **Avoid serverless-only functions** (like Vercel Functions / AWS Lambda) for the Express backend because `megajs` maintains an authenticated session tree in memory and streams multi-megabyte media/video payloads.

## 3. Free-Tier Limitations & Trade-Offs to Expect

| Service | Free Tier Capability | Known Limitations |
| :--- | :--- | :--- |
| **Firebase Auth (Spark)** | Email/Password auth & verification free | Admin custom claims are set from our Express backend (avoids Blaze requirement for Cloud Functions) |
| **Supabase Free** | 500 MB PostgreSQL, Realtime, RLS | Pauses after 7 days of inactivity; 2 GB egress; concurrent Realtime connection limits |
| **Render Free Web Service** | Free HTTPS Node.js hosting | Spins down after 15 min idle (30–60s cold start); 512 MB RAM requires streaming uploads carefully |
| **MEGA Free Account** | Free encrypted storage (~20 GB base) | Subject to MEGA daily/IP transfer quota limits; heavy video streaming may trigger temporary bandwidth throttling |
