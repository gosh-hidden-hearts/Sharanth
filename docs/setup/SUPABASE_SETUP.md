# Supabase PostgreSQL & RLS Setup Guide

## 1. Create Supabase Project
Create a project on Supabase (Free tier includes 500 MB PostgreSQL storage and Realtime support).

## 2. Enable Firebase Third-Party Authentication (Recommended for Realtime + RLS)
To ensure Supabase Realtime and PostgreSQL Row Level Security validate Firebase ID tokens directly:
1. Open **Supabase Dashboard -> Authentication -> Third-Party Auth** (or Providers).
2. Add **Firebase Auth** and enter your **Firebase Project ID**.
3. Our Express backend automatically attaches the Firebase custom claim `{ "role": "authenticated", "couple_member": true }` via `firebase-admin` when an allowlisted verified partner hits `/api/auth/session` (no paid Firebase Cloud Functions required).

## 3. Apply Database Schema, Migrations & Policies
Run the SQL files in order inside the Supabase SQL Editor (or via `psql` / Supabase CLI):
1. `database/migrations/001_initial_schema.sql`
2. `database/migrations/002_rls_policies.sql`
3. `database/migrations/003_seed_defaults.sql`
4. `database/migrations/004_realtime_and_security_hardening.sql`

To verify RLS and zero anonymous grants, execute `database/policies/verify_rls.sql` or hit the authenticated endpoint `GET /api/db/status`.

## 4. Populate Partner Profiles
Update the seeded placeholder emails/display names in `users` and `couple_settings` (or call `POST /api/auth/bootstrap-profile` once authenticated) so each Firebase `uid` maps cleanly to `partner_1` or `partner_2`.

## 5. Configure Environment Variables
- Frontend `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Backend `backend/.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

> Never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code.
