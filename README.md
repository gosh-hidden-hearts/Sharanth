# US — Our Private Universe

A private, production-oriented digital memory wallet, personal MEGA Cloud browser, encrypted Safety Locker, private 1:1 messaging hub, and romantic diary built exclusively for two authorized users.

> **Project Status:** Phase 2 — Modular project foundation, extensible module registry, Firebase/Supabase/MEGA integration scaffolding, and initial SQL migrations.

---

## Core Modules

| Module | Route | Purpose |
| :--- | :--- | :--- |
| **Home** | `/` | Couple dashboard, quick access cards, memory highlights, daily love quote |
| **Safety Locker** | `/safety-locker` | Client-side AES-256-GCM encrypted notes & password vault with auto-lock |
| **Memories** | `/memories` | Albums, categories, timeline, photo/video lightbox, MEGA-backed uploads |
| **MEGA Cloud** | `/mega-cloud` | Real MEGA (`mega.nz`) folder navigation, authenticated previews, uploads |
| **Private Chat** | `/private-chat` | Real-time 1:1 messaging, typing indicators, read receipts, MEGA sharing |
| **Quotes** | `/quotes` | Daily love quotes, categories, favourites, personalized messages |

---

## Technology Stack

- **Frontend:** React, Vite, React Router, Lucide React, CSS3 (mobile-first dark luxury theme)
- **Backend:** Node.js, Express, `firebase-admin`, `@supabase/supabase-js`, `megajs`, `sharp`, `multer`, `zod`
- **Python Utilities:** Optional Python media/EXIF/sanitization helper service (`python-services/`)
- **Authentication:** Firebase Authentication (Email/Password + Email Verification, no public registration, strict 2-user allowlist)
- **Database & Realtime:** Supabase PostgreSQL with Row Level Security (RLS) + Firebase Third-Party Auth
- **Cloud Storage:** Real MEGA Cloud (`megajs`) strictly accessed via backend endpoints

---

## Repository Structure

```text
Sharanth/
├── index.html
├── package.json              # React + Vite frontend
├── vite.config.js
├── .env.example              # Frontend environment template
├── .gitignore
├── src/
│   ├── app/                  # App shell, router, extensible moduleRegistry.js
│   ├── components/           # Shared UI components
│   ├── layouts/              # Responsive navigation layout
│   ├── pages/                # Login & system pages
│   ├── modules/              # Independent feature modules
│   ├── services/             # firebase/, supabase/, mega/, api/
│   ├── hooks/
│   ├── context/
│   ├── utils/
│   ├── config/
│   └── styles/
├── backend/
│   ├── package.json          # Node.js + Express backend
│   ├── .env.example          # Backend environment template
│   └── src/
│       ├── config/
│       ├── middleware/       # Firebase ID token verification & allowlist
│       ├── routes/
│       ├── controllers/
│       ├── services/         # mega/, auth/, memories/, chat/, vault/
│       └── utils/
├── python-services/
│   └── utilities/            # Optional Python media & maintenance utilities
├── database/
│   ├── schema/               # Canonical PostgreSQL schema
│   ├── migrations/           # Ordered SQL migrations
│   └── policies/             # Row Level Security (RLS) policies
└── docs/
    ├── architecture/
    ├── api/
    └── setup/
```

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js `>= 20` (tested on `v24.15.0`)
- npm `>= 10`
- Python `>= 3.11` (optional utilities, tested on `3.14.4`)
- Git

### 2. Configure Environment Variables
Never commit `.env` files or credentials to Git.

```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

Fill in the credentials using the setup guides in [`docs/setup/`](./docs/setup/):
- [Firebase Setup Guide](./docs/setup/FIREBASE_SETUP.md)
- [Supabase Setup & RLS Guide](./docs/setup/SUPABASE_SETUP.md)
- [MEGA Cloud Integration Guide](./docs/setup/MEGA_SETUP.md)

### 3. Install Dependencies

Frontend:
```bash
npm install
```

Backend:
```bash
cd backend
npm install
```

### 4. Run Locally

Terminal 1 (Backend):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend):
```bash
npm run dev
```

### 5. Run Verification Checks

Frontend build & tests:
```bash
npm test
npm run build
```

Backend tests:
```bash
cd backend
npm test
```

---

## Security Principles

1. **Two-User Allowlist:** Only two configured emails/UIDs are permitted. Public sign-up is disabled in both UI and backend middleware.
2. **Backend-Only Secrets:** MEGA credentials, Supabase `service_role` keys, and Firebase Admin credentials stay strictly in backend environment variables.
3. **No Public MEGA URLs:** Media files are streamed or previewed exclusively through authenticated backend endpoints with short-lived HMAC-signed access tokens.
4. **Client-Side Safety Locker Encryption:** Vault entries are encrypted in the browser with AES-256-GCM before transmission.
5. **Redacted Logging:** Sensitive payloads, passwords, tokens, and MEGA secrets are never logged.

---

## Documentation Index

- [Architecture & Module Extension Guide](./docs/architecture/OVERVIEW.md)
- [API Overview](./docs/api/API_OVERVIEW.md)
- [Firebase Configuration Guide](./docs/setup/FIREBASE_SETUP.md)
- [Supabase & RLS Guide](./docs/setup/SUPABASE_SETUP.md)
- [MEGA Integration Guide](./docs/setup/MEGA_SETUP.md)
- [Deployment & Free-Tier Limits Guide](./docs/setup/DEPLOYMENT_GUIDE.md)
