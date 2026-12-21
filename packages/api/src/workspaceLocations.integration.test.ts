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
  "lets a master label bookings with their own places only",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const suffix = randomUUID();
    const workspaceId = randomUUID();
    const otherWorkspaceId = randomUUID();
    const serviceId = randomUUID();
    const userIds: string[] = [];

    try {
      for (const [id, slug] of [
        [workspaceId, `places-${suffix}`],
        [otherWorkspaceId, `places-other-${suffix}`],
      ]) {
        expect(
          (
            await admin.from("workspaces").insert({
              id,
              name: "Places test",
              slug,
              timezone: "Europe/Prague",
            })
          ).error,
        ).toBeNull();
      }
      const owner = await createAuthenticatedTestUser({
        admin,
        email: `places-owner-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(owner.user.id);
      const outsider = await createAuthenticatedTestUser({
        admin,
        email: `places-outsider-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(outsider.user.id);
      await admin.from("workspace_members").insert([
        { role: "owner", user_id: owner.user.id, workspace_id: workspaceId },
        {
          role: "owner",
          user_id: outsider.user.id,
          workspace_id: otherWorkspaceId,
        },
      ]);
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

      const created = await owner.client
        .from("workspace_locations")
        .insert({ color: "blue", name: "Salon B", workspace_id: workspaceId })
        .select("id")
        .single();
      expect(created.error).toBeNull();
      const locationId = created.data?.id as string;
      const foreignPlace = await outsider.client
        .from("workspace_locations")
        .insert({
          color: "teal",
          name: "Elsewhere",
          workspace_id: otherWorkspaceId,
        })
        .select("id")
        .single();
      expect(foreignPlace.error).toBeNull();

      // Bad colours and names, and another master's workspace, are refused.
      for (const row of [
        { color: "black", name: "X", workspace_id: workspaceId },
        { color: "blue", name: " ", workspace_id: workspaceId },
        { color: "blue", name: "X", workspace_id: otherWorkspaceId },
      ]) {
        expect(
          (await owner.client.from("workspace_locations").insert(row)).error,
          JSON.stringify(row),
        ).not.toBeNull();
      }
      expect(
        (
          await outsider.client
            .from("workspace_locations")
            .select("id")
            .eq("workspace_id", workspaceId)
        ).data,
      ).toEqual([]);

      const booking = await owner.client.rpc(
        "create_master_booking_with_services",
        {
          p_idempotency_key: `places-${suffix}`,
          p_name: "Places Customer",
          p_service_ids: [serviceId],
          p_starts_at: "2030-01-07T08:00:00.000Z",
          p_workspace_id: workspaceId,
        },
      );
      expect(booking.error).toBeNull();
      const appointmentId = (booking.data as { id: string }).id;
      const listLocation = async () =>
        (
          await owner.client.rpc("list_master_appointments", {
            p_from_date: "2030-01-07",
            p_to_date: "2030-01-07",
            p_workspace_id: workspaceId,
          })
        ).data?.[0]?.location_id;

      expect(await listLocation()).toBeNull();
      const set = await owner.client.rpc("set_master_appointments_location", {
        p_appointment_ids: [appointmentId],
        p_location_id: locationId,
        p_workspace_id: workspaceId,
      });
      expect(set.error).toBeNull();
      expect(set.data).toBe(1);
      expect(await listLocation()).toBe(locationId);

      // A place of another workspace cannot be attached.
      const crossTenant = await owner.client.rpc(
        "set_master_appointments_location",
        {
          p_appointment_ids: [appointmentId],
          p_location_id: foreignPlace.data?.id as string,
          p_workspace_id: workspaceId,
        },
      );
      expect(crossTenant.error?.message).toContain("Place not found");
      const outsiderCall = await outsider.client.rpc(
        "set_master_appointments_location",
        { p_appointment_ids: [appointmentId], p_workspace_id: workspaceId },
      );
      expect(outsiderCall.error?.message).toContain("Workspace access denied");

      // Deleting the place keeps the booking and clears its label.
      expect(
        (
          await owner.client
            .from("workspace_locations")
            .delete()
            .eq("id", locationId)
        ).error,
      ).toBeNull();
      expect(await listLocation()).toBeNull();
      const stored = await admin
        .from("appointments")
        .select("workspace_id")
        .eq("id", appointmentId)
        .single();
      expect(stored.data?.workspace_id).toBe(workspaceId);
    } finally {
      await admin
        .from("workspaces")
        .delete()
        .in("id", [workspaceId, otherWorkspaceId]);
      for (const userId of userIds) await admin.auth.admin.deleteUser(userId);
    }
  },
  60_000,
);
