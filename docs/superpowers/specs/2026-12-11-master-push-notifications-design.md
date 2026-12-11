# Master notifications about new booking requests — design

Date: 2026-12-11. Author: architecture pass (Claude Opus). Baseline: main `093f207`.

## Problem

A master does not learn about a new public booking request unless the app is open.
Linear SCH-18 decided "push for the master, email for the client"; SCH-43 put it in MVP
scope. Push was never built.

## Findings (verified 2026-12-11)

- Master email **is already built**: `private.queue_appointment_event_emails()` enqueues
  `master_request_received`, `master_customer_confirmed`, `master_customer_cancelled` into
  `booking_decision_email_outbox`, addressed to the workspace owner's confirmed email.
- **No email is delivered at all on the pilot project** (clients included). Every outbox row
  has status `not_configured`; `cron.job` contains only `chvilio-data-retention`; the
  `booking-decision-email-worker` cron job and the Vault values from
  `docs/operations/booking-decision-email-production.md` were never created, and delivery
  needs Resend + a verified sender domain (owner deferred domain/email budget).
- Waiting-list entries are created only by the master, so they need no notification.
- Pilot iOS builds use a borrowed Apple team (`cz.chvilio.app.pilot`). Push needs an APNs key
  in that team and a provisioning profile with the Push capability.

## Decision

Expo Push Service (free, no extra account, works with the existing EAS project) for push.
A dedicated push outbox mirrors the proven email outbox pattern (claim / prepare / finish,
`skip locked`, stale-event superseding). Email stays as it is (already enqueued); enabling it
is an operational step that needs the owner's domain decision.

Rejected: direct APNs from the Edge Function (JWT signing with a .p8 in Supabase secrets,
more code, Android later needs FCM anyway); a third-party push SaaS (cost, extra processor).

## Events

| Appointment event | Push event | Text (ru example) |
|---|---|---|
| `created`, source `public_booking`, status `pending` | `new_request` | «Новая заявка» / «Анна · Стрижка · пт 12.12, 14:00» |
| `cancelled` → `cancelled_by_customer` | `customer_cancelled` | «Клиент отменил запись» / same body |
| `confirmed` with `created_by is null` | `customer_confirmed` | «Клиент подтвердил запись» / same body |

Locales: `en`, `cz`, `sk`, `ru`, `uk` from the owner's `raw_user_meta_data->>'locale'`
(same rule as master emails), fallback `en`. Time is formatted in the workspace timezone.

Payload `data`: `{ type, appointmentId, workspaceId }`. No customer phone/email in the push.
App icon badge = number of pending public booking requests with `starts_at > now()` in the
workspace (the same "needs action" count the app shows in red).

## Database (one forward-only migration `20261211000100_master_push_notifications.sql`)

- `public.master_push_devices(id, user_id → auth.users on delete cascade, expo_push_token unique
  with format check, platform in ('ios','android'), app_version, created_at,
  last_registered_at, disabled_at, disabled_reason)`. RLS on, no table grants to
  anon/authenticated/service_role; access only through RPCs.
- `public.register_master_push_device(p_token text, p_platform text, p_app_version text default null)`
  `security definer`, authenticated only: upsert by token, re-assign to `auth.uid()`
  (a phone switching accounts), clear `disabled_at`. Keep at most 10 active devices per user
  (disable the oldest).
- `public.unregister_master_push_device(p_token text)`: delete own row (sign-out).
- `public.master_push_outbox(id, workspace_id, appointment_id, event, event_key unique, status in
  ('pending','processing','sent','failed','superseded','no_devices'), attempts, available_at,
  processing_at, created_at, finalized_at, last_error, ticket_count)` with FKs `on delete cascade`.
  No grants to anon/authenticated.
- Trigger `after insert on public.appointment_events` → `private.queue_master_push()` with
  the event rules above. Idempotent via `event_key = appointment:<id>:<event>`.
  It must never raise (wrap in a guard) — a push problem cannot block a booking.
- Service-role RPCs (revoked from anon/authenticated):
  - `claim_master_push_jobs(p_batch_size int)` — pending with `available_at <= now()` plus
    `processing` older than 5 min; `for update skip locked`; `attempts + 1`.
  - `prepare_master_push(p_id uuid, p_attempt int)` → jsonb `{deliver:false}` or
    `{deliver:true, event, tokens[], locale, customerName, serviceName, startsAt, timezone, badge}`.
    Supersede if appointment status no longer matches the event, `starts_at <= now()`, or the
    job is older than 6 hours (no burst of stale pushes when delivery is first enabled).
    `no_devices` when the owner has no active token.
  - `finish_master_push(p_id, p_attempt, p_success, p_retryable, p_error, p_invalid_tokens text[])`
    — `sent` / back to `pending` with backoff (1, 5, 15 min; max 4 attempts) / `failed`;
    disables `DeviceNotRegistered` tokens.
  - Purge finalized outbox rows older than 30 days inside `claim_master_push_jobs`.
- Delivery trigger: `pg_cron` job `chvilio-master-push` every minute, plus an
  `after insert` statement trigger that calls `net.http_post` for near-instant delivery.
  Both read `master_push_worker_url` / `master_push_worker_token` from Vault and are
  no-ops when those secrets are absent (so CI and local are unaffected).

## Edge Function `send-master-push-notifications`

Deno, `createHandler({ env, fetcher })` like `send-booking-decision-emails`; JWT verification on;
`Authorization: Bearer <service role>` required. `MASTER_PUSH_ENABLED !== "true"` → returns
`{configured:false}` and leaves jobs pending. Claims 50, prepares each, sends to
`https://exp.host/--/api/v2/push/send` (array, ≤100 per request, `priority: high`,
`sound: default`, `badge`), optional `EXPO_ACCESS_TOKEN` bearer. Ticket `ok` on any token →
success; `DeviceNotRegistered` → invalid token; HTTP 429/5xx/network → retryable.
Receipts are not polled in v1 (documented limitation). Pure helpers (copy, time formatting,
ticket parsing) in separate files with Deno tests. Added to CI deno test list and to the
Deploy backend workflow (deploy + ACTIVE/verify_jwt check).

## Mobile (`apps/mobile`)

- `expo-notifications` (SDK 57 version via `expo install`) + config plugin in `app.json`.
- `src/lib/pushNotifications.ts` adapter (no-op on web so Playwright mobile-web keeps working).
- `src/features/notifications/masterPush.ts` + hook: after the dashboard loads for a signed-in
  master, ask iOS permission once, get the Expo token (EAS `projectId`), call
  `registerMasterPushDevice`. Re-register on every app start (token can rotate). On sign-out,
  best-effort `unregisterMasterPushDevice` before `signOut`.
- Badge: set the app icon badge to the pending-requests count whenever it changes and on
  app foreground; 0 when there are none.
- Foreground: show banner + list, play sound. Tap on a `new_request` notification opens the
  booking requests screen; other events open the appointment.
- Profile tab: a "Notifications" row showing on/off, opening iOS Settings when denied.
- Typed wrappers `registerMasterPushDevice` / `unregisterMasterPushDevice` in `@schedule-app/api`.

## Rollout (needs the owner)

1. Merge backend PR; owner OKs `Deploy backend` (migration + function).
2. Owner: Vault secrets + `MASTER_PUSH_ENABLED=true` function secret (can be done by Claude via
   the Supabase connector with the owner's OK).
3. Owner: APNs key on the Apple team used for pilot builds (`eas credentials` →
   Push Notifications), then a new EAS build. The build without the key still runs;
   registration just yields no token.
4. Email fallback: separate owner decision (domain + Resend); no code needed.

## Testing

- DB integration tests (`packages/api/src/masterPush.integration.test.ts`): enqueue on
  public request, idempotency, no push for master-created bookings, supersede after the master
  acts, device register/re-assign/unregister, RLS denies direct table access, invalid token
  disabling, backoff.
- Deno unit tests for the handler with a fake fetcher.
- Mobile vitest for pure helpers (badge count, notification routing, permission state mapping).
