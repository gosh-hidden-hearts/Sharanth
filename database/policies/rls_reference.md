# Row Level Security (RLS) Design Reference

## Zero Public / Anonymous Access
`002_rls_policies.sql` revokes all privileges from the `anon` role across all tables and enables RLS on all 12 tables.

## Couple Member Verification
`public.current_couple_user_id()` resolves `(auth.jwt() ->> 'sub')` (the verified Firebase UID from Supabase Third-Party Auth) against active rows in `public.users`.

## Vault Owner Isolation
`safety_vault_records` enforces:
```sql
USING (owner_id = public.current_couple_user_id())
WITH CHECK (owner_id = public.current_couple_user_id())
```
Neither partner can read, modify, or delete the other partner's Safety Locker records, and the database only ever stores client-side AES-256-GCM ciphertext (`encrypted_payload`, `iv`, `kdf_salt`, `kdf_params`).
