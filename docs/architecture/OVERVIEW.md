# Architecture & Extensible Module System

## Design Philosophy

`US — Our Private Universe` is structured as a modular, long-term platform rather than a single-purpose demo. Every major domain lives inside an isolated module under `src/modules/<module-name>/` with matching backend services under `backend/src/services/<module-name>/`.

## Frontend Module Registry (`src/app/moduleRegistry.js`)

Navigation, route registration, and home quick-access cards consume the central `MODULE_REGISTRY` instead of hardcoding pages across multiple layout components.

Each module manifest follows this contract:

```js
{
  id: 'memories',
  name: 'Memories',
  route: '/memories',
  icon: 'Images',
  description: 'Shared albums, photos, videos and timeline moments.',
  navGroup: 'primary',
  showOnHome: true,
  order: 2,
  enabledByDefault: true,
  component: () => import('../modules/memories/index.jsx'),
}
```

### Adding a Future Module

1. Create `src/modules/<new-module>/` containing:
   - `index.jsx` (module entry component & sub-routes)
   - `components/`
   - `services/`
   - `styles/`
   - `config/moduleManifest.js`
2. Export and register the manifest in `src/app/moduleRegistry.js`.
3. Add a matching route/service folder under `backend/src/routes/` and `backend/src/services/` if backend APIs are required.
4. Add an ordered SQL migration in `database/migrations/` and matching RLS policies in `database/policies/` if new tables are introduced.
5. Optionally insert a row into `app_modules` to control visibility and feature flags dynamically.

## Security Boundary

- **Browser (`src/`):** Holds only public Firebase web config, Supabase URL + anon/publishable key, and client-side Web Crypto keys (in memory while Safety Locker is unlocked).
- **API Server (`backend/`):** Verifies Firebase ID tokens, enforces the 2-user allowlist and `email_verified` flag, accesses Supabase via `service_role`, and manages the encrypted MEGA Cloud connection.
- **Database (`database/`):** Enforces PostgreSQL Row Level Security with zero `anon` privileges.
