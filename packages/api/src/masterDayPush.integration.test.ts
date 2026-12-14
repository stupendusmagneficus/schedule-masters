import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  getMasterPushPreferences,
  registerMasterPushDevice,
  setMasterPushPreferences,
} from "./index";
import {
  createAnonymousTestClientWithOwnIp,
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

type Status =
  | "pending"
  | "confirmed"
  | "completed"
  | "no_show"
  | "cancelled_by_master"
  | "cancelled_by_customer";

async function fixture(timezone = "Europe/Prague") {
  if (!url || !publishableKey || !serviceRoleKey)
    throw new Error("Local integration configuration required");
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const anonymous = createAnonymousTestClientWithOwnIp({ url, publishableKey });
  const workspaceId = randomUUID();
  const slug = `day-push-${randomUUID()}`;
  const owner = await createAuthenticatedTestUser({
    admin,
    url,
    publishableKey,
    email: `${slug}@example.test`,
    password: `Test-${slug}!`,
  });
  expect(
    (
      await admin
        .from("workspaces")
        .insert({ id: workspaceId, slug, name: "Day push", timezone })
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
  const customer = await admin
    .from("customers")
    .insert({ workspace_id: workspaceId, name: "Secret Client" })
    .select("id")
    .single();
  expect(customer.error).toBeNull();

  async function register() {
    await registerMasterPushDevice(owner.client, {
      token: `ExponentPushToken[${randomUUID().replaceAll("-", "")}]`,
      platform: "ios",
    });
  }
  async function appointment(startsAt: string, endsAt: string, status: Status) {
    const result = await admin
      .from("appointments")
      .insert({
        workspace_id: workspaceId,
        customer_id: customer.data?.id ?? "",
        service_name_snapshot: "Cut",
        duration_minutes_snapshot: 30,
        price_amount_snapshot: 100,
        currency_snapshot: "CZK",
        starts_at: startsAt,
        ends_at: endsAt,
        occupied_range: `[${startsAt},${endsAt})`,
        status,
        source: "master_created",
      })
      .select("id")
      .single();
    expect(result.error).toBeNull();
    return result.data?.id ?? "";
  }
  async function enqueue(now: string) {
    // Scoped to this fixture: parallel test files keep their own workspaces.
    const result = await admin.rpc("enqueue_master_day_pushes", {
      p_now: now,
      p_workspace_id: workspaceId,
    });
    expect(result.error).toBeNull();
  }
  async function rows() {
    const result = await admin
      .from("master_push_outbox")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at");
    expect(result.error).toBeNull();
    return result.data ?? [];
  }
  async function statuses() {
    const result = await admin
      .from("appointments")
      .select("id,status")
      .eq("workspace_id", workspaceId)
      .order("id");
    return result.data ?? [];
  }
  /** Claims our rows only (settles other tests' leftovers first). */
  async function prepareAll(now: string) {
    await admin
      .from("master_push_outbox")
      .update({ status: "superseded", finalized_at: new Date().toISOString() })
      .in("status", ["pending", "processing"])
      .neq("workspace_id", workspaceId);
    const claimed = await admin.rpc("claim_master_push_jobs", {
      p_batch_size: 100,
    });
    expect(claimed.error).toBeNull();
    const ids = new Set((await rows()).map((row) => row.id));
    const out: Record<string, unknown>[] = [];
    for (const job of (claimed.data ?? []).filter((j) => ids.has(j.id))) {
      const prepared = await admin.rpc("prepare_master_push", {
        p_id: job.id,
        p_attempt: job.attempts,
        p_now: now,
      });
      expect(prepared.error).toBeNull();
      out.push(prepared.data as Record<string, unknown>);
    }
    return out;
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
    register,
    appointment,
    enqueue,
    rows,
    statuses,
    prepareAll,
    cleanup,
  };
}

// Mon 2030-01-14, Prague is UTC+1: 07:30 local = 06:30Z, 20:00 local = 19:00Z.
describe("master day pushes", () => {
  contract(
    "queues the morning summary at 07:30 local, once per day, with the local date",
    async () => {
      const f = await fixture();
      try {
        await f.register();
        await f.appointment(
          "2030-01-14T08:00:00Z",
          "2030-01-14T08:30:00Z",
          "confirmed",
        );
        await f.appointment(
          "2030-01-14T09:00:00Z",
          "2030-01-14T09:30:00Z",
          "confirmed",
        );
        await f.appointment(
          "2030-01-14T10:00:00Z",
          "2030-01-14T10:30:00Z",
          "cancelled_by_master",
        );
        await f.appointment(
          "2030-01-14T11:00:00Z",
          "2030-01-14T11:30:00Z",
          "pending",
        );

        await f.enqueue("2030-01-14T06:15:00Z");
        expect(await f.rows()).toHaveLength(0);

        await f.enqueue("2030-01-14T06:30:00Z");
        await f.enqueue("2030-01-14T06:45:00Z");
        const rows = await f.rows();
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
          event: "morning_summary",
          local_date: "2030-01-14",
          appointment_id: null,
        });

        const [prepared] = await f.prepareAll("2030-01-14T06:31:00Z");
        expect(prepared).toMatchObject({
          deliver: true,
          event: "morning_summary",
          localDate: "2030-01-14",
          confirmedCount: 2,
          pendingCount: 1,
          firstStartsAt: "2030-01-14T08:00:00+00:00",
        });
        expect(JSON.stringify(prepared)).not.toContain("Secret Client");
      } finally {
        await f.cleanup();
      }
    },
  );

  contract(
    "sends nothing for an empty day, only cancelled visits, or without devices",
    async () => {
      const f = await fixture();
      try {
        await f.register();
        await f.appointment(
          "2030-01-14T08:00:00Z",
          "2030-01-14T08:30:00Z",
          "cancelled_by_customer",
        );
        // Tomorrow's visit does not make today non-empty.
        await f.appointment(
          "2030-01-15T08:00:00Z",
          "2030-01-15T08:30:00Z",
          "confirmed",
        );
        await f.enqueue("2030-01-14T06:30:00Z");
        expect(await f.rows()).toHaveLength(0);
      } finally {
        await f.cleanup();
      }
      const g = await fixture();
      try {
        await g.appointment(
          "2030-01-14T08:00:00Z",
          "2030-01-14T08:30:00Z",
          "confirmed",
        );
        await g.enqueue("2030-01-14T06:30:00Z");
        expect(await g.rows()).toHaveLength(0);
      } finally {
        await g.cleanup();
      }
    },
  );

  contract("respects the workspace timezone and DST", async () => {
    const prague = await fixture("Europe/Prague");
    const newYork = await fixture("America/New_York");
    try {
      for (const f of [prague, newYork]) await f.register();
      // Sunday 2030-03-31: Prague switches to CEST (UTC+2) at 03:00 local.
      // 07:30 local is 05:30Z (not 06:30Z).
      await prague.appointment(
        "2030-03-31T07:00:00Z",
        "2030-03-31T07:30:00Z",
        "confirmed",
      );
      await prague.enqueue("2030-03-31T05:15:00Z");
      expect(await prague.rows()).toHaveLength(0);
      await prague.enqueue("2030-03-31T05:30:00Z");
      expect((await prague.rows())[0]?.local_date).toBe("2030-03-31");

      // 12:30Z on 2030-01-14 is 07:30 in New York (UTC-5), 13:30 in Prague.
      await newYork.appointment(
        "2030-01-14T15:00:00Z",
        "2030-01-14T15:30:00Z",
        "confirmed",
      );
      await newYork.enqueue("2030-01-14T12:30:00Z");
      expect((await newYork.rows())[0]?.local_date).toBe("2030-01-14");
    } finally {
      await prague.cleanup();
      await newYork.cleanup();
    }
  });

  contract("never sends the morning summary late", async () => {
    const f = await fixture();
    try {
      await f.register();
      await f.appointment(
        "2030-01-14T13:00:00Z",
        "2030-01-14T13:30:00Z",
        "confirmed",
      );
      // 11:00 local and later: cron was down, skip the day.
      await f.enqueue("2030-01-14T10:00:00Z");
      await f.enqueue("2030-01-14T12:00:00Z");
      expect(await f.rows()).toHaveLength(0);

      // Queued in time, but only delivered after 11:00 local: superseded.
      await f.enqueue("2030-01-14T06:30:00Z");
      const [late] = await f.prepareAll("2030-01-14T10:05:00Z");
      expect(late).toEqual({ deliver: false });
      expect((await f.rows())[0]?.status).toBe("superseded");
    } finally {
      await f.cleanup();
    }
  });

  contract(
    "close-day: counts only ended confirmed visits and never changes statuses",
    async () => {
      const f = await fixture();
      try {
        await f.register();
        await f.appointment(
          "2030-01-14T08:00:00Z",
          "2030-01-14T08:30:00Z",
          "confirmed",
        );
        await f.appointment(
          "2030-01-14T09:00:00Z",
          "2030-01-14T09:30:00Z",
          "confirmed",
        );
        await f.appointment(
          "2030-01-14T10:00:00Z",
          "2030-01-14T10:30:00Z",
          "completed",
        );
        await f.appointment(
          "2030-01-14T11:00:00Z",
          "2030-01-14T11:30:00Z",
          "no_show",
        );
        await f.appointment(
          "2030-01-14T12:00:00Z",
          "2030-01-14T12:30:00Z",
          "cancelled_by_master",
        );
        const before = await f.statuses();

        await f.enqueue("2030-01-14T18:59:00Z");
        expect(
          (await f.rows()).filter((r) => r.event === "close_day"),
        ).toHaveLength(0);

        await f.enqueue("2030-01-14T19:00:00Z");
        await f.enqueue("2030-01-14T19:15:00Z");
        const rows = (await f.rows()).filter((r) => r.event === "close_day");
        expect(rows).toHaveLength(1);
        expect(rows[0]?.local_date).toBe("2030-01-14");

        const prepared = await f.prepareAll("2030-01-14T19:01:00Z");
        expect(prepared[0]).toMatchObject({
          deliver: true,
          event: "close_day",
          localDate: "2030-01-14",
          unclosedCount: 2,
        });
        expect(await f.statuses()).toEqual(before);
      } finally {
        await f.cleanup();
      }
    },
  );

  contract(
    "close-day waits 30 minutes after a late last visit and stays before midnight",
    async () => {
      const f = await fixture();
      try {
        await f.register();
        // Last visit ends 21:00 local (20:00Z): reminder at 21:30 local.
        await f.appointment(
          "2030-01-14T19:30:00Z",
          "2030-01-14T20:00:00Z",
          "confirmed",
        );
        await f.enqueue("2030-01-14T20:15:00Z");
        expect(await f.rows()).toHaveLength(0);
        await f.enqueue("2030-01-14T20:30:00Z");
        expect(
          (await f.rows()).filter((r) => r.event === "close_day"),
        ).toHaveLength(1);
      } finally {
        await f.cleanup();
      }
      const g = await fixture();
      try {
        await g.register();
        // Ends 23:50 local: capped at 23:30 local (22:30Z), when nothing has
        // ended yet except an earlier visit.
        await g.appointment(
          "2030-01-14T18:00:00Z",
          "2030-01-14T18:30:00Z",
          "confirmed",
        );
        await g.appointment(
          "2030-01-14T22:30:00Z",
          "2030-01-14T22:50:00Z",
          "confirmed",
        );
        await g.enqueue("2030-01-14T22:15:00Z");
        expect(await g.rows()).toHaveLength(0);
        await g.enqueue("2030-01-14T22:30:00Z");
        expect(await g.rows()).toHaveLength(1);
        // After local midnight (23:00Z) the day is over: prepare drops it.
        const [late] = await g.prepareAll("2030-01-14T23:05:00Z");
        expect(late).toEqual({ deliver: false });
      } finally {
        await g.cleanup();
      }
    },
  );

  contract(
    "close-day is superseded when the master closed the visits meanwhile",
    async () => {
      const f = await fixture();
      try {
        await f.register();
        const id = await f.appointment(
          "2030-01-14T08:00:00Z",
          "2030-01-14T08:30:00Z",
          "confirmed",
        );
        await f.enqueue("2030-01-14T19:00:00Z");
        await f.admin
          .from("appointments")
          .update({ status: "completed" })
          .eq("id", id);
        const [prepared] = await f.prepareAll("2030-01-14T19:01:00Z");
        expect(prepared).toEqual({ deliver: false });
        expect((await f.rows())[0]?.status).toBe("superseded");
      } finally {
        await f.cleanup();
      }
    },
  );

  contract(
    "reminds about past unclosed visits from day 3, at most every 3 days",
    async () => {
      const f = await fixture();
      try {
        await f.register();
        // Thu 2030-01-10 and Sat 2030-01-12 left 'confirmed'; one completed.
        const oldest = await f.appointment(
          "2030-01-10T08:00:00Z",
          "2030-01-10T08:30:00Z",
          "confirmed",
        );
        const newer = await f.appointment(
          "2030-01-12T08:00:00Z",
          "2030-01-12T08:30:00Z",
          "confirmed",
        );
        await f.appointment(
          "2030-01-11T08:00:00Z",
          "2030-01-11T08:30:00Z",
          "completed",
        );
        // Older than 30 days: ignored.
        await f.appointment(
          "2029-12-01T08:00:00Z",
          "2029-12-01T08:30:00Z",
          "confirmed",
        );
        const before = await f.statuses();
        const reminders = async () =>
          (await f.rows()).filter((r) => r.event === "unclosed_reminder");

        // Sat 01-12, 11:30 local (after the morning-summary window): the
        // oldest visit is only 2 days old.
        await f.enqueue("2030-01-12T10:30:00Z");
        expect(await reminders()).toHaveLength(0);

        // Mon 01-13: 3 days old, but before 10:00 local (09:00Z).
        await f.enqueue("2030-01-13T08:45:00Z");
        expect(await reminders()).toHaveLength(0);
        await f.enqueue("2030-01-13T09:00:00Z");
        await f.enqueue("2030-01-13T09:15:00Z");
        expect(await reminders()).toHaveLength(1);

        const [prepared] = await f.prepareAll("2030-01-13T09:01:00Z");
        expect(prepared).toMatchObject({
          deliver: true,
          event: "unclosed_reminder",
          localDate: "2030-01-13",
          oldestDate: "2030-01-10",
          unclosedCount: 2,
        });
        expect(JSON.stringify(prepared)).not.toContain("Secret Client");
        await f.admin
          .from("master_push_outbox")
          .update({ status: "sent", finalized_at: new Date().toISOString() })
          .eq("workspace_id", f.workspaceId);

        // Next two days: still unclosed, but within the 3-day interval.
        await f.enqueue("2030-01-14T09:00:00Z");
        await f.enqueue("2030-01-15T09:00:00Z");
        expect(await reminders()).toHaveLength(1);
        // Thu 01-16: reminded again.
        await f.enqueue("2030-01-16T09:00:00Z");
        expect(await reminders()).toHaveLength(2);

        // The master closes both visits before delivery: superseded.
        await f.admin
          .from("appointments")
          .update({ status: "completed" })
          .in("id", [oldest, newer]);
        const [late] = await f.prepareAll("2030-01-16T09:01:00Z");
        expect(late).toEqual({ deliver: false });
        await f.enqueue("2030-01-19T09:00:00Z");
        expect(await reminders()).toHaveLength(2);
        expect(
          (await f.statuses()).filter(
            (row) => row.id !== oldest && row.id !== newer,
          ),
        ).toEqual(
          before.filter((row) => row.id !== oldest && row.id !== newer),
        );
      } finally {
        await f.cleanup();
      }
    },
  );

  contract(
    "the unclosed reminder follows the close-day switch and is never late",
    async () => {
      const f = await fixture();
      try {
        await f.register();
        await f.appointment(
          "2030-01-10T08:00:00Z",
          "2030-01-10T08:30:00Z",
          "confirmed",
        );
        // After 20:00 local nothing new is queued.
        await f.enqueue("2030-01-14T19:15:00Z");
        expect(
          (await f.rows()).filter((r) => r.event === "unclosed_reminder"),
        ).toHaveLength(0);
        // Queued in time, delivered after 21:00 local: superseded.
        await f.enqueue("2030-01-14T09:00:00Z");
        const [late] = await f.prepareAll("2030-01-14T20:05:00Z");
        expect(late).toEqual({ deliver: false });

        await setMasterPushPreferences(f.owner.client, f.workspaceId, {
          closeDay: false,
        });
        await f.enqueue("2030-01-17T09:00:00Z");
        expect(
          (await f.rows()).filter((r) => r.event === "unclosed_reminder"),
        ).toHaveLength(1);
      } finally {
        await f.cleanup();
      }
    },
  );

  contract("respects the per-master switches (default on)", async () => {
    const f = await fixture();
    try {
      await f.register();
      await f.appointment(
        "2030-01-14T08:00:00Z",
        "2030-01-14T08:30:00Z",
        "confirmed",
      );
      expect(
        await getMasterPushPreferences(f.owner.client, f.workspaceId),
      ).toEqual({ morningSummary: true, closeDay: true });
      expect(
        await setMasterPushPreferences(f.owner.client, f.workspaceId, {
          morningSummary: false,
        }),
      ).toEqual({ morningSummary: false, closeDay: true });

      await f.enqueue("2030-01-14T06:30:00Z");
      expect(await f.rows()).toHaveLength(0);
      await f.enqueue("2030-01-14T19:00:00Z");
      expect((await f.rows()).map((r) => r.event)).toEqual(["close_day"]);

      // Switching it off after queueing also stops delivery.
      await setMasterPushPreferences(f.owner.client, f.workspaceId, {
        closeDay: false,
      });
      const [prepared] = await f.prepareAll("2030-01-14T19:01:00Z");
      expect(prepared).toEqual({ deliver: false });
    } finally {
      await f.cleanup();
    }
  });

  contract("preference RPCs require workspace membership", async () => {
    const f = await fixture();
    const other = await fixture();
    try {
      const denied = await f.anonymous.rpc("get_master_push_preferences", {
        p_workspace_id: f.workspaceId,
      });
      expect(denied.error?.code).toBe("42501");
      const crossRead = await other.owner.client.rpc(
        "get_master_push_preferences",
        { p_workspace_id: f.workspaceId },
      );
      expect(crossRead.error?.code).toBe("42501");
      const crossWrite = await other.owner.client.rpc(
        "set_master_push_preferences",
        { p_workspace_id: f.workspaceId, p_close_day: false },
      );
      expect(crossWrite.error?.code).toBe("42501");
      const direct = await f.owner.client
        .from("master_push_preferences")
        .select("*");
      expect(direct.error).not.toBeNull();
      const enqueueDenied = await f.owner.client.rpc(
        "enqueue_master_day_pushes",
      );
      expect(enqueueDenied.error).not.toBeNull();
    } finally {
      await f.cleanup();
      await other.cleanup();
    }
  });
});
