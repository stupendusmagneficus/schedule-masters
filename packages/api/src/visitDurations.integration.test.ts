import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  createAnonymousTestClientWithOwnIp,
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

contract(
  "lets a master set how long each service of a visit takes",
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
            name: "Visit durations test",
            slug: `visit-durations-${suffix}`,
            timezone: "Europe/Prague",
          })
        ).error,
      ).toBeNull();
      const owner = await createAuthenticatedTestUser({
        admin,
        email: `duration-owner-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(owner.user.id);
      const outsider = await createAuthenticatedTestUser({
        admin,
        email: `duration-outsider-${suffix}@example.test`,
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
      expect(
        (
          await admin.from("booking_links").insert({
            slug: `visit-durations-${suffix}`,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();
      const inserted = await admin.from("services").insert([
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
          duration_minutes: 0,
          id: design,
          name: "Design",
          price_amount: 300,
          workspace_id: workspaceId,
        },
      ]);
      expect(inserted.error).toBeNull();
      await admin.from("availability_rules").insert({
        day_of_week: 1,
        end_local_time: "18:00",
        start_local_time: "09:00",
        valid_from: "2030-01-07",
        workspace_id: workspaceId,
      });
      const rows = (visitId: string) =>
        owner.client
          .rpc("list_master_appointment_services", {
            p_appointment_id: visitId,
            p_workspace_id: workspaceId,
          })
          .then((result) => result.data?.map((line) => line.duration_minutes));
      const book = (key: string, startsAt: string, extra: object = {}) =>
        owner.client.rpc("create_master_booking_with_services", {
          p_idempotency_key: `${key}-${suffix}`,
          p_name: `Customer ${key}`,
          p_service_ids: [manicure],
          p_starts_at: startsAt,
          p_workspace_id: workspaceId,
          ...extra,
        });
      const id = (result: { data: unknown }) =>
        (result.data as { id: string }).id;

      // The next booking is at 10:00: a 60-minute manicure does not fit at
      // 09:30, but 30 minutes do.
      const next = await book("next", "2030-01-07T09:00:00.000Z");
      expect(next.error).toBeNull();
      const tooLong = await book("visit", "2030-01-07T08:30:00.000Z");
      expect(tooLong.error?.message).toContain(
        "Selected time is no longer available",
      );
      const slots = async (minutes?: number) =>
        (
          await owner.client.rpc("get_master_slot_options_for_services", {
            p_date: "2030-01-07",
            p_duration_minutes: minutes,
            p_service_ids: [manicure],
            p_workspace_id: workspaceId,
          })
        ).data?.map((slot) => slot.starts_at) ?? [];
      expect(await slots()).not.toContain("2030-01-07T08:30:00+00:00");
      expect(await slots(30)).toContain("2030-01-07T08:30:00+00:00");

      // An add-on of 0 minutes may come first and is kept as its own line.
      const visit = await book("visit", "2030-01-07T08:30:00.000Z", {
        p_duration_minutes: [null, 30],
        p_service_ids: [design, manicure],
      });
      expect(visit.error).toBeNull();
      expect(visit.data).toMatchObject({
        durationMinutes: 30,
        endsAt: "2030-01-07T09:00:00+00:00",
        priceAmount: 1300,
      });
      const visitId = id(visit);
      expect(await rows(visitId)).toEqual([0, 30]);

      const invalid = await book("invalid", "2030-01-07T13:00:00.000Z", {
        p_service_ids: [design],
      });
      expect(invalid.error?.message).toContain("Visit duration");
      const mismatch = await book("mismatch", "2030-01-07T13:00:00.000Z", {
        p_duration_minutes: [30, 30],
      });
      expect(mismatch.error?.message).toContain("Duration list");

      const change = (minutes: number[], allowOverlap = false) =>
        owner.client.rpc("set_master_appointment_durations", {
          p_allow_overlap: allowOverlap,
          p_appointment_id: visitId,
          p_duration_minutes: minutes,
          p_workspace_id: workspaceId,
        });
      const shorter = await change([0, 15]);
      expect(shorter.error).toBeNull();
      expect(shorter.data).toMatchObject({
        durationMinutes: 15,
        endsAt: "2030-01-07T08:45:00+00:00",
      });
      expect((await change([0, 60])).error?.message).toContain(
        "Selected time is no longer available",
      );
      expect(await rows(visitId)).toEqual([0, 15]);
      const forced = await change([0, 60], true);
      expect(forced.error).toBeNull();
      expect(forced.data).toMatchObject({
        durationMinutes: 60,
        overlapAllowed: true,
      });
      for (const wrong of [[60], [0, 0], [0, 1441], [0, -5]]) {
        expect((await change(wrong)).error).not.toBeNull();
      }

      // Moving uses the booked length: 45 minutes fit before 18:00 where the
      // catalog's 60 do not.
      expect((await change([0, 45])).error).toBeNull();
      const move = (startsAt: string, extra: object = {}) =>
        owner.client.rpc("reschedule_master_appointment", {
          p_appointment_id: visitId,
          p_starts_at: startsAt,
          p_workspace_id: workspaceId,
          ...extra,
        });
      const moveSlots = async (minutes?: number) =>
        (
          await owner.client.rpc("get_master_reschedule_slot_options", {
            p_appointment_id: visitId,
            p_date: "2030-01-07",
            p_duration_minutes: minutes,
            p_workspace_id: workspaceId,
          })
        ).data?.map((slot) => slot.starts_at) ?? [];
      expect(await moveSlots()).toContain("2030-01-07T16:15:00+00:00");
      expect(await moveSlots(60)).not.toContain("2030-01-07T16:15:00+00:00");
      const moved = await move("2030-01-07T16:15:00.000Z");
      expect(moved.error).toBeNull();
      expect(moved.data).toMatchObject({
        endsAt: "2030-01-07T17:00:00+00:00",
        overlapAllowed: false,
      });
      // The length can change together with the move.
      expect(
        (
          await move("2030-01-07T16:15:00.000Z", {
            p_duration_minutes: [15, 60],
          })
        ).error?.message,
      ).toContain("Selected time is no longer available");
      expect(await rows(visitId)).toEqual([0, 45]);
      const both = await move("2030-01-07T15:00:00.000Z", {
        p_duration_minutes: [15, 60],
      });
      expect(both.error).toBeNull();
      expect(both.data).toMatchObject({ endsAt: "2030-01-07T16:15:00+00:00" });
      expect(await rows(visitId)).toEqual([15, 60]);

      // Editing services takes durations by position.
      const edited = await owner.client.rpc(
        "update_master_appointment_services",
        {
          p_appointment_id: visitId,
          p_duration_minutes: [20, 40],
          p_service_ids: [manicure, manicure],
          p_workspace_id: workspaceId,
        },
      );
      expect(edited.error).toBeNull();
      expect(edited.data).toMatchObject({ durationMinutes: 60 });
      expect(await rows(visitId)).toEqual([20, 40]);

      // A finished visit can be corrected too.
      await admin
        .from("appointments")
        .update({ status: "completed" })
        .eq("id", visitId);
      const finished = await change([20, 70]);
      expect(finished.error).toBeNull();
      expect(finished.data).toMatchObject({ durationMinutes: 90 });

      // Every visit of a series gets the chosen length.
      const preview = await owner.client.rpc(
        "preview_master_recurring_bookings",
        {
          p_duration_minutes: 30,
          p_interval_weeks: 1,
          p_occurrence_count: 2,
          p_service_ids: [manicure],
          p_starts_at: "2030-01-07T08:30:00.000Z",
          p_workspace_id: workspaceId,
        },
      );
      expect(preview.data?.map((item) => item.available)).toEqual([true, true]);
      const series = await owner.client.rpc(
        "create_master_recurring_bookings",
        {
          p_duration_minutes: [30],
          p_idempotency_key: `series-${suffix}`,
          p_interval_weeks: 1,
          p_name: "Series customer",
          p_occurrence_count: 2,
          p_service_ids: [manicure],
          p_starts_at: "2030-01-07T08:30:00.000Z",
          p_workspace_id: workspaceId,
        },
      );
      expect(series.error).toBeNull();
      expect(
        (
          series.data as { appointments: { durationMinutes: number }[] }
        ).appointments.map((item) => item.durationMinutes),
      ).toEqual([30, 30]);

      // Online: an add-on needs a service with time; its order is free.
      const online = createAnonymousTestClientWithOwnIp({
        publishableKey,
        url,
      });
      const slug = `visit-durations-${suffix}`;
      const alone = await online.rpc("get_public_available_slots", {
        p_date: "2030-01-14",
        p_service_id: design,
        p_slug: slug,
      });
      expect(alone.data).toEqual([]);
      const request = await online.rpc("create_public_booking_with_services", {
        p_email: `online-${suffix}@example.test`,
        p_idempotency_key: randomUUID(),
        p_locale: "cz",
        p_name: "Online",
        p_phone: "+420777123456",
        p_service_ids: [design, manicure],
        p_slug: slug,
        p_starts_at: "2030-01-14T12:00:00.000Z",
      });
      expect(request.error).toBeNull();
      expect(request.data).toMatchObject({
        durationMinutes: 60,
        serviceName: "Design + Manicure",
      });

      const foreign = await outsider.client.rpc(
        "set_master_appointment_durations",
        {
          p_appointment_id: visitId,
          p_duration_minutes: [30, 30],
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
