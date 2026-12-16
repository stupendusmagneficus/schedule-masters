# Daily database backups (Free plan stopgap)

The Supabase organization is on the Free plan, which has no automatic backups.
Until the owner moves to Supabase Pro (before public launch), the workflow
`.github/workflows/db-backup.yml` takes a daily logical backup of the hosted
pilot database.

## What it does

Daily at 02:40 UTC (and on manual `workflow_dispatch`), from `main` only, in the
`production` environment (the Frankfurt project since the EU move, see
[eu-region-move.md](eu-region-move.md)), the job links the project like `deploy-backend.yml`
(`SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, CLI
2.117.0) and runs `supabase db dump --linked` three times: roles
(`--role-only`), schema, and data (`--data-only --use-copy`). The dump contains
client personal data, so it is bundled into one tar, encrypted with GPG
(AES256, symmetric) using `DB_BACKUP_PASSPHRASE`, the plaintext is deleted, and
only `backup-YYYY-MM-DD.tar.gpg` is uploaded as the artifact
`db-backup-<run id>`, kept for 14 days. If the passphrase secret is missing the
job fails before dumping anything.

A failed run is the alert: GitHub emails the account that last changed the
schedule (same as `pilot-health.md`). Check Settings -> Notifications ->
Actions is enabled.

Limits: the data is as of the dump time (up to about 24 hours of loss), Storage
objects and Auth provider settings/secrets are not included, and artifacts
expire after 14 days.

## Owner setup (once)

1. Generate a long random passphrase and store it in your password manager.
   Without it a backup cannot be decrypted; it cannot be recovered.
2. GitHub -> Settings -> Environments -> `production` -> Add secret
   `DB_BACKUP_PASSPHRASE`.
3. Actions -> Database backup -> Run workflow once and confirm it succeeds.
4. Do a test restore (below) into a throwaway project or local database.

## Download and decrypt

Download the artifact from the run page (or `gh run download <run-id> -n db-backup-<run-id>`), then:

```sh
gpg --output backup.tar --decrypt backup-YYYY-MM-DD.tar.gpg   # prompts for the passphrase
tar -xf backup.tar                                             # roles.sql schema.sql data.sql
```

Handle the extracted files as personal data; delete them after the restore.

## Restore

Follow the Supabase restore procedure for logical backups. Use a new or empty
Supabase project (or a local `supabase start` database), never the live one
without a deliberate decision. Connection string `$DB_URL` is the direct
Postgres URL of the target.

```sh
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql \
  --dbname "$DB_URL"
```

`session_replication_role = replica` disables triggers and foreign-key checks
during the data load. Afterwards, re-deploy Edge Functions and secrets
(`deploy-backend.yml`) and re-check Auth settings. Read
[local-restore-drill.md](local-restore-drill.md) first: restoring an older
snapshot can bring back data later anonymized or tokens later revoked, and
`--no-acl` restores must not be used.

## Later: Supabase Pro

Supabase Pro provides daily managed backups (and optional point-in-time
recovery). After upgrading, keep this workflow as an independent off-platform
copy or disable the schedule; decide and update this document.
