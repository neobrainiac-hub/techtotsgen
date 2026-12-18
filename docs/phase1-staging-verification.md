# Phase 1 Staging & Isolated Local PostgreSQL Verification Workflow

This guide verifies migrations `001` through `008` and the runtime security suite `tests/phase1-rls-runtime.sql` in an isolated environment without touching production Supabase.

---

## 1. Required PostgreSQL Extensions, Roles, Context & Dependencies

Inspection of migrations `001`–`008` shows the following runtime dependencies:

- **PostgreSQL Version**: PostgreSQL `15+` (uses `pg_catalog.gen_random_uuid()`, `pg_catalog.pg_advisory_xact_lock()`, `pg_catalog.hashtextextended()`, and `pg_catalog.pg_trigger_depth()`).
- **Extensions**:
  - `pgcrypto` (`001_initial_schema.sql`: `create extension if not exists "pgcrypto";`).
- **PostgreSQL Roles**:
  - `postgres` (or migration superuser/owner)
  - `anon`, `authenticated` (client JWT roles)
  - `service_role` (privileged backend role with `BYPASSRLS`)
  - `authenticator` (PostgREST connection role)
- **Supabase-Specific Schemas & Objects**:
  - `auth.users(id, email, raw_user_meta_data)`, `auth.uid()`, `auth.role()` (used in `001`, `002`, `007`, `008`).
  - `storage.buckets`, `storage.objects`, `storage.foldername(name)` (used in `002`–`006`).
  - `supabase_realtime` publication (used in `003`–`005`; already guarded against `undefined_object`).
- **Authentication Context Variables (GUCs)**:
  - `request.jwt.claim.role` and/or JSON `request.jwt.claims` (`{"role": "...", "sub": "..."}`)
  - `request.jwt.claim.sub` (active user UUID returned by `auth.uid()`)
  - PostgreSQL local role (`SET LOCAL ROLE authenticated`)

---

## 2. Choose an Isolated Verification Environment

> **CRITICAL SAFETY RULE:** Never set `STAGING_DB_URL` to your production Supabase connection string. Confirm the database host/project ref is a dedicated local container or non-production staging instance before running any command.

### Option A: Isolated Plain Docker PostgreSQL 15+ (Fastest Local Verification)

1. Start a disposable local PostgreSQL container:
   ```bash
   docker run --name techtotsgen-sec-test \
     -e POSTGRES_USER=postgres \
     -e POSTGRES_PASSWORD=postgres \
     -e POSTGRES_DB=techtotsgen_test \
     -p 54399:5432 \
     -d postgres:15-alpine
   ```
2. Export the local connection string (never a production URL):
   ```bash
   export STAGING_DB_URL="postgresql://postgres:postgres@localhost:54399/techtotsgen_test"
   ```
3. Bootstrap the local Supabase shims (`auth`, `storage`, roles, `pgcrypto`) required by migrations `001`–`008`:
   ```bash
   psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f tests/local-pg-prereqs.sql
   ```

### Option B: Supabase CLI Local Stack or Dedicated Staging Branch

1. Ensure your Supabase CLI project is linked ONLY to a local stack (`supabase start`) or a dedicated non-production staging project/branch.
2. Export `STAGING_DB_URL` pointing to your local (`postgresql://postgres:postgres@127.0.0.1:54322/postgres`) or staging database URL.
3. **Skip** `tests/local-pg-prereqs.sql` (Supabase already provisions `auth`, `storage`, and roles natively).

---

## 3. Apply Migrations Strictly in Order (`001`–`008`)

Run migrations sequentially against `$STAGING_DB_URL`:

```bash
for file in \
  supabase/migrations/001_initial_schema.sql \
  supabase/migrations/002_auth_onboarding_policies.sql \
  supabase/migrations/003_social_communities_policies.sql \
  supabase/migrations/004_watch_messages_live_policies.sql \
  supabase/migrations/005_events_arcade_projects_policies.sql \
  supabase/migrations/006_bible_resources_policies.sql \
  supabase/migrations/007_profile_settings_support_policies.sql \
  supabase/migrations/008_security_critical_containment.sql
do
  echo "Applying $file..."
  psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f "$file"
done
```

---

## 4. Execute the Transactional Runtime Security Suite

Run `tests/phase1-rls-runtime.sql`. It wraps all fixtures and assertions inside `BEGIN; ... ROLLBACK;`, aborts if synthetic test UUIDs already exist in `auth.users`, and exercises both authorized and unauthorized flows:

```bash
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f tests/phase1-rls-runtime.sql
```

Expected output:
```text
NOTICE:  ALL PHASE 1 POSTGRESQL RLS & TRIGGER RUNTIME CHECKS PASSED (transaction will roll back).
ROLLBACK
```

Also re-run the local TypeScript static + service checks:
```bash
npx tsx --test tests/phase1-security.test.ts
```

---

## 5. Cleanup Instructions

- **Transaction safety**: `tests/phase1-rls-runtime.sql` ends with `ROLLBACK;`, so no test users, posts, communities, or messages persist even on an existing staging database.
- **Option A (Docker Postgres)**: Stop and remove the disposable container and unset the env var:
  ```bash
  docker rm -f techtotsgen-sec-test
  unset STAGING_DB_URL
  ```
- **Option B (Supabase CLI local / staging branch)**: Reset local state or delete the ephemeral staging branch, and unset `STAGING_DB_URL`:
  ```bash
  unset STAGING_DB_URL
  ```

---

## 6. Known Gaps & Assumptions Requiring Staging Verification

1. **Direct PostgREST HTTP Layer**: `tests/phase1-rls-runtime.sql` validates PostgreSQL RLS, triggers, constraints, and RPCs using `SET LOCAL ROLE authenticated` + JWT claims. Run direct REST checks against staging PostgREST (via `supabase start` or staging URL + anon/user JWTs) to confirm HTTP status codes, PostgREST role switching (`authenticator` -> `authenticated`), and schema exposure (`private` schema must remain unexposed in PostgREST API schemas).
2. **Concurrent DM Race Timing**: Advisory locking (`pg_advisory_xact_lock`) in `start_dm_conversation` prevents duplicate DMs across concurrent transactions; sequential SQL tests verify thread reuse, while two-session concurrent load tests can confirm lock serialization under parallel requests.
3. **Production Data Constraint Validation**: `chk_project_submissions_artifact_url` in Migration `008` is added as `NOT VALID` so existing rows do not block migration deployment. Before running `ALTER TABLE public.project_submissions VALIDATE CONSTRAINT chk_project_submissions_artifact_url;` on staging/production, query for any legacy invalid `artifact_url` rows.
4. **Phase 2–4 Deferred Scope**: Storage MIME/path hardening, leaderboard/achievement server-side validation, and non-Phase-1 RLS refinements remain deferred to Phases 2–4.
