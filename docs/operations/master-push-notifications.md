# Master push notifications

Masters get a push notification when a client sends a public booking request,
confirms or cancels a booking. Design:
[`2026-12-11-master-push-notifications-design.md`](../superpowers/specs/2026-12-11-master-push-notifications-design.md).

Flow: a trigger on `appointment_events` writes a row to
`master_push_outbox`; the Edge Function `send-master-push-notifications` claims
rows, resolves the workspace owner's devices and sends through the Expo Push
Service. Delivery is inert until every step below is done, so applying the
migration and deploying the function is safe.

## Enable delivery

1. Deploy the migration and the function with the `Deploy backend` workflow.
2. Set the Edge Function secrets:
   - `MASTER_PUSH_ENABLED=true` (anything else leaves jobs `pending`).
   - `EXPO_ACCESS_TOKEN=<token>` is optional. Set it only when "enhanced push
     security" is turned on for the Expo account.
3. Store the worker URL and a worker token in Supabase Vault (never in a
   migration or `cron.job`). Generate the token inside the database so it is
   never copied anywhere:

   ```sql
   select vault.create_secret(
     'https://<project-ref>.supabase.co/functions/v1/send-master-push-notifications',
     'master_push_worker_url');
   select vault.create_secret(
     encode(extensions.gen_random_bytes(32), 'hex'), 'master_push_worker_token');
   ```

   The function is deployed with `verify_jwt = false`. It accepts the
   service-role key (manual runs) or a bearer that
   `public.verify_master_push_worker_token()` confirms against Vault (at least
   32 characters, digest comparison). To rotate, update the Vault secret.

   The migration already creates the `chvilio-master-push` pg_cron job (every
   minute) and an insert trigger on `master_push_outbox` for near-instant
   delivery. Both do nothing while either Vault value is missing, and a failing
   HTTP call never fails the booking transaction.
4. APNs key: the iOS build needs a push key in the Apple team that signs it
   (pilot builds use `cz.chvilio.app.pilot`). Run `eas credentials`, choose the
   iOS platform and the pilot profile, then "Push Notifications: Manage your
   Apple Push Notifications Key" and let EAS create or reuse a key. Rebuild the
   app afterwards. A build without the key still runs; registration just yields
   no token.

## Verify

```sql
-- Latest jobs and their outcome.
select created_at, event, status, attempts, ticket_count, last_error
  from public.master_push_outbox order by created_at desc limit 20;

-- Backlog that the worker has not picked up (should be empty).
select count(*) from public.master_push_outbox
 where status = 'pending' and available_at < now() - interval '5 minutes';

-- Scheduler and recent cron runs.
select jobname, schedule, active from cron.job where jobname = 'chvilio-master-push';
select status, start_time from cron.job_run_details d
  join cron.job j using (jobid)
 where j.jobname = 'chvilio-master-push' order by start_time desc limit 5;

-- Recent HTTP calls made by the trigger and cron.
select created, status_code, error_msg from net._http_response order by created desc limit 5;
```

Statuses: `pending` (waiting or retrying with 1, 5, 15 minute backoff),
`processing`, `sent`, `failed` (after 4 attempts or a permanent rejection),
`superseded` (the client or master already changed the booking, the booking
started, or the job is older than 6 hours), `no_devices` (the owner has no
active token). Finalized rows are deleted after 30 days.

`master_push_devices` has no client or service-role grants. Inspect it only
from the SQL editor. A token with `disabled_reason = 'DeviceNotRegistered'` was
rejected by Expo and is re-enabled the next time the app registers it.

## Limitations

- Expo push receipts are not polled. A ticket `ok` means Expo accepted the
  message, not that APNs delivered it. Tokens are disabled only when Expo
  reports `DeviceNotRegistered` in the immediate ticket.
- Messages are not held back when no token is registered; the job ends as
  `no_devices` and is not retried later.
- Email to the master is separate and still needs a verified sender domain, see
  [booking decision emails](booking-decision-email-production.md).
