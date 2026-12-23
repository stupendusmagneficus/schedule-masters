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
  "keeps bookings without a client in the calendar but out of the reports",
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
        [workspaceId, `titled-${suffix}`],
        [otherWorkspaceId, `titled-other-${suffix}`],
      ]) {
        const workspace = await admin.from("workspaces").insert({
          id,
          name: "Titled test",
          slug,
          timezone: "Europe/Prague",
        });
        expect(workspace.error).toBeNull();
      }
      const [owner, outsider] = await Promise.all(
        ["owner", "outsider"].map((name) =>
          createAuthenticatedTestUser({
            admin,
            email: `titled-${name}-${suffix}@example.test`,
            password: `Test-${randomUUID()}-Aa1!`,
            publishableKey,
            url,
          }),
        ),
      );
      userIds.push(owner.user.id, outsider.user.id);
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
      await admin.from("availability_date_overrides").insert({
        override_kind: "closed",
        work_date: "2030-01-08",
        workspace_id: workspaceId,
      });

      const create = (
        title: string,
        startsAt: string,
        options: Record<string, unknown> = {},
      ) =>
        owner.client.rpc("create_master_customerless_appointment", {
          p_duration_minutes: 90,
          p_idempotency_key: randomUUID(),
          p_starts_at: startsAt,
          p_title: title,
          p_workspace_id: workspaceId,
          ...options,
        });
      const list = async (date: string) =>
        (
          await owner.client.rpc("list_master_appointments", {
            p_from_date: date,
            p_to_date: date,
            p_workspace_id: workspaceId,
          })
        ).data ?? [];
      const slotStarts = async () =>
        (
          (
            await owner.client.rpc("get_master_available_slots", {
              p_date: "2030-01-07",
              p_service_id: serviceId,
              p_workspace_id: workspaceId,
            })
          ).data ?? []
        ).map((slot) => new Date(slot.starts_at).toISOString());

      // A retry with the same key returns the same booking.
      const key = randomUUID();
      const boxing = await create(" Boxing ", "2030-01-07T09:00:00.000Z", {
        p_idempotency_key: key,
        p_master_note: "Gym",
      });
      expect(boxing.error).toBeNull();
      const boxingId = boxing.data as string;
      const retry = await create("Boxing", "2030-01-07T09:00:00.000Z", {
        p_idempotency_key: key,
      });
      expect(retry.data).toBe(boxingId);

      expect(await list("2030-01-07")).toMatchObject([
        {
          customer_id: null,
          customer_name: "Boxing",
          duration_minutes: 90,
          id: boxingId,
          master_note: "Gym",
          service_name: "Boxing",
          status: "confirmed",
        },
      ]);
      // Its time is busy for clients.
      expect(await slotStarts()).not.toContain("2030-01-07T09:00:00.000Z");
      expect(await slotStarts()).toContain("2030-01-07T11:00:00.000Z");

      // Taken time needs a confirmation; a day off or an evening does not.
      const taken = await create("Swap", "2030-01-07T10:00:00.000Z");
      expect(taken.error?.message).toContain("no longer available");
      const forced = await create("Swap", "2030-01-07T10:00:00.000Z", {
        p_allow_overlap: true,
      });
      expect(forced.error).toBeNull();
      expect(
        (await create("Evening", "2030-01-07T19:00:00.000Z")).error,
      ).toBeNull();
      expect(
        (await create("Day off", "2030-01-08T10:00:00.000Z")).error,
      ).toBeNull();
      expect(
        (await create("Late", "2030-01-07T22:00:00.000Z")).error?.message,
      ).toContain("same day");
      expect(
        (await create(" ", "2030-01-07T15:00:00.000Z")).error,
      ).not.toBeNull();

      const update = (
        appointmentId: string,
        startsAt: string,
        options: Record<string, unknown> = {},
      ) =>
        owner.client.rpc("update_master_customerless_appointment", {
          p_appointment_id: appointmentId,
          p_duration_minutes: 90,
          p_starts_at: startsAt,
          p_title: "Boxing",
          p_workspace_id: workspaceId,
          ...options,
        });
      // Renaming a confirmed overlap does not ask again; moving it does.
      const forcedId = forced.data as string;
      expect(
        (
          await update(forcedId, "2030-01-07T10:00:00.000Z", {
            p_title: "Manicure swap",
          })
        ).error,
      ).toBeNull();
      expect(
        (await update(forcedId, "2030-01-07T09:30:00.000Z")).error?.message,
      ).toContain("no longer available");
      expect(
        (
          await update(forcedId, "2030-01-07T13:00:00.000Z", {
            p_duration_minutes: 30,
            p_title: "Manicure swap",
          })
        ).error,
      ).toBeNull();
      expect(
        (await list("2030-01-07")).find((item) => item.id === forcedId),
      ).toMatchObject({
        customer_name: "Manicure swap",
        duration_minutes: 30,
        ends_at: "2030-01-07T13:30:00+00:00",
      });

      // Not a visit: the finance report stays empty.
      const report = await owner.client.rpc("get_master_finance_report", {
        p_as_of: "2030-01-01T00:00:00.000Z",
        p_from_date: "2030-01-07",
        p_to_date: "2030-01-08",
        p_workspace_id: workspaceId,
      });
      expect(report.data).toMatchObject({
        appointmentCount: 0,
        bookedMinutes: 0,
        upcomingCount: 0,
      });

      // Another master cannot touch it, and client visits stay out of reach.
      for (const result of [
        await outsider.client.rpc("create_master_customerless_appointment", {
          p_duration_minutes: 30,
          p_idempotency_key: randomUUID(),
          p_starts_at: "2030-01-07T15:00:00.000Z",
          p_title: "Foreign",
          p_workspace_id: workspaceId,
        }),
        await outsider.client.rpc("delete_master_customerless_appointment", {
          p_appointment_id: boxingId,
          p_workspace_id: workspaceId,
        }),
      ]) {
        expect(result.error?.message).toContain("Workspace access denied");
      }
      const stolen = await outsider.client.rpc(
        "delete_master_customerless_appointment",
        { p_appointment_id: boxingId, p_workspace_id: otherWorkspaceId },
      );
      expect(stolen.error?.message).toContain("Appointment not found");
      const visit = await owner.client.rpc(
        "create_master_booking_with_services",
        {
          p_idempotency_key: randomUUID(),
          p_name: "Real Customer",
          p_service_ids: [serviceId],
          p_starts_at: "2030-01-07T15:00:00.000Z",
          p_workspace_id: workspaceId,
        },
      );
      expect(visit.error).toBeNull();
      const visitId = (visit.data as { id: string }).id;
      expect(
        (await update(visitId, "2030-01-07T15:00:00.000Z")).error?.message,
      ).toContain("Appointment not found");
      const deletedVisit = await owner.client.rpc(
        "delete_master_customerless_appointment",
        { p_appointment_id: visitId, p_workspace_id: workspaceId },
      );
      expect(deletedVisit.error?.message).toContain("Appointment not found");

      const deleted = await owner.client.rpc(
        "delete_master_customerless_appointment",
        { p_appointment_id: boxingId, p_workspace_id: workspaceId },
      );
      expect(deleted.error).toBeNull();
      expect(await slotStarts()).toContain("2030-01-07T09:00:00.000Z");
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
