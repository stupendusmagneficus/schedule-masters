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

contract(
  "lets a master give a percent or amount discount on an existing visit",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const suffix = randomUUID();
    const workspaceId = randomUUID();
    const serviceId = randomUUID();
    const userIds: string[] = [];

    try {
      expect(
        (
          await admin.from("workspaces").insert({
            id: workspaceId,
            name: "Discount test",
            slug: `discount-${suffix}`,
            timezone: "Europe/Prague",
          })
        ).error,
      ).toBeNull();
      const owner = await createAuthenticatedTestUser({
        admin,
        email: `discount-owner-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(owner.user.id);
      const outsider = await createAuthenticatedTestUser({
        admin,
        email: `discount-outsider-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(outsider.user.id);
      await admin.from("workspace_members").insert({
        role: "owner",
        user_id: owner.user.id,
        workspace_id: workspaceId,
      });
      await admin.from("services").insert({
        duration_minutes: 60,
        id: serviceId,
        name: "Manicure",
        price_amount: 1500,
        workspace_id: workspaceId,
      });
      await admin.from("availability_rules").insert({
        day_of_week: 1,
        end_local_time: "18:00",
        start_local_time: "09:00",
        valid_from: "2030-01-07",
        workspace_id: workspaceId,
      });
      const booking = await owner.client.rpc(
        "create_master_booking_with_services",
        {
          p_idempotency_key: `discount-${suffix}`,
          p_name: "Discount Customer",
          p_service_ids: [serviceId],
          p_starts_at: "2030-01-07T08:00:00.000Z",
          p_workspace_id: workspaceId,
        },
      );
      expect(booking.error).toBeNull();
      const appointmentId = (booking.data as { id: string }).id;
      const discount = (extra: {
        p_discount_amount?: number;
        p_discount_percent?: number;
      }) =>
        owner.client.rpc("set_master_appointment_discount", {
          p_appointment_id: appointmentId,
          p_workspace_id: workspaceId,
          ...extra,
        });

      expect((await discount({ p_discount_percent: 10 })).data).toMatchObject({
        discountPercent: 10,
        listPriceAmount: 1500,
        priceAmount: 1350,
      });
      // An amount replaces the percent and is computed from the list price.
      expect((await discount({ p_discount_amount: 200 })).data).toMatchObject({
        discountPercent: null,
        listPriceAmount: 1500,
        priceAmount: 1300,
      });
      // No discount restores the list price.
      expect((await discount({})).data).toMatchObject({
        discountPercent: null,
        priceAmount: 1500,
      });

      const invalid = [
        { p_discount_amount: 1600 },
        { p_discount_amount: -1 },
        { p_discount_amount: 1.005 },
        { p_discount_percent: 101 },
        { p_discount_amount: 10, p_discount_percent: 10 },
      ];
      for (const extra of invalid) {
        expect(
          (await discount(extra)).error,
          JSON.stringify(extra),
        ).not.toBeNull();
      }

      const foreign = await outsider.client.rpc(
        "set_master_appointment_discount",
        {
          p_appointment_id: appointmentId,
          p_discount_percent: 50,
          p_workspace_id: workspaceId,
        },
      );
      expect(foreign.error?.message).toContain("Workspace access denied");

      const stored = await admin
        .from("appointments")
        .select("price_amount_snapshot")
        .eq("id", appointmentId)
        .single();
      expect(Number(stored.data?.price_amount_snapshot)).toBe(1500);
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
      for (const userId of userIds) await admin.auth.admin.deleteUser(userId);
    }
  },
  60_000,
);
