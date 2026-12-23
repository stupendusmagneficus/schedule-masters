# EET 2.0 registration (phase 2)

Epic: https://claude.ai/artifact/D21vNf9uiUuEDpecksJxo7. Spike notes:
`eet-spike-2026-12-14.md`.

## Flow

1. The master saves EIČ and the evidence unit id (`save_master_eet_settings`,
   off by default) and uploads the `.p12` with its password to the
   `eet-certificate` Edge Function. The function opens the file (wrong file or
   password is reported at once), then `store_eet_certificate` (service role)
   writes it to Vault. The settings row keeps only a pointer, the EIČ from the
   certificate and its expiry.
2. Turning EET on needs a stored, unexpired certificate whose EIČ matches.
3. A payment row with method cash, card or QR in CZK fires
   `appointment_payments_queue_eet`: the sale is frozen into `eet_messages`
   with the next receipt number of the workspace register. A cancellation is
   queued as a negative sale only if the original payment was registered.
   Cancelling or deleting a finished visit, or moving a paid one to the future,
   cancels its payments the same way. A deleted visit leaves its ledger rows
   with an empty `appointment_id`, so the sale and its cancellation still go out.
4. `eet-send` (cron every minute and on insert, authenticated by the Vault
   token `eet_worker_token`) claims messages, signs them with the workspace's
   certificate and sends them. POK → `confirmed`; code -1, timeouts and
   non-EET answers → `pending` again with backoff up to 1 hour (resends keep
   the sale identifiers and set `prvni_zaslani=false`); other codes →
   `rejected`.

## Operations

- Vault secrets on the hosted project: `eet_worker_url`
  (`https://<ref>.supabase.co/functions/v1/eet-send`) and `eet_worker_token`
  (32+ random characters, generated inside the database). Without them the
  scheduler does nothing.
- Settings are created with `environment = 'production'` unless the caller asks
  for `playground`.
- Not yet done: UI (phase 3), response signature verification, automatic
  certificate renewal, re-queue of rejected messages after a fix.
