# Backend REST API Overview

All `/api/*` endpoints (except `/api/health`) require:
- `Authorization: Bearer <firebase-id-token>`
- Verified email (`email_verified === true`)
- Membership in the server-side two-user allowlist

## Planned & Scaffolded Endpoints

| Prefix | Purpose |
| :--- | :--- |
| `GET /api/health` | Service readiness & non-sensitive integration status |
| `GET /api/db/status` | Verifies Supabase schema readiness across all 12 tables |
| `GET /api/auth/session` | Verifies token, syncs Firebase `authenticated` claim, auto-links & returns profile |
| `POST /api/auth/bootstrap-profile` | Links verified Firebase UID & email to partner profile row |
| `POST /api/auth/logout` | Revokes Firebase refresh tokens & logs logout audit event |
| `GET /api/auth/audit-logs` | Reads redacted authentication & security activity logs |
| `GET /api/modules` | Returns enabled application modules from registry / DB |
| `PATCH /api/modules/:id` | Enables or disables an application module in `app_modules` |
| `GET /api/couple` | Reads & updates shared couple settings & relationship metadata |
| `GET /api/mega/status` | Reports real MEGA connection state (never leaks credentials) |
| `POST /api/mega/connect` | Connects / verifies backend MEGA `Storage` session |
| `POST /api/mega/disconnect` | Clears active MEGA session from backend memory |
| `POST /api/mega/folders/bootstrap` | Ensures `MEGA/PERSONAL/*` & `MEGA/SHARED/*` hierarchy exists |
| `GET /api/mega/files` | Lists folders, photos, and videos in MEGA with pagination/search |
| `POST /api/mega/upload` | Uploads image/video stream to MEGA & records metadata in Supabase |
| `GET /api/mega/media-token/:nodeId` | Issues short-lived signed stream token for authorized viewer |
| `GET /api/mega/stream/:nodeId` | Authenticated / token-verified streaming proxy (`206` range support) |
| `DELETE /api/mega/files/:nodeId` | Deletes file from MEGA (Rubbish Bin by default) |
| `GET/POST/DELETE /api/memories/*` | Albums, memories, timeline & metadata |
| `GET/POST/PATCH/DELETE /api/vault/*` | Owner-only encrypted AES-256-GCM records |
| `GET/POST/PATCH/DELETE /api/chat/*` | Message history, receipts & MEGA attachments |
| `GET/POST/PATCH/DELETE /api/quotes/*` | Daily love quotes & custom romantic quotes |
