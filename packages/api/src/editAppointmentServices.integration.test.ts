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
  "lets a master change the services of a visit and keeps its discount",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const suffix = randomUUID();
    const workspaceId = randomUUID();
    const [manicure, pedicure, design] = [
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ];
    const userIds: string[] = [];

    try {
      expect(
        (
          await admin.from("workspaces").insert({
            id: workspaceId,
            name: "Edit services test",
            slug: `edit-services-${suffix}`,
            timezone: "Europe/Prague",
          })
        ).error,
      ).toBeNull();
      const owner = await createAuthenticatedTestUser({
        admin,
        email: `edit-owner-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(owner.user.id);
      const outsider = await createAuthenticatedTestUser({
        admin,
        email: `edit-outsider-${suffix}@example.test`,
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
      await admin.from("services").insert([
        {
          duration_minutes: 60,
          id: manicure,
          name: "Manicure",
          price_amount: 1000,
          workspace_id: workspaceId,
        },
        {
          duration_minutes: 90,
          id: pedicure,
          name: "Pedicure",
          price_amount: 1200,
          workspace_id: workspaceId,
        },
        {
          duration_minutes: 30,
          id: design,
          name: "Design",
          price_amount: 300,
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
      const book = async (key: string, startsAt: string, discount?: number) => {
        const result = await owner.client.rpc(
          "create_master_booking_with_services",
          {
            p_discount_percent: discount,
            p_idempotency_key: `${key}-${suffix}`,
            p_name: `Customer ${key}`,
            p_service_ids: [manicure],
            p_starts_at: startsAt,
            p_workspace_id: workspaceId,
          },
        );
        expect(result.error).toBeNull();
        return (result.data as { id: string }).id;
      };
      // 09:00–10:00 with 10 %, next booking at 10:30.
      const visitId = await book("visit", "2030-01-07T08:00:00.000Z", 10);
      await book("next", "2030-01-07T09:30:00.000Z");
      const edit = (serviceIds: string[], extra: object = {}) =>
        owner.client.rpc("update_master_appointment_services", {
          p_appointment_id: visitId,
          p_service_ids: serviceIds,
          p_workspace_id: workspaceId,
          ...extra,
        });

      // Pedicure instead of manicure still ends before 10:30.
      const changed = await edit([pedicure]);
      expect(changed.error).toBeNull();
      expect(changed.data).toMatchObject({
        discountPercent: 10,
        durationMinutes: 90,
        endsAt: "2030-01-07T09:30:00+00:00",
        listPriceAmount: 1200,
        priceAmount: 1080,
        serviceName: "Pedicure",
      });
      const lines = await admin
        .from("appointment_services")
        .select("service_id, price_amount_snapshot")
        .eq("appointment_id", visitId)
        .order("position");
      expect(lines.data?.map((line) => line.service_id)).toEqual([pedicure]);

      // A longer visit overlapping the next booking needs a confirmation.
      const longer = await edit([pedicure, design]);
      expect(longer.error?.message).toContain(
        "Selected time is no longer available",
      );
      const confirmed = await edit([pedicure, design], {
        p_allow_overlap: true,
      });
      expect(confirmed.error).toBeNull();
      expect(confirmed.data).toMatchObject({
        durationMinutes: 120,
        overlapAllowed: true,
        priceAmount: 1350,
      });

      // Custom line prices and repeats work as at booking time.
      const repeated = await edit([design, design], {
        p_price_amounts: [250, 300],
      });
      expect(repeated.error).toBeNull();
      expect(repeated.data).toMatchObject({
        durationMinutes: 60,
        listPriceAmount: 550,
        priceAmount: 495,
      });

      expect((await edit([])).error).not.toBeNull();
      expect((await edit([randomUUID()])).error?.message).toContain(
        "unavailable",
      );
      const foreign = await outsider.client.rpc(
        "update_master_appointment_services",
        {
          p_appointment_id: visitId,
          p_service_ids: [manicure],
          p_workspace_id: workspaceId,
        },
      );
      expect(foreign.error?.message).toContain("Workspace access denied");
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
      for (const userId of userIds) await admin.auth.admin.deleteUser(userId);
    }
  },
  60_000,
);
