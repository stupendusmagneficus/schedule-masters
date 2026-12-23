import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

const FUTURE = "2030-02-04T10:00:00.000Z";

contract("moves, cancels and deletes finished visits", async () => {
  if (!url || !publishableKey || !serviceRoleKey) return;
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const suffix = randomUUID();
  const workspaceId = randomUUID();
  const customerId = randomUUID();
  const userIds: string[] = [];

  try {
    await admin.from("workspaces").insert({
      id: workspaceId,
      name: "Finished visits test",
      slug: `finished-${suffix}`,
      timezone: "Europe/Prague",
    });
    const createUser = async (role: string) => {
      const user = await createAuthenticatedTestUser({
        admin,
        email: `finished-${role}-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(user.user.id);
      return user;
    };
    const owner = await createUser("owner");
    const outsider = await createUser("outsider");
    await admin.from("workspace_members").insert({
      role: "owner",
      user_id: owner.user.id,
      workspace_id: workspaceId,
    });
    await admin.from("customers").insert({
      email: `finished-client-${suffix}@example.test`,
      id: customerId,
      name: "Customer",
      workspace_id: workspaceId,
    });
    // EET is on, so cash payments and their cancellations are registered.
    const eet = {
      p_eic: "CZ00000019",
      p_environment: "playground" as const,
      p_unit_id: 141,
      p_workspace_id: workspaceId,
    };
    await owner.client.rpc("save_master_eet_settings", {
      ...eet,
      p_enabled: false,
    });
    await admin.rpc("store_eet_certificate", {
      p_certificate: { p12: "x", password: "y" },
      p_certificate_eic: "CZ00000019",
      p_not_after: "2031-01-01T00:00:00Z",
      p_workspace_id: workspaceId,
    });
    expect(
      (
        await owner.client.rpc("save_master_eet_settings", {
          ...eet,
          p_enabled: true,
        })
      ).error,
    ).toBeNull();

    let hour = 8;
    const visit = async (
      status: "completed" | "confirmed" | "no_show" = "completed",
      extra: {
        day?: string;
        source?: "master_created" | "public_booking";
      } = {},
    ) => {
      const day = extra.day ?? "2026-01-05";
      const startsAt = `${day}T${String(hour).padStart(2, "0")}:00:00.000Z`;
      hour += 1;
      const endsAt = `${day}T${String(hour).padStart(2, "0")}:00:00.000Z`;
      const inserted = await admin
        .from("appointments")
        .insert({
          currency_snapshot: "CZK",
          customer_id: customerId,
          duration_minutes_snapshot: 60,
          ends_at: endsAt,
          occupied_range: `[${startsAt},${endsAt})`,
          price_amount_snapshot: 1400,
          service_name_snapshot: "Manicure",
          source: extra.source ?? "master_created",
          starts_at: startsAt,
          status,
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      expect(inserted.error).toBeNull();
      return (inserted.data as { id: string }).id;
    };
    const pay = async (id: string, amount: number) => {
      const settled = await owner.client.rpc("settle_master_appointment", {
        p_amount: amount,
        p_appointment_id: id,
        p_method: "cash",
      });
      expect(settled.error).toBeNull();
      return (settled.data as { payment: { id: string } }).payment.id;
    };
    const move = (
      id: string,
      startsAt: string,
      extra: { p_cancel_payment?: boolean } = {},
      client: typeof owner.client = owner.client,
    ) =>
      client.rpc("reschedule_master_appointment", {
        p_allow_overlap: true,
        p_appointment_id: id,
        p_starts_at: startsAt,
        p_workspace_id: workspaceId,
        ...extra,
      });
    const remove = (id: string, client: typeof owner.client = owner.client) =>
      client.rpc("delete_master_appointment", {
        p_appointment_id: id,
        p_workspace_id: workspaceId,
      });
    const read = async (id: string) =>
      (
        await admin
          .from("appointments")
          .select("starts_at, status, paid_amount, price_amount_snapshot")
          .eq("id", id)
          .maybeSingle()
      ).data;
    // The registered sale and its cancellation, oldest first.
    const eetAmounts = async (paymentId: string) => {
      const ledger = await admin
        .from("appointment_payments")
        .select("id, amount")
        .or(`id.eq.${paymentId},voids_payment_id.eq.${paymentId}`);
      const messages = await admin
        .from("eet_messages")
        .select("amount")
        .in(
          "payment_id",
          (ledger.data ?? []).map((row) => row.id),
        );
      return (messages.data ?? [])
        .map((row) => Number(row.amount))
        .sort((a, b) => b - a);
    };

    // To another past time: still completed, the money stays.
    const wrongTime = await visit();
    const wrongTimePayment = await pay(wrongTime, 1400);
    expect(
      (await move(wrongTime, "2026-01-06T10:00:00.000Z")).error,
    ).toBeNull();
    expect(await read(wrongTime)).toMatchObject({
      paid_amount: 1400,
      starts_at: "2026-01-06T10:00:00+00:00",
      status: "completed",
    });
    expect(await eetAmounts(wrongTimePayment)).toEqual([1400]);

    // To the future: only after the master agrees to cancel the payment. The
    // discount made up by the lower payment goes away with it.
    const early = await visit();
    const earlyPayment = await pay(early, 1300);
    expect((await move(early, FUTURE)).error?.message).toContain(
      "cancels its payment",
    );
    expect(await read(early)).toMatchObject({
      paid_amount: 1300,
      status: "completed",
    });
    expect(
      (await move(early, FUTURE, { p_cancel_payment: true })).data,
    ).toMatchObject({ status: "confirmed" });
    expect(await read(early)).toMatchObject({
      paid_amount: 0,
      price_amount_snapshot: 1400,
      status: "confirmed",
    });
    expect(await eetAmounts(earlyPayment)).toEqual([1300, -1300]);

    const missed = await visit("no_show");
    expect((await move(missed, "2030-02-05T10:00:00.000Z")).data).toMatchObject(
      { status: "confirmed" },
    );

    // Cancelling keeps the visit in the history without its money and sends
    // no email about a visit that is already over.
    const cancelled = await visit();
    const cancelledPayment = await pay(cancelled, 1400);
    await admin
      .from("appointments")
      .update({ customer_notification_consent_at: new Date().toISOString() })
      .eq("id", cancelled);
    const cancel = await owner.client.rpc("set_appointment_status", {
      p_appointment_id: cancelled,
      p_status: "cancelled_by_master",
    });
    expect(cancel.error).toBeNull();
    expect(await read(cancelled)).toMatchObject({
      paid_amount: 0,
      status: "cancelled_by_master",
    });
    expect(await eetAmounts(cancelledPayment)).toEqual([1400, -1400]);
    const emails = await admin
      .from("booking_decision_email_outbox")
      .select("decision")
      .eq("appointment_id", cancelled)
      .eq("decision", "cancelled_by_master");
    expect(emails.data).toEqual([]);
    expect((await move(cancelled, FUTURE)).error?.message).toContain(
      "Cancelled appointments cannot be rescheduled",
    );

    // Totals typed in old app builds are balanced too, also when lowered.
    const legacy = await visit();
    for (const total of [900, 400]) {
      await owner.client.rpc("set_master_appointment_paid_amount", {
        p_appointment_id: legacy,
        p_paid_amount: total,
      });
    }
    await owner.client.rpc("set_appointment_status", {
      p_appointment_id: legacy,
      p_status: "cancelled_by_master",
    });
    expect(await read(legacy)).toMatchObject({ paid_amount: 0 });

    // Deleting removes the visit; the sale and its cancellation still reach EET.
    const mistake = await visit();
    const mistakePayment = await pay(mistake, 1400);
    expect((await remove(mistake, outsider.client)).error).not.toBeNull();
    expect(
      (await move(mistake, FUTURE, {}, outsider.client)).error,
    ).not.toBeNull();
    expect((await remove(mistake)).error).toBeNull();
    expect(await read(mistake)).toBeNull();
    expect(await eetAmounts(mistakePayment)).toEqual([1400, -1400]);
    expect((await remove(mistake)).error).not.toBeNull();

    // An online client who still expects the visit must be told first.
    const online = await visit("confirmed", {
      day: "2030-02-11",
      source: "public_booking",
    });
    expect((await remove(online)).error?.message).toContain(
      "Cancel an upcoming",
    );
    await owner.client.rpc("set_appointment_status", {
      p_appointment_id: online,
      p_status: "cancelled_by_master",
    });
    expect((await remove(online)).error).toBeNull();
  } finally {
    await admin.from("workspaces").delete().eq("id", workspaceId);
    // Payments of deleted visits go away with the workspace.
    const orphans = await admin
      .from("appointment_payments")
      .select("id")
      .eq("workspace_id", workspaceId);
    expect(orphans.data).toEqual([]);
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  }
});
