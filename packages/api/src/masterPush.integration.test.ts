import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { registerMasterPushDevice, unregisterMasterPushDevice } from "./index";
import {
  createAnonymousTestClientWithOwnIp,
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

function pushToken() {
  return `ExponentPushToken[${randomUUID().replaceAll("-", "")}]`;
}

async function fixture() {
  if (!url || !publishableKey || !serviceRoleKey)
    throw new Error("Local integration configuration required");
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const anonymous = createAnonymousTestClientWithOwnIp({ url, publishableKey });
  const workspaceId = randomUUID();
  const slug = `push-${randomUUID()}`;
  const owner = await createAuthenticatedTestUser({
    admin,
    url,
    publishableKey,
    email: `${slug}@example.test`,
    password: `Test-${slug}!`,
  });
  expect(
    (
      await admin.from("workspaces").insert({
        id: workspaceId,
        slug,
        name: "Push studio",
        timezone: "Europe/Prague",
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await admin.from("workspace_members").insert({
        workspace_id: workspaceId,
        user_id: owner.user.id,
        role: "owner",
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await admin
        .from("booking_links")
        .insert({ workspace_id: workspaceId, slug })
    ).error,
  ).toBeNull();
  const services = await admin
    .from("services")
    .insert({
      workspace_id: workspaceId,
      name: "Haircut",
      duration_minutes: 30,
      price_amount: 250,
    })
    .select("id");
  expect(services.error).toBeNull();
  const serviceIds = services.data?.map((s) => s.id) ?? [];
  expect(
    (
      await admin.from("availability_rules").insert({
        workspace_id: workspaceId,
        day_of_week: 1,
        start_local_time: "08:00",
        end_local_time: "20:00",
        valid_from: "2030-01-07",
      })
    ).error,
  ).toBeNull();

  async function publicBooking(startsAt = "2030-01-07T09:00:00Z") {
    const result = await anonymous.rpc("create_public_booking_with_services", {
      p_slug: slug,
      p_service_ids: serviceIds,
      p_name: "Anna",
      p_email: `${slug}-customer@example.test`,
      p_phone: "+420777123456",
      p_starts_at: startsAt,
      p_idempotency_key: randomUUID(),
      p_locale: "cz",
    });
    expect(result.error).toBeNull();
    return (result.data as { id: string }).id;
  }
  async function manualBooking(startsAt = "2030-01-07T15:00:00Z") {
    const result = await owner.client.rpc(
      "create_master_booking_with_services",
      {
        p_workspace_id: workspaceId,
        p_service_ids: serviceIds,
        p_starts_at: startsAt,
        p_idempotency_key: randomUUID(),
        p_name: "Manual customer",
      },
    );
    expect(result.error).toBeNull();
    return (result.data as { id: string }).id;
  }
  async function outbox() {
    const result = await admin
      .from("master_push_outbox")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at");
    expect(result.error).toBeNull();
    return result.data ?? [];
  }
  /** The claim RPC is global; settle other tests' leftovers so ours is in the batch. */
  async function claim() {
    await admin
      .from("master_push_outbox")
      .update({ status: "superseded", finalized_at: new Date().toISOString() })
      .in("status", ["pending", "processing"])
      .neq("workspace_id", workspaceId);
    const result = await admin.rpc("claim_master_push_jobs", {
      p_batch_size: 100,
    });
    expect(result.error).toBeNull();
    const ids = new Set((await outbox()).map((row) => row.id));
    return (result.data ?? []).filter((job) => ids.has(job.id));
  }
  async function prepare(id: string, attempt?: number) {
    const result = await admin.rpc("prepare_master_push", {
      p_id: id,
      p_attempt: attempt,
    });
    expect(result.error).toBeNull();
    return result.data as Record<string, unknown>;
  }
  async function register(token = pushToken()) {
    await registerMasterPushDevice(owner.client, {
      token,
      platform: "ios",
      appVersion: "1.0.0",
    });
    return token;
  }
  async function cleanup() {
    await admin.from("workspaces").delete().eq("id", workspaceId);
    await admin.auth.admin.deleteUser(owner.user.id);
  }
  return {
    admin,
    anonymous,
    owner,
    workspaceId,
    publicBooking,
    manualBooking,
    outbox,
    claim,
    prepare,
    register,
    cleanup,
  };
}

describe("master push notifications", () => {
  contract(
    "checks the scheduler's worker token only for the service role",
    async () => {
      if (!url || !publishableKey || !serviceRoleKey)
        throw new Error("Local integration configuration required");
      const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
      const anonymous = createAnonymousTestClientWithOwnIp({
        url,
        publishableKey,
      });
      const token = "t".repeat(40);

      const denied = await anonymous.rpc("verify_master_push_worker_token", {
        p_token: token,
      });
      expect(denied.error?.code).toBe("42501");

      // No Vault value (CI and local): every token is refused.
      const withoutVault = await admin.rpc("verify_master_push_worker_token", {
        p_token: token,
      });
      expect(withoutVault.error).toBeNull();
      expect(withoutVault.data).toBe(false);
    },
  );

  contract(
    "queues one new_request per public booking, none for master-created bookings",
    async () => {
      const f = await fixture();
      try {
        await f.manualBooking();
        expect(await f.outbox()).toEqual([]);

        const id = await f.publicBooking();
        const rows = await f.outbox();
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
          appointment_id: id,
          event: "new_request",
          event_key: `appointment:${id}:new_request`,
          status: "pending",
          attempts: 0,
        });

        // The same appointment event key is idempotent.
        const again = await f.admin.from("master_push_outbox").insert({
          workspace_id: f.workspaceId,
          appointment_id: id,
          event: "new_request",
          event_key: `appointment:${id}:new_request`,
        });
        expect(again.error?.code).toBe("23505");
      } finally {
        await f.cleanup();
      }
    },
    30000,
  );

  contract(
    "queues customer_confirmed and customer_cancelled, not the master's own decisions",
    async () => {
      const f = await fixture();
      try {
        const id = await f.publicBooking();
        const decided = await f.owner.client.rpc("set_appointment_status", {
          p_appointment_id: id,
          p_status: "confirmed",
        });
        expect(decided.error).toBeNull();
        expect((await f.outbox()).map((row) => row.event)).toEqual([
          "new_request",
        ]);

        const second = await f.publicBooking("2030-01-07T12:00:00Z");
        const link = await f.owner.client.rpc(
          "create_customer_appointment_link",
          {
            p_appointment_id: second,
            p_customer_consent_confirmed: true,
          },
        );
        expect(link.error).toBeNull();
        const { token } = link.data as { token: string };
        for (const action of ["confirm", "confirm", "cancel", "cancel"]) {
          expect(
            (
              await f.anonymous.rpc("update_customer_appointment", {
                p_token: token,
                p_action: action,
              })
            ).error,
          ).toBeNull();
        }
        const events = (await f.outbox())
          .filter((row) => row.appointment_id === second)
          .map((row) => row.event)
          .sort();
        expect(events).toEqual([
          "customer_cancelled",
          "customer_confirmed",
          "new_request",
        ]);

        const masterCancel = await f.owner.client.rpc(
          "set_appointment_status",
          {
            p_appointment_id: id,
            p_status: "cancelled_by_master",
          },
        );
        expect(masterCancel.error).toBeNull();
        expect(
          (await f.outbox()).filter((row) => row.appointment_id === id),
        ).toHaveLength(1);
      } finally {
        await f.cleanup();
      }
    },
    30000,
  );

  contract(
    "prepares owner devices, locale, local content fields and the pending badge",
    async () => {
      const f = await fixture();
      try {
        const token = await f.register();
        const first = await f.publicBooking();
        await f.publicBooking("2030-01-07T12:00:00Z");

        const [job] = await f.claim();
        const claimed = await f.outbox();
        expect(claimed.find((row) => row.id === job.id)).toMatchObject({
          status: "processing",
          attempts: 1,
        });
        const first_ = claimed.find((row) => row.appointment_id === first);
        expect(first_).toBeTruthy();

        const prepared = await f.prepare(first_?.id as string, 1);
        expect(prepared).toMatchObject({
          deliver: true,
          event: "new_request",
          appointmentId: first,
          workspaceId: f.workspaceId,
          tokens: [token],
          locale: "en",
          customerName: "Anna",
          serviceName: "Haircut",
          timezone: "Europe/Prague",
          badge: 2,
        });
        expect(new Date(prepared.startsAt as string).toISOString()).toBe(
          "2030-01-07T09:00:00.000Z",
        );

        // A wrong attempt number is a stale claim.
        expect(await f.prepare(first_?.id as string, 5)).toEqual({
          deliver: false,
        });

        const updated = await f.admin.auth.admin.updateUserById(
          f.owner.user.id,
          { user_metadata: { locale: "ru" } },
        );
        expect(updated.error).toBeNull();
        expect(await f.prepare(first_?.id as string, 1)).toMatchObject({
          locale: "ru",
        });
      } finally {
        await f.cleanup();
      }
    },
    30000,
  );

  contract(
    "pushes an automatically confirmed online booking as a new confirmed booking",
    async () => {
      const f = await fixture();
      try {
        const token = await f.register();
        await f.admin
          .from("workspaces")
          .update({ public_booking_auto_confirm: true })
          .eq("id", f.workspaceId);
        const autoConfirmed = await f.publicBooking("2030-01-07T09:00:00Z");
        expect(
          (await f.outbox()).map((row) => [row.appointment_id, row.event]),
        ).toEqual([[autoConfirmed, "new_confirmed_booking"]]);

        const [job] = await f.claim();
        const prepared = await f.prepare(job.id, 1);
        expect(prepared).toMatchObject({
          appointmentId: autoConfirmed,
          badge: 0,
          deliver: true,
          event: "new_confirmed_booking",
          tokens: [token],
        });

        // Cancelling it before delivery makes the push stale.
        await f.owner.client.rpc("set_appointment_status", {
          p_appointment_id: autoConfirmed,
          p_status: "cancelled_by_master",
        });
        expect(await f.prepare(job.id, 1)).toEqual({ deliver: false });
      } finally {
        await f.cleanup();
      }
    },
    30000,
  );

  contract(
    "supersedes a job after the master acts, when the booking started or when the job is stale",
    async () => {
      const f = await fixture();
      try {
        await f.register();
        const decided = await f.publicBooking();
        const stale = await f.publicBooking("2030-01-07T12:00:00Z");
        const started = await f.publicBooking("2030-01-07T14:00:00Z");
        expect(
          (
            await f.owner.client.rpc("set_appointment_status", {
              p_appointment_id: decided,
              p_status: "confirmed",
            })
          ).error,
        ).toBeNull();
        await f.admin
          .from("master_push_outbox")
          .update({
            created_at: new Date(Date.now() - 7 * 3600_000).toISOString(),
          })
          .eq("appointment_id", stale);
        // A booking in the past cannot be created through the API; move it.
        await f.admin
          .from("appointments")
          .update({
            starts_at: "2020-01-07T14:00:00Z",
            ends_at: "2020-01-07T14:30:00Z",
          })
          .eq("id", started);

        const jobs = await f.claim();
        expect(jobs).toHaveLength(3);
        for (const row of await f.outbox()) {
          expect(await f.prepare(row.id, 1)).toEqual({ deliver: false });
        }
        const rows = await f.outbox();
        expect(rows.map((row) => row.status)).toEqual([
          "superseded",
          "superseded",
          "superseded",
        ]);
        expect(rows.every((row) => row.finalized_at !== null)).toBe(true);
      } finally {
        await f.cleanup();
      }
    },
    30000,
  );

  contract(
    "ends as no_devices when the owner has no active token",
    async () => {
      const f = await fixture();
      try {
        await f.publicBooking();
        await f.claim();
        const [row] = await f.outbox();
        expect(await f.prepare(row.id, 1)).toEqual({ deliver: false });
        expect((await f.outbox())[0].status).toBe("no_devices");
      } finally {
        await f.cleanup();
      }
    },
    30000,
  );

  contract(
    "finish marks sent, backs off retries, fails after 4 attempts and disables invalid tokens",
    async () => {
      const f = await fixture();
      try {
        const good = await f.register();
        const dead = await f.register();
        await f.publicBooking();
        const jobFor = async () => (await f.outbox())[0];

        // Retryable failure: back to pending with backoff, not claimable yet.
        let [job] = await f.claim();
        const retry = await f.admin.rpc("finish_master_push", {
          p_id: job.id,
          p_attempt: job.attempts,
          p_success: false,
          p_retryable: true,
          p_error: "provider_unavailable",
        });
        expect(retry.data).toBe("pending");
        let row = await jobFor();
        expect(row).toMatchObject({
          status: "pending",
          attempts: 1,
          last_error: "provider_unavailable",
        });
        const delayMinutes =
          (new Date(row.available_at).getTime() - Date.now()) / 60_000;
        expect(delayMinutes).toBeGreaterThan(0.5);
        expect(delayMinutes).toBeLessThanOrEqual(1.05);
        expect(await f.claim()).toEqual([]);

        // Stale claim numbers are ignored.
        const stale = await f.admin.rpc("finish_master_push", {
          p_id: row.id,
          p_attempt: 1,
          p_success: true,
        });
        expect(stale.data).toBe("stale_claim");

        // Attempt 2: success, with one dead token.
        await f.admin
          .from("master_push_outbox")
          .update({ available_at: new Date(Date.now() - 1000).toISOString() })
          .eq("id", row.id);
        [job] = await f.claim();
        expect(job.attempts).toBe(2);
        const sent = await f.admin.rpc("finish_master_push", {
          p_id: job.id,
          p_attempt: 2,
          p_success: true,
          p_invalid_tokens: [dead],
          p_ticket_count: 1,
        });
        expect(sent.data).toBe("sent");
        row = await jobFor();
        expect(row).toMatchObject({
          status: "sent",
          ticket_count: 1,
          last_error: null,
        });
        expect(row.finalized_at).not.toBeNull();

        // The dead token no longer receives pushes; the good one does.
        const second = await f.publicBooking("2030-01-07T12:00:00Z");
        await f.claim();
        const next = (await f.outbox()).find(
          (r) => r.appointment_id === second,
        );
        expect(await f.prepare(next?.id as string, 1)).toMatchObject({
          tokens: [good],
        });

        // Registering it again re-enables it.
        await registerMasterPushDevice(f.owner.client, {
          token: dead,
          platform: "ios",
        });
        const afterRegister = await f.prepare(next?.id as string, 1);
        expect((afterRegister.tokens as string[]).sort()).toEqual(
          [good, dead].sort(),
        );

        // A retryable failure on the fourth attempt becomes permanent.
        await f.admin
          .from("master_push_outbox")
          .update({ attempts: 4 })
          .eq("id", next?.id as string);
        const failed = await f.admin.rpc("finish_master_push", {
          p_id: next?.id as string,
          p_attempt: 4,
          p_success: false,
          p_retryable: true,
          p_error: "provider_unavailable",
        });
        expect(failed.data).toBe("failed");
      } finally {
        await f.cleanup();
      }
    },
    60000,
  );

  contract(
    "registers, re-assigns, limits and unregisters devices through RPCs only",
    async () => {
      const f = await fixture();
      const other = await createAuthenticatedTestUser({
        admin: f.admin,
        url: url as string,
        publishableKey: publishableKey as string,
        email: `push-other-${randomUUID()}@example.test`,
        password: `Test-${randomUUID()}!`,
      });
      try {
        // Validation and authentication.
        await expect(
          registerMasterPushDevice(f.owner.client, {
            token: "not-a-token",
            platform: "ios",
          }),
        ).rejects.toMatchObject({ message: "Invalid push token" });
        await expect(
          registerMasterPushDevice(f.owner.client, {
            token: pushToken(),
            platform: "windows" as "ios",
          }),
        ).rejects.toMatchObject({ message: "Unsupported push platform" });
        expect(
          (
            await f.anonymous.rpc("register_master_push_device", {
              p_token: pushToken(),
              p_platform: "ios",
            })
          ).error,
        ).not.toBeNull();
        expect(
          (
            await f.anonymous.rpc("claim_master_push_jobs", {
              p_batch_size: 1,
            })
          ).error,
        ).not.toBeNull();
        expect(
          (
            await f.owner.client.rpc("prepare_master_push", {
              p_id: randomUUID(),
            })
          ).error,
        ).not.toBeNull();

        // No direct table access, not even for the service role.
        for (const client of [f.owner.client, f.anonymous, f.admin]) {
          expect(
            (await client.from("master_push_devices").select("*")).error,
          ).not.toBeNull();
        }
        for (const client of [f.owner.client, f.anonymous]) {
          expect(
            (await client.from("master_push_outbox").select("*")).error,
          ).not.toBeNull();
        }

        // Re-registering is idempotent; another account takes the token over.
        await f.publicBooking();
        await f.claim();
        const [row] = await f.outbox();
        const shared = await f.register();
        await f.register(shared);
        expect(await f.prepare(row.id, 1)).toMatchObject({ tokens: [shared] });
        await registerMasterPushDevice(other.client, {
          token: shared,
          platform: "ios",
        });
        expect(await f.prepare(row.id, 1)).toEqual({ deliver: false });
        expect((await f.outbox())[0].status).toBe("no_devices");

        // Unregister only removes the caller's own token.
        await unregisterMasterPushDevice(f.owner.client, shared);
        await registerMasterPushDevice(other.client, {
          token: shared,
          platform: "ios",
        });
        await unregisterMasterPushDevice(f.owner.client, shared); // not theirs: no-op
        const reassigned = await registerMasterPushDevice(other.client, {
          token: shared,
          platform: "android",
        });
        expect(reassigned).toBeUndefined();
        await unregisterMasterPushDevice(other.client, shared);

        // At most 10 active devices per user; the oldest are disabled.
        const tokens: string[] = [];
        for (let index = 0; index < 12; index++) {
          tokens.push(await f.register());
        }
        await f.publicBooking("2030-01-07T12:00:00Z");
        await f.claim();
        const latest = (await f.outbox()).at(-1);
        const prepared = await f.prepare(latest?.id as string, 1);
        const active = prepared.tokens as string[];
        expect(active).toHaveLength(10);
        expect(active).not.toContain(tokens[0]);
        expect(active).not.toContain(tokens[1]);
        expect(active).toContain(tokens[11]);
      } finally {
        await f.admin.auth.admin.deleteUser(other.user.id);
        await f.cleanup();
      }
    },
    60000,
  );

  contract(
    "account deletion removes the user's devices and workspace push jobs",
    async () => {
      const f = await fixture();
      try {
        const token = await f.register();
        await f.publicBooking();
        expect(await f.outbox()).toHaveLength(1);

        const deleted = await f.owner.client.rpc("delete_my_account", {
          p_confirmation: "DELETE",
        });
        expect(deleted.error).toBeNull();

        expect(await f.outbox()).toEqual([]);
        // The token is free again: another account can register it.
        const other = await createAuthenticatedTestUser({
          admin: f.admin,
          url: url as string,
          publishableKey: publishableKey as string,
          email: `push-after-${randomUUID()}@example.test`,
          password: `Test-${randomUUID()}!`,
        });
        try {
          await registerMasterPushDevice(other.client, {
            token,
            platform: "ios",
          });
        } finally {
          await f.admin.auth.admin.deleteUser(other.user.id);
        }
      } finally {
        await f.cleanup();
      }
    },
    60000,
  );
});
