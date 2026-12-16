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

// Monday; Europe/Prague is UTC+1, so 10:00 local is 09:00Z.
const workDate = "2030-01-07";

type SlotOption = { starts_at: string; on_booking_grid: boolean };

/** Online (client) start times as local Prague "HH:MM". */
function onlineTimes(rows: readonly SlotOption[] | null) {
  return (rows ?? [])
    .filter((row) => row.on_booking_grid)
    .map((row) => {
      const date = new Date(row.starts_at);
      const hours = String(date.getUTCHours() + 1).padStart(2, "0");
      const minutes = String(date.getUTCMinutes()).padStart(2, "0");
      return `${hours}:${minutes}`;
    });
}

contract(
  "uses the service booking step before the workspace step",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const suffix = randomUUID();
    const workspaceId = randomUUID();
    const hourlyServiceId = randomUUID();
    const defaultServiceId = randomUUID();
    const userIds: string[] = [];

    try {
      expect(
        (
          await admin.from("workspaces").insert({
            booking_interval_minutes: 90,
            id: workspaceId,
            name: "Service step test",
            slug: `service-step-${suffix}`,
            timezone: "Europe/Prague",
          })
        ).error,
      ).toBeNull();
      const owner = await createAuthenticatedTestUser({
        admin,
        email: `service-step-owner-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(owner.user.id);
      expect(
        (
          await admin.from("workspace_members").insert({
            role: "owner",
            user_id: owner.user.id,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();
      expect(
        (
          await admin.from("services").insert([
            {
              booking_interval_minutes: 60,
              duration_minutes: 60,
              id: hourlyServiceId,
              name: "Manicure",
              price_amount: 800,
              workspace_id: workspaceId,
            },
            {
              duration_minutes: 60,
              id: defaultServiceId,
              name: "Pedicure",
              price_amount: 900,
              workspace_id: workspaceId,
            },
          ])
        ).error,
      ).toBeNull();
      expect(
        (
          await admin.from("availability_rules").insert({
            day_of_week: 1,
            end_local_time: "22:00",
            start_local_time: "10:00",
            valid_from: workDate,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();

      // A booking at 16:00 local on the 90-minute grid.
      const booking = await owner.client.rpc(
        "create_master_booking_with_services",
        {
          p_idempotency_key: `service-step-${suffix}`,
          p_name: "Grid Customer",
          p_service_ids: [defaultServiceId],
          p_starts_at: "2030-01-07T15:00:00.000Z",
          p_workspace_id: workspaceId,
        },
      );
      expect(booking.error).toBeNull();

      async function online(serviceIds: string[]) {
        const result = await owner.client.rpc(
          "get_master_slot_options_for_services",
          {
            p_date: workDate,
            p_service_ids: serviceIds,
            p_workspace_id: workspaceId,
          },
        );
        expect(result.error).toBeNull();
        return onlineTimes(result.data);
      }

      // Without its own step the service follows the workspace 1:30 grid, so
      // after the 16:00 booking the next online times are 17:30, 19:00, 20:30.
      expect(await online([defaultServiceId])).toEqual([
        "10:00",
        "11:30",
        "13:00",
        "14:30",
        "17:30",
        "19:00",
        "20:30",
      ]);

      // A one-hour step shows every free hour.
      expect(await online([hourlyServiceId])).toEqual([
        "10:00",
        "11:00",
        "12:00",
        "13:00",
        "14:00",
        "15:00",
        "17:00",
        "18:00",
        "19:00",
        "20:00",
        "21:00",
      ]);

      // Several services use the finest step among them.
      expect(await online([hourlyServiceId, defaultServiceId])).toEqual([
        "10:00",
        "11:00",
        "12:00",
        "13:00",
        "14:00",
        "17:00",
        "18:00",
        "19:00",
        "20:00",
      ]);

      const invalid = await admin
        .from("services")
        .update({ booking_interval_minutes: 7 })
        .eq("id", hourlyServiceId);
      expect(invalid.error?.message).toContain(
        "services_booking_interval_minutes_check",
      );
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
      for (const userId of userIds) await admin.auth.admin.deleteUser(userId);
    }
  },
  60_000,
);
