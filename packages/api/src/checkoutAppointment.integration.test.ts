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

type Line = {
  listPrice: number;
  position: number | null;
  price: number;
  serviceId: string | null;
};

contract("takes payment for each service with a tip", async () => {
  if (!url || !publishableKey || !serviceRoleKey) return;
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const suffix = randomUUID();
  const workspaceId = randomUUID();
  const customerId = randomUUID();
  const manicure = randomUUID();
  const brows = randomUUID();
  const userIds: string[] = [];

  try {
    await admin.from("workspaces").insert({
      id: workspaceId,
      name: "Checkout test",
      slug: `checkout-${suffix}`,
      timezone: "Europe/Prague",
    });
    const createUser = async (role: string) => {
      const user = await createAuthenticatedTestUser({
        admin,
        email: `checkout-${role}-${suffix}@example.test`,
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
    const services = await admin.from("services").insert(
      [
        { id: manicure, name: "Manicure", price_amount: 1400 },
        { id: brows, name: "Brows", price_amount: 500 },
      ].map((service) => ({
        ...service,
        currency: "CZK",
        duration_minutes: 60,
        workspace_id: workspaceId,
      })),
    );
    expect(services.error).toBeNull();
    let hour = 8;
    const visit = async (day = "2026-01-05") => {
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
          service_id: manicure,
          service_name_snapshot: "Manicure",
          source: "master_created",
          starts_at: startsAt,
          status: "confirmed",
          workspace_id: workspaceId,
        })
        .select("id, ends_at")
        .single();
      expect(inserted.error).toBeNull();
      return inserted.data as { ends_at: string; id: string };
    };
    const saved: Line = {
      listPrice: 1400,
      position: 1,
      price: 1400,
      serviceId: manicure,
    };
    const added: Line = {
      listPrice: 500,
      position: null,
      price: 500,
      serviceId: brows,
    };
    const checkout = (
      id: string,
      lines: Line[],
      amount: number,
      tip = 0,
      method: "card" | "cash" | null = "cash",
      client: typeof owner.client = owner.client,
    ) =>
      client.rpc("checkout_master_appointment", {
        p_amount: amount,
        p_appointment_id: id,
        p_lines: lines,
        p_tip_amount: tip,
        ...(method ? { p_method: method } : {}),
      });
    const readLines = async (id: string) =>
      (
        await admin
          .from("appointment_services")
          .select(
            "position, service_id, price_amount_snapshot, list_price_amount_snapshot",
          )
          .eq("appointment_id", id)
          .order("position")
      ).data;
    const readVisit = async (id: string) =>
      (
        await admin
          .from("appointments")
          .select("status, ends_at, price_amount_snapshot, paid_amount")
          .eq("id", id)
          .single()
      ).data;

    // Each service with its own discount, one added on the spot, and a tip.
    const full = await visit();
    const lines = [
      { ...saved, price: 1300 },
      { ...added, price: 400 },
    ];
    const paid = await checkout(full.id, lines, 1800, 100, "card");
    expect(paid.error).toBeNull();
    expect(paid.data).toMatchObject({
      discountPercent: null,
      listPriceAmount: 1700,
      paidAmount: 1800,
      payment: { amount: 1800, method: "card", tipAmount: 100 },
      priceAmount: 1700,
      serviceName: "Manicure + Brows",
      tipAmount: 100,
    });
    expect(await readLines(full.id)).toEqual([
      {
        list_price_amount_snapshot: 1400,
        position: 1,
        price_amount_snapshot: 1300,
        service_id: manicure,
      },
      {
        list_price_amount_snapshot: 500,
        position: 2,
        price_amount_snapshot: 400,
        service_id: brows,
      },
    ]);
    // The added service does not move the end of the visit.
    expect(await readVisit(full.id)).toMatchObject({
      ends_at: full.ends_at,
      status: "completed",
    });

    // Cancelling takes the tip back and keeps the prices of the services.
    const paymentId = (paid.data as { payment: { id: string } }).payment.id;
    const voided = await owner.client.rpc(
      "unsettle_master_appointment_payment",
      { p_payment_id: paymentId },
    );
    expect(voided.data).toMatchObject({
      paidAmount: 0,
      priceAmount: 1700,
      tipAmount: 0,
    });
    // The same service twice, in a new order; the brows are removed.
    const again = [
      { ...added, listPrice: 1400, price: 700, serviceId: manicure },
      { ...saved, price: 1400 },
    ];
    expect((await checkout(full.id, again, 2100)).data).toMatchObject({
      paidAmount: 2100,
      priceAmount: 2100,
      serviceName: "Manicure + Manicure",
    });

    // Less than the services cost: a discount, and the tip is not mixed in.
    const less = await visit();
    const paidLess = await checkout(less.id, [saved], 1300, 50);
    expect(paidLess.data).toMatchObject({
      listPriceAmount: 1400,
      paidAmount: 1300,
      priceAmount: 1250,
      tipAmount: 50,
    });
    const lessId = (paidLess.data as { payment: { id: string } }).payment.id;
    expect(
      (
        await owner.client.rpc("unsettle_master_appointment_payment", {
          p_payment_id: lessId,
        })
      ).data,
    ).toMatchObject({ paidAmount: 0, priceAmount: 1400 });

    // Moving the paid visit to the future takes back both the tip and the
    // discount that came from the payment.
    const moved = await visit();
    await checkout(moved.id, [saved], 1300, 50);
    const reopened = await owner.client.rpc("reschedule_master_appointment", {
      p_allow_overlap: true,
      p_appointment_id: moved.id,
      p_cancel_payment: true,
      p_starts_at: "2030-02-05T10:00:00.000Z",
      p_workspace_id: workspaceId,
    });
    expect(reopened.error).toBeNull();
    expect(await readVisit(moved.id)).toMatchObject({
      paid_amount: 0,
      price_amount_snapshot: 1400,
      status: "confirmed",
    });
    const tips = await admin
      .from("appointment_payments")
      .select("tip_amount")
      .eq("appointment_id", moved.id);
    expect(tips.data?.map((row) => Number(row.tip_amount)).sort()).toEqual([
      -50, 50,
    ]);

    // 100 % off needs no method and leaves no payment.
    const free = await visit();
    expect(
      (await checkout(free.id, [{ ...saved, price: 0 }], 0, 0, null)).data,
    ).toMatchObject({ paidAmount: 0, payment: null, priceAmount: 0 });

    // Nothing is saved when one part is refused.
    const refused = await visit();
    for (const attempt of [
      checkout(refused.id, [saved], 1400, 0, null),
      checkout(refused.id, [saved], 100, 200),
      checkout(refused.id, [saved], -1),
      checkout(refused.id, [], 1400),
      checkout(refused.id, [saved, saved], 2800),
      checkout(refused.id, [{ ...saved, position: 2 }], 1400),
      checkout(refused.id, [{ ...saved, serviceId: brows }], 1400),
      checkout(refused.id, [{ ...saved, price: 1500 }], 1500),
      checkout(refused.id, [{ ...added, serviceId: randomUUID() }], 500),
      checkout(refused.id, [saved], 1400, 0, "cash", outsider.client),
    ]) {
      expect((await attempt).error).not.toBeNull();
    }
    expect(await readVisit(refused.id)).toMatchObject({
      paid_amount: 0,
      price_amount_snapshot: 1400,
      status: "confirmed",
    });
    expect(await readLines(refused.id)).toHaveLength(1);

    const future = await visit("2030-02-04");
    expect((await checkout(future.id, [saved], 1400)).error).not.toBeNull();
  } finally {
    await admin.from("workspaces").delete().eq("id", workspaceId);
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  }
});
