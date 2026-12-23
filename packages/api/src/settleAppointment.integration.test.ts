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

contract("closes a visit with a discount and without a debt", async () => {
  if (!url || !publishableKey || !serviceRoleKey) return;
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const suffix = randomUUID();
  const workspaceId = randomUUID();
  const customerId = randomUUID();
  const userIds: string[] = [];

  try {
    await admin.from("workspaces").insert({
      id: workspaceId,
      name: "Settle test",
      slug: `settle-${suffix}`,
      timezone: "Europe/Prague",
    });
    const createUser = async (role: string) => {
      const user = await createAuthenticatedTestUser({
        admin,
        email: `settle-${role}-${suffix}@example.test`,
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
      id: customerId,
      name: "Customer",
      workspace_id: workspaceId,
    });
    let hour = 8;
    const visit = async (
      status: "completed" | "confirmed" = "completed",
      day = "2026-01-05",
    ) => {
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
          source: "master_created",
          starts_at: startsAt,
          status,
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      expect(inserted.error).toBeNull();
      return (inserted.data as { id: string }).id;
    };
    const settle = (
      id: string,
      amount: number,
      extra: {
        p_discount_amount?: number;
        p_discount_percent?: number;
        p_method?: "cash" | "card";
      } = {},
      client: typeof owner.client = owner.client,
    ) =>
      client.rpc("settle_master_appointment", {
        p_amount: amount,
        p_appointment_id: id,
        ...extra,
      });

    // 100 % and 0: nothing to pay, no payment row and no method needed.
    const free = await visit();
    expect(
      (await settle(free, 0, { p_discount_percent: 100 })).data,
    ).toMatchObject({
      discountPercent: 100,
      listPriceAmount: 1400,
      paidAmount: 0,
      payment: null,
      priceAmount: 0,
    });

    // Less than the price: the rest becomes a discount.
    const less = await visit();
    const paidLess = await settle(less, 1300, { p_method: "card" });
    expect(paidLess.data).toMatchObject({
      discountPercent: null,
      listPriceAmount: 1400,
      paidAmount: 1300,
      payment: { amount: 1300, method: "card" },
      priceAmount: 1300,
    });
    // Cancelling that payment brings the full price back.
    const paymentId = (paidLess.data as { payment: { id: string } }).payment.id;
    expect(
      (
        await outsider.client.rpc("unsettle_master_appointment_payment", {
          p_payment_id: paymentId,
        })
      ).error,
    ).not.toBeNull();
    expect(
      (
        await owner.client.rpc("unsettle_master_appointment_payment", {
          p_payment_id: paymentId,
        })
      ).data,
    ).toMatchObject({ paidAmount: 0, priceAmount: 1400 });

    // Two payments: the second one takes the discount of the first away.
    const split = await visit();
    await settle(split, 700, { p_method: "cash" });
    expect((await settle(split, 700, { p_method: "card" })).data).toMatchObject(
      { paidAmount: 1400, priceAmount: 1400 },
    );

    // A percent stays, also with a tip on top.
    const tip = await visit();
    expect(
      (await settle(tip, 1300, { p_discount_percent: 10, p_method: "cash" }))
        .data,
    ).toMatchObject({
      discountPercent: 10,
      paidAmount: 1300,
      priceAmount: 1260,
    });

    // A failed payment must not leave a changed price.
    const failed = await visit();
    expect(
      (await settle(failed, 1000, { p_discount_percent: 20 })).error,
    ).not.toBeNull();
    const unchanged = await admin
      .from("appointments")
      .select("price_amount_snapshot, discount_percent")
      .eq("id", failed)
      .single();
    expect(unchanged.data).toEqual({
      discount_percent: null,
      price_amount_snapshot: 1400,
    });

    expect((await settle(failed, -1)).error).not.toBeNull();
    expect(
      (await settle(failed, 100, { p_method: "cash" }, outsider.client)).error,
    ).not.toBeNull();

    // A visit is completed together with its payment, or not at all.
    const status = async (id: string) =>
      (await admin.from("appointments").select("status").eq("id", id).single())
        .data?.status;
    const open = await visit("confirmed");
    expect((await settle(open, 1400)).error).not.toBeNull();
    expect(await status(open)).toBe("confirmed");
    expect((await settle(open, 1400, { p_method: "cash" })).data).toMatchObject(
      { paidAmount: 1400, priceAmount: 1400 },
    );
    expect(await status(open)).toBe("completed");

    const future = await visit("confirmed", "2030-02-04");
    expect(
      (await settle(future, 1400, { p_method: "cash" })).error,
    ).not.toBeNull();
    expect(await status(future)).toBe("confirmed");
  } finally {
    await admin.from("workspaces").delete().eq("id", workspaceId);
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  }
});
