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

contract("keeps the price before a discount on one service", async () => {
  if (!url || !publishableKey || !serviceRoleKey) return;
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const suffix = randomUUID();
  const workspaceId = randomUUID();
  const [manicure, pedicure] = [randomUUID(), randomUUID()];
  const userIds: string[] = [];

  try {
    await admin.from("workspaces").insert({
      id: workspaceId,
      name: "Line discount test",
      slug: `line-discount-${suffix}`,
      timezone: "Europe/Prague",
    });
    const createUser = async (role: string) => {
      const user = await createAuthenticatedTestUser({
        admin,
        email: `line-${role}-${suffix}@example.test`,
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
    await admin.from("services").insert([
      {
        duration_minutes: 60,
        id: manicure,
        name: "Manicure",
        price_amount: 1200,
        workspace_id: workspaceId,
      },
      {
        duration_minutes: 60,
        id: pedicure,
        name: "Pedicure",
        price_amount: 1000,
        workspace_id: workspaceId,
      },
    ]);
    await admin.from("availability_rules").insert({
      day_of_week: 1,
      end_local_time: "18:00",
      start_local_time: "09:00",
      valid_from: "2030-01-07",
      workspace_id: workspaceId,
    });

    const booked = await owner.client.rpc(
      "create_master_booking_with_services",
      {
        p_idempotency_key: `line-${suffix}`,
        p_name: "Customer",
        p_price_amounts: [600, 1000],
        p_service_ids: [manicure, pedicure],
        p_starts_at: "2030-01-07T08:00:00.000Z",
        p_workspace_id: workspaceId,
      },
    );
    expect(booked.error).toBeNull();
    const visitId = (booked.data as { id: string }).id;
    const setListPrices = (
      prices: number[],
      client: typeof owner.client = owner.client,
    ) =>
      client.rpc("set_master_appointment_line_list_prices", {
        p_appointment_ids: [visitId],
        p_list_prices: prices,
        p_workspace_id: workspaceId,
      });
    const loadPrices = async () => {
      const lines = await owner.client.rpc("list_master_appointment_services", {
        p_appointment_id: visitId,
        p_workspace_id: workspaceId,
      });
      expect(lines.error).toBeNull();
      return lines.data?.map((line) => [
        line.price_amount,
        line.list_price_amount,
      ]);
    };

    expect((await setListPrices([1200, 1000])).error).toBeNull();
    expect(await loadPrices()).toEqual([
      [600, 1200],
      [1000, null],
    ]);

    // The visit discount applies on top of the discounted lines.
    const visit = await owner.client.rpc("set_master_appointment_discount", {
      p_appointment_id: visitId,
      p_discount_percent: 10,
      p_workspace_id: workspaceId,
    });
    expect(visit.data).toMatchObject({
      listPriceAmount: 1600,
      priceAmount: 1440,
    });

    expect((await setListPrices([1200])).error).not.toBeNull();
    expect((await setListPrices([-1, 1000])).error).not.toBeNull();
    expect(
      (await setListPrices([1200, 1000], outsider.client)).error,
    ).not.toBeNull();

    // Saving the services again starts from lines without a discount.
    const edited = await owner.client.rpc(
      "update_master_appointment_services",
      {
        p_appointment_id: visitId,
        p_service_ids: [manicure, pedicure],
        p_workspace_id: workspaceId,
      },
    );
    expect(edited.error).toBeNull();
    expect(await loadPrices()).toEqual([
      [1200, null],
      [1000, null],
    ]);
  } finally {
    await admin.from("workspaces").delete().eq("id", workspaceId);
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  }
});
