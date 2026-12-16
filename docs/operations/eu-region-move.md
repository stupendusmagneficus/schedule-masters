# Moving the database to the EU (London → Frankfurt)

Owner decision 15 December 2026: before the external pilot, the live database
moves from the London project `jakksxrebisudkecednm` (eu-west-2) to a new free
project in Frankfurt, `chvilio-prod` / `fxmqprixzdxmtfsnrvge` (eu-central-1).
Frankfurt becomes the GitHub environment `production`; London stays `pilot` and
becomes the test stand. Nothing paid is involved.

## What moves and how

| Part | How |
| --- | --- |
| Schema, RPCs, cron jobs | `Deploy backend` → `production` applies every migration in `main` (cron jobs are created by migrations) and deploys all Edge Functions |
| Data | `Copy pilot data to production` (`copy-project-data.yml`): data-only dump of `auth` and `public`, loaded in one transaction with triggers off, row counts compared per table |
| Accounts | `auth.users` and `auth.identities` are copied, so passwords keep working. Sessions and refresh tokens are not: everyone signs in once more |
| Vault | Not copied (encrypted with a per-project key). Recreate `master_push_worker_url` and `eet_worker_url` (new function URLs) and the tokens `master_push_worker_token` and `eet_worker_token`, see [master-push-notifications.md](master-push-notifications.md) and [eet-registration.md](../architecture/eet-registration.md) |
| EET certificates | Stored in Vault and referenced by `eet_settings.certificate_secret_id`. The copy workflow stops if any exist; then re-create each secret in production with the same id before copying, or ask the master to upload the certificate again |
| Function secrets | Re-entered by the owner in the new project (values cannot be read back): `OPENAI_API_KEY`, `MASTER_PUSH_ENABLED=true`, and any other secret the London project lists |
| Auth settings | Site URL, redirect URLs (`schedulemasters://auth/callback`, booking web), email templates and confirmation set to match London |
| Storage | Empty in London, nothing to copy |
| Push device tokens | Copied as data; Expo tokens do not depend on the Supabase project |

## Order

1. Fill the `production` GitHub environment (branches: `main` only):
   secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`,
   `SUPABASE_SERVICE_ROLE_KEY`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `DB_BACKUP_PASSPHRASE` (same value
   as `pilot`); variables `SUPABASE_PROJECT_REF=fxmqprixzdxmtfsnrvge`,
   `EXPO_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL` =
   `https://fxmqprixzdxmtfsnrvge.supabase.co`.
2. Run `Deploy backend` with `production`.
3. Configure Auth, Vault and function secrets in Frankfurt.
4. Rehearsal: run `Copy pilot data to production` with the Frankfurt ref and
   `overwrite` off. Check sign-in from a test build, the push worker, then leave
   the data (the final run replaces it).
5. Cutover window (about an hour, in the evening, users warned):
   1. In London: `update cron.job set active = false` for the `chvilio-*` jobs and set
      `MASTER_PUSH_ENABLED=false`, so no push is sent twice.
   2. Run `Copy pilot data to production` again with `overwrite` on.
   3. Vercel Production: new `NEXT_PUBLIC_SUPABASE_URL` and
      `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, redeploy.
   4. EAS environment `preview`: new `EXPO_PUBLIC_SUPABASE_URL` and
      `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, publish an update to channel
      `pilot`. `EXPO_PUBLIC_*` values are inlined in the JS bundle, so an OTA is
      enough; the app applies it on the second launch.
   5. Switch `db-backup.yml` and `pilot-health.yml` to the `production`
      environment (done 16.12.2026). The London cron jobs were deactivated and
      its Vault URLs renamed to `*_disabled_eu_move`; rename them back and
      re-activate the jobs to roll back.
   6. Check: sign-in, Today, a booking from the app, a booking from the public
      page, the new-request push, payments, service translation.
6. Keep London untouched for 7 days as the rollback (restore the old URL/key in
   Vercel and EAS, publish an OTA, re-enable the London cron jobs). Anything
   written in Frankfurt meanwhile has to be carried back by hand.
7. After 7 stable days, delete real personal data from London and load test
   data, otherwise a copy of client data stays in the UK.
