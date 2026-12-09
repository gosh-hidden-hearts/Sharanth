# Deployment & Free-Tier Guide

Frontend and backend deployments are intentionally separated so static SPA hosting does not constrain stateful MEGA Cloud streaming.

## 1. Frontend Hosting (Free-Tier Compatible)
Deploy the root Vite app (`npm run build` -> `dist/`) to:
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
