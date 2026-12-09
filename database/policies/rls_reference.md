# Row Level Security (RLS) Design Reference

## Zero Public / Anonymous Access
`002_rls_policies.sql` revokes all privileges from the `anon` role across all tables and enables RLS on all 12 tables.

## Couple Member & Email Verification Enforcement
`004_realtime_and_security_hardening.sql` strengthens `public.current_couple_user_id()` and `public.is_couple_member()` to verify:
- `(auth.jwt() ->> 'sub')` matches an active row in `public.users` (`is_active = TRUE`)
- `(auth.jwt() ->> 'email_verified')::boolean` is `TRUE`

## Chat Message Integrity Guard
`trg_guard_chat_message_update` prevents one partner from editing another partner's sent message body during read-receipt (`read_at`) updates.

## Vault Owner Isolation
`safety_vault_records` enforces:
```sql
USING (owner_id = public.current_couple_user_id())
WITH CHECK (owner_id = public.current_couple_user_id())
```
Neither partner can read, modify, or delete the other partner's Safety Locker records, and the database only ever stores client-side AES-256-GCM ciphertext (`encrypted_payload`, `iv`, `kdf_salt`, `kdf_params`).

## Auditing RLS State
Run `database/policies/verify_rls.sql` in the Supabase SQL Editor to verify RLS coverage and zero `anon` privileges.
