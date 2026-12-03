# Admin write access migration: validation plan

## Safety boundary

- Migration is transactional and changes only schema objects, policies, and SQL grants; it performs no DML against bowling data.
- Do not link a Supabase project, run `supabase db push`, or apply this migration to production during local validation.
- After approved deployment, bootstrap the initial admin by a trusted operator using the private `private.admin_users` table. Verify the identity against `auth.users` out of band. Never place the UID/email in source, migration history, logs, or this plan.

## Static/local checks (no database required)

1. `git diff --check`.
2. Confirm migration is wrapped in `BEGIN`/`COMMIT`, has no INSERT/UPDATE/DELETE against `game_sessions` or `game_results`, and contains no real UID/email.
3. Confirm `is_game_admin()` is `SECURITY DEFINER`, `STABLE`, pins `search_path` to `pg_catalog`, schema-qualifies `auth.uid()` and `private.admin_users`, checks `auth.uid() IS NOT NULL`, and grants execute only to `anon` and `authenticated` (never `PUBLIC`).
4. Confirm private schema/table privileges are revoked from `PUBLIC`, `anon`, and `authenticated`; default function EXECUTE for PUBLIC is revoked.
5. Confirm migration dynamically drops INSERT/UPDATE/DELETE/ALL policies only for the two target tables, creates authenticated admin-only write policies, and revokes SQL write privileges while leaving SELECT grants/policies intact.
6. Optional isolated local Supabase: use a disposable local stack/database only. Review `supabase status` and the target before any `db reset`; do not connect to a linked/remote project. Apply migration locally and run catalog assertions below.

## Catalog assertions (after local disposable apply)

- `private.admin_users` exists, is empty before bootstrap, and API roles lack schema/table access.
- `public.is_game_admin()` has `prosecdef = true`, `proconfig` pins `search_path=pg_catalog`; `has_function_privilege('anon', ..., 'EXECUTE')` and authenticated are true; PUBLIC has no execute permission.
- `pg_policies` contains no write/ALL policies on either target except the six Admin policies; existing SELECT policies remain.
- `has_table_privilege('anon', ..., 'INSERT/UPDATE/DELETE')` and authenticated equivalents are false; SELECT privileges remain as before.
- With allowlist empty, RPC returns false to both anon and authenticated. After inserting a disposable local auth user UUID, authenticated call returns true only for that UID; unrelated authenticated UID and anon remain false. Remove disposable data by resetting the local database, not by running cleanup against production.
- Verify baseline row counts and representative keys in the disposable database remain unchanged across migration.

## Known deployment dependency/risk

The SQL intentionally ships with an empty allowlist. Until the separate private bootstrap is completed, no authenticated user can write and the client must treat RPC errors as not-admin. SQL privileges and RLS both gate writes; SELECT behavior depends on existing grants/policies and is not expanded by this migration. Existing broad policies on other tables are intentionally out of scope.
