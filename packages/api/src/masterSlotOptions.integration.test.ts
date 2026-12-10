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

function gridStarts(rows: readonly SlotOption[] | null) {
  return (rows ?? [])
    .filter((row) => row.on_booking_grid)
    .map((row) => new Date(row.starts_at).toISOString());
}

contract(
  "flags master quarter-hour slots that match the online booking interval",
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
            booking_interval_minutes: 90,
            id: workspaceId,
            name: "Slot grid test",
            slug: `slot-grid-${suffix}`,
            timezone: "Europe/Prague",
          })
        ).error,
      ).toBeNull();
      const owner = await createAuthenticatedTestUser({
        admin,
        email: `slot-grid-owner-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(owner.user.id);
      const outsider = await createAuthenticatedTestUser({
        admin,
        email: `slot-grid-outsider-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(outsider.user.id);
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
          await admin.from("services").insert({
            duration_minutes: 60,
            id: serviceId,
            name: "Manicure",
            price_amount: 800,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();
      expect(
        (
          await admin.from("availability_rules").insert({
            day_of_week: 1,
            end_local_time: "17:00",
            start_local_time: "10:00",
            valid_from: workDate,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();

      const params = {
        p_date: workDate,
        p_service_ids: [serviceId],
        p_workspace_id: workspaceId,
      };
      const options = await owner.client.rpc(
        "get_master_slot_options_for_services",
        params,
      );
      expect(options.error).toBeNull();
      // Every quarter-hour from 10:00 to 16:00 local stays bookable.
      expect(options.data).toHaveLength(25);
      expect(gridStarts(options.data)).toEqual([
        "2030-01-07T09:00:00.000Z",
        "2030-01-07T10:30:00.000Z",
        "2030-01-07T12:00:00.000Z",
        "2030-01-07T13:30:00.000Z",
        "2030-01-07T15:00:00.000Z",
      ]);
      const legacy = await owner.client.rpc(
        "get_master_available_slots_for_services",
        params,
      );
      expect(legacy.data?.map((row) => row.starts_at)).toEqual(
        options.data?.map((row) => row.starts_at),
      );

      // An off-grid booking at 10:45 local removes both nearby online times.
      const booking = await owner.client.rpc(
        "create_master_booking_with_services",
        {
          p_idempotency_key: `slot-grid-${suffix}`,
          p_name: "Off-grid Customer",
          p_service_ids: [serviceId],
          p_starts_at: "2030-01-07T09:45:00.000Z",
          p_workspace_id: workspaceId,
        },
      );
      expect(booking.error).toBeNull();
      const appointmentId = (booking.data as { id: string }).id;
      const afterBooking = await owner.client.rpc(
        "get_master_slot_options_for_services",
        params,
      );
      expect(gridStarts(afterBooking.data)).toEqual([
        "2030-01-07T12:00:00.000Z",
        "2030-01-07T13:30:00.000Z",
        "2030-01-07T15:00:00.000Z",
      ]);

      // Rescheduling ignores the booking itself, so its grid times return.
      const reschedule = await owner.client.rpc(
        "get_master_reschedule_slot_options",
        {
          p_appointment_id: appointmentId,
          p_date: workDate,
          p_workspace_id: workspaceId,
        },
      );
      expect(reschedule.error).toBeNull();
      expect(reschedule.data).toHaveLength(25);
      expect(gridStarts(reschedule.data)).toContain("2030-01-07T09:00:00.000Z");
      expect(
        reschedule.data?.some(
          (row) =>
            new Date(row.starts_at).toISOString() ===
              "2030-01-07T09:45:00.000Z" && !row.on_booking_grid,
        ),
      ).toBe(true);

      const foreign = await outsider.client.rpc(
        "get_master_slot_options_for_services",
        params,
      );
      expect(foreign.error?.message).toContain("Workspace access denied");
      const foreignReschedule = await outsider.client.rpc(
        "get_master_reschedule_slot_options",
        {
          p_appointment_id: appointmentId,
          p_date: workDate,
          p_workspace_id: workspaceId,
        },
      );
      expect(foreignReschedule.error?.message).toContain(
        "Workspace access denied",
      );
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
      for (const userId of userIds) await admin.auth.admin.deleteUser(userId);
    }
  },
  60_000,
);
