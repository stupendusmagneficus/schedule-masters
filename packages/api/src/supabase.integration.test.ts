import { createHash, randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createSupabaseClient } from "./supabase/client";
import {
  createAnonymousTestClientWithOwnIp,
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const supabaseUrl = process.env.SUPABASE_URL;
const supabasePublishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const integrationTest = supabaseUrl && supabasePublishableKey ? it : it.skip;
const rlsIntegrationTest =
  supabaseUrl && supabasePublishableKey && supabaseServiceRoleKey
    ? it
    : it.skip;

const supabase =
  supabaseUrl && supabasePublishableKey
    ? createSupabaseClient({
        url: supabaseUrl,
        publishableKey: supabasePublishableKey,
      })
    : null;

async function callUntypedRpc<T>(
  name: string,
  args: Record<string, unknown>,
): Promise<{ data: T | null; error: { message: string } | null }> {
  if (!supabase) throw new Error("Supabase integration client is unavailable");

  const client = supabase as unknown as {
    rpc: (
      functionName: string,
      parameters: Record<string, unknown>,
    ) => Promise<{ data: T | null; error: { message: string } | null }>;
  };
  return client.rpc(name, args);
}

const serviceId = "00000000-0000-0000-0000-000000000002";
const bookingDate = "2030-01-03";

describe("Supabase public booking contract", () => {
  afterAll(async () => {
    await supabase?.removeAllChannels();
  });

  rlsIntegrationTest(
    "uses the workspace booking interval when generating complete service slots",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = randomUUID();
      const workspaceId = randomUUID();
      const slug = `booking-interval-${suffix}`;
      const workDate = "2030-01-07";

      try {
        const workspace = await admin.from("workspaces").insert({
          booking_interval_minutes: 15,
          id: workspaceId,
          name: "Booking interval test",
          slug,
          timezone: "Europe/Prague",
        });
        expect(workspace.error).toBeNull();

        const bookingLink = await admin.from("booking_links").insert({
          slug,
          workspace_id: workspaceId,
        });
        expect(bookingLink.error).toBeNull();

        const service = await admin
          .from("services")
          .insert({
            duration_minutes: 60,
            name: "One-hour service",
            price_amount: 500,
            workspace_id: workspaceId,
          })
          .select("id")
          .single();
        expect(service.error).toBeNull();
        const serviceId = service.data?.id;
        if (!serviceId) throw new Error("Test service was not created");

        const availability = await admin.from("availability_rules").insert({
          day_of_week: 1,
          end_local_time: "12:00",
          start_local_time: "09:00",
          valid_from: workDate,
          workspace_id: workspaceId,
        });
        expect(availability.error).toBeNull();

        const quarterHourSlots = await supabase?.rpc(
          "get_public_available_slots",
          { p_date: workDate, p_service_id: serviceId, p_slug: slug },
        );
        expect(quarterHourSlots?.error).toBeNull();
        expect(
          quarterHourSlots?.data?.map((slot) =>
            new Date(slot.starts_at).toISOString(),
          ),
        ).toEqual([
          "2030-01-07T08:00:00.000Z",
          "2030-01-07T08:15:00.000Z",
          "2030-01-07T08:30:00.000Z",
          "2030-01-07T08:45:00.000Z",
          "2030-01-07T09:00:00.000Z",
          "2030-01-07T09:15:00.000Z",
          "2030-01-07T09:30:00.000Z",
          "2030-01-07T09:45:00.000Z",
          "2030-01-07T10:00:00.000Z",
        ]);

        const updateInterval = await admin
          .from("workspaces")
          .update({ booking_interval_minutes: 77 })
          .eq("id", workspaceId);
        expect(updateInterval.error).not.toBeNull();

        const saveCustomInterval = await admin
          .from("workspaces")
          .update({ booking_interval_minutes: 75 })
          .eq("id", workspaceId);
        expect(saveCustomInterval.error).toBeNull();

        const customIntervalSlots = await supabase?.rpc(
          "get_public_available_slots",
          {
            p_date: workDate,
            p_service_id: serviceId,
            p_slug: slug,
          },
        );
        expect(customIntervalSlots?.error).toBeNull();
        expect(
          customIntervalSlots?.data?.map((slot) =>
            new Date(slot.starts_at).toISOString(),
          ),
        ).toEqual(["2030-01-07T08:00:00.000Z", "2030-01-07T09:15:00.000Z"]);
      } finally {
        await admin.from("workspaces").delete().eq("id", workspaceId);
      }
    },
  );

  rlsIntegrationTest(
    "books multiple services as one ordered appointment and reserves their combined duration",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = randomUUID();
      const workspaceId = randomUUID();
      const slug = `multi-service-${suffix}`;
      const workDate = "2030-01-07";
      const serviceIds = [randomUUID(), randomUUID()];

      try {
        expect(
          (
            await admin.from("workspaces").insert({
              booking_interval_minutes: 30,
              id: workspaceId,
              name: "Multi-service test",
              slug,
              timezone: "Europe/Prague",
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("booking_links").insert({
              slug,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("services").insert([
              {
                duration_minutes: 90,
                id: serviceIds[0],
                name: "Manicure",
                price_amount: 1200,
                sort_order: 0,
                workspace_id: workspaceId,
              },
              {
                duration_minutes: 60,
                id: serviceIds[1],
                name: "Pedicure",
                price_amount: 900,
                sort_order: 1,
                workspace_id: workspaceId,
              },
            ])
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("availability_rules").insert({
              day_of_week: 1,
              end_local_time: "14:00",
              start_local_time: "09:00",
              valid_from: workDate,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();

        const slots = await callUntypedRpc<
          Array<{ starts_at: string; ends_at: string }>
        >("get_public_available_slots_for_services", {
          p_date: workDate,
          p_service_ids: serviceIds,
          p_slug: slug,
        });
        expect(slots.error).toBeNull();
        expect(slots.data?.[0]).toMatchObject({
          starts_at: "2030-01-07T08:00:00+00:00",
          ends_at: "2030-01-07T10:30:00+00:00",
        });

        const booking = await callUntypedRpc<{
          id: string;
          endsAt: string;
          serviceName: string;
          priceAmount: number;
        }>("create_public_booking_with_services", {
          p_customer_note: null,
          p_email: "multi-service@example.test",
          p_idempotency_key: `multi-service-${suffix}`,
          p_locale: "en",
          p_name: "Multi Service Customer",
          p_phone: null,
          p_service_ids: serviceIds,
          p_slug: slug,
          p_starts_at: "2030-01-07T08:00:00.000Z",
        });
        expect(booking.error).toBeNull();
        expect(booking.data).toMatchObject({
          endsAt: "2030-01-07T10:30:00+00:00",
          priceAmount: 2100,
          serviceName: "Manicure + Pedicure",
        });
        const replay = await callUntypedRpc<{ id: string }>(
          "create_public_booking_with_services",
          {
            p_customer_note: null,
            p_email: "multi-service@example.test",
            p_idempotency_key: `multi-service-${suffix}`,
            p_locale: "en",
            p_name: "Multi Service Customer",
            p_phone: "",
            p_service_ids: serviceIds,
            p_slug: slug,
            p_starts_at: "2030-01-07T08:00:00.000Z",
          },
        );
        expect(replay.error).toBeNull();
        expect(replay.data?.id).toBe(booking.data?.id);

        const conflictingReplay = await callUntypedRpc<unknown>(
          "create_public_booking_with_services",
          {
            p_email: "multi-service@example.test",
            p_idempotency_key: `multi-service-${suffix}`,
            p_name: "Multi Service Customer",
            p_phone: "",
            p_service_ids: [...serviceIds].reverse(),
            p_slug: slug,
            p_starts_at: "2030-01-07T08:00:00.000Z",
          },
        );
        expect(conflictingReplay.error?.message).toContain(
          "Idempotency key was already used for another service selection",
        );
        const appointmentId = booking.data?.id;
        if (!appointmentId)
          throw new Error("Multi-service appointment missing");

        const appointment = await admin
          .from("appointments")
          .select(
            "duration_minutes_snapshot, ends_at, price_amount_snapshot, service_name_snapshot",
          )
          .eq("id", appointmentId)
          .single();
        expect(appointment.error).toBeNull();
        expect(appointment.data).toMatchObject({
          duration_minutes_snapshot: 150,
          ends_at: "2030-01-07T10:30:00+00:00",
          price_amount_snapshot: 2100,
          service_name_snapshot: "Manicure + Pedicure",
        });

        const lineItems = await admin
          .from("appointment_services")
          .select(
            "position, service_name_snapshot, duration_minutes_snapshot, price_amount_snapshot",
          )
          .eq("appointment_id", appointmentId)
          .order("position");
        expect(lineItems.error).toBeNull();
        expect(lineItems.data).toMatchObject([
          {
            position: 1,
            service_name_snapshot: "Manicure",
            duration_minutes_snapshot: 90,
            price_amount_snapshot: 1200,
          },
          {
            position: 2,
            service_name_snapshot: "Pedicure",
            duration_minutes_snapshot: 60,
            price_amount_snapshot: 900,
          },
        ]);

        const afterBooking = await callUntypedRpc<
          Array<{ starts_at: string; ends_at: string }>
        >("get_public_available_slots_for_services", {
          p_date: workDate,
          p_service_ids: serviceIds,
          p_slug: slug,
        });
        expect(afterBooking.error).toBeNull();
        expect(
          afterBooking.data?.some(
            (slot) => slot.starts_at === "2030-01-07T10:00:00+00:00",
          ),
        ).toBe(false);
        expect(
          afterBooking.data?.some(
            (slot) => slot.starts_at === "2030-01-07T10:30:00+00:00",
          ),
        ).toBe(true);
      } finally {
        await admin.from("workspaces").delete().eq("id", workspaceId);
      }
    },
  );

  rlsIntegrationTest(
    "books multiple services on a date with modified hours and keeps the override bounds",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = randomUUID();
      const workspaceId = randomUUID();
      const slug = `multi-override-${suffix}`;
      const workDate = "2030-01-07";
      const serviceIds = [randomUUID(), randomUUID()];

      try {
        expect(
          (
            await admin.from("workspaces").insert({
              booking_interval_minutes: 30,
              id: workspaceId,
              name: "Multi-service override test",
              slug,
              timezone: "Europe/Prague",
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin
              .from("booking_links")
              .insert({ slug, workspace_id: workspaceId })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("services").insert([
              {
                duration_minutes: 90,
                id: serviceIds[0],
                name: "Manicure",
                price_amount: 1200,
                sort_order: 0,
                workspace_id: workspaceId,
              },
              {
                duration_minutes: 60,
                id: serviceIds[1],
                name: "Pedicure",
                price_amount: 900,
                sort_order: 1,
                workspace_id: workspaceId,
              },
            ])
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("availability_rules").insert({
              day_of_week: 1,
              end_local_time: "18:00",
              start_local_time: "09:00",
              valid_from: workDate,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("availability_date_overrides").insert({
              end_local_time: "14:00",
              override_kind: "modified",
              start_local_time: "10:00",
              work_date: workDate,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();

        const slots = await callUntypedRpc<
          Array<{ starts_at: string; ends_at: string }>
        >("get_public_available_slots_for_services", {
          p_date: workDate,
          p_service_ids: serviceIds,
          p_slug: slug,
        });
        expect(slots.error).toBeNull();
        expect(slots.data?.[0]).toMatchObject({
          starts_at: "2030-01-07T09:00:00+00:00",
          ends_at: "2030-01-07T11:30:00+00:00",
        });

        const booking = await callUntypedRpc<{ endsAt: string }>(
          "create_public_booking_with_services",
          {
            p_customer_note: null,
            p_email: "multi-override@example.test",
            p_idempotency_key: `multi-override-${suffix}`,
            p_locale: "en",
            p_name: "Override Customer",
            p_phone: null,
            p_service_ids: serviceIds,
            p_slug: slug,
            p_starts_at: "2030-01-07T09:00:00.000Z",
          },
        );
        expect(booking.error).toBeNull();
        expect(booking.data?.endsAt).toBe("2030-01-07T11:30:00+00:00");

        // 12:00 local + 150 minutes ends after the modified 14:00 close.
        const outsideOverride = await callUntypedRpc<unknown>(
          "create_public_booking_with_services",
          {
            p_email: "multi-override-late@example.test",
            p_idempotency_key: `multi-override-late-${suffix}`,
            p_name: "Late Customer",
            p_phone: null,
            p_service_ids: serviceIds,
            p_slug: slug,
            p_starts_at: "2030-01-07T11:00:00.000Z",
          },
        );
        expect(outsideOverride.error?.message).toContain(
          "Selected time is no longer available",
        );
      } finally {
        await admin.from("workspaces").delete().eq("id", workspaceId);
      }
    },
  );

  rlsIntegrationTest(
    "creates a manual multi-service booking for one workspace member",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = randomUUID();
      const workspaceId = randomUUID();
      const serviceIds = [randomUUID(), randomUUID()];
      const workDate = "2030-01-07";
      const email = `multi-service-master-${suffix}@example.test`;
      const password = `Test-${randomUUID()}-Aa1!`;
      let userId: string | undefined;

      try {
        expect(
          (
            await admin.from("workspaces").insert({
              booking_interval_minutes: 30,
              id: workspaceId,
              name: "Manual multi-service test",
              slug: `manual-multi-service-${suffix}`,
              timezone: "Europe/Prague",
            })
          ).error,
        ).toBeNull();
        const owner = await createAuthenticatedTestUser({
          admin,
          email,
          password,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        userId = owner.user.id;

        expect(
          (
            await admin.from("workspace_members").insert({
              role: "owner",
              user_id: userId,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("services").insert([
              {
                duration_minutes: 90,
                id: serviceIds[0],
                name: "Manicure",
                price_amount: 1200,
                sort_order: 0,
                workspace_id: workspaceId,
              },
              {
                duration_minutes: 60,
                id: serviceIds[1],
                name: "Pedicure",
                price_amount: 900,
                sort_order: 1,
                workspace_id: workspaceId,
              },
            ])
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("availability_rules").insert({
              day_of_week: 1,
              end_local_time: "14:00",
              start_local_time: "09:00",
              valid_from: workDate,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();

        const quarterHourSlots = await owner.client.rpc(
          "get_master_available_slots_for_services",
          {
            p_date: workDate,
            p_service_ids: serviceIds,
            p_workspace_id: workspaceId,
          },
        );
        expect(quarterHourSlots.error).toBeNull();
        expect(
          quarterHourSlots.data?.some(
            (slot) => slot.starts_at === "2030-01-07T08:15:00+00:00",
          ),
        ).toBe(true);

        const booking = await owner.client.rpc(
          "create_master_booking_with_services",
          {
            p_idempotency_key: `manual-multi-service-${suffix}`,
            p_name: "Manual Multi Service Customer",
            p_service_ids: serviceIds,
            p_starts_at: "2030-01-07T08:15:00.000Z",
            p_workspace_id: workspaceId,
          },
        );
        expect(booking.error).toBeNull();
        expect(booking.data).toMatchObject({
          durationMinutes: 150,
          endsAt: "2030-01-07T10:45:00+00:00",
          priceAmount: 2100,
          serviceName: "Manicure + Pedicure",
        });

        const lineItems = await admin
          .from("appointment_services")
          .select("position, service_name_snapshot")
          .eq("appointment_id", (booking.data as { id: string }).id)
          .order("position");
        expect(lineItems.error).toBeNull();
        expect(lineItems.data).toEqual([
          { position: 1, service_name_snapshot: "Manicure" },
          { position: 2, service_name_snapshot: "Pedicure" },
        ]);

        const replay = await owner.client.rpc(
          "create_master_booking_with_services",
          {
            p_idempotency_key: `manual-multi-service-${suffix}`,
            p_name: "Manual Multi Service Customer",
            p_service_ids: serviceIds,
            p_starts_at: "2030-01-07T08:15:00.000Z",
            p_workspace_id: workspaceId,
          },
        );
        expect(replay.error).toBeNull();
        expect((replay.data as { id: string }).id).toBe(
          (booking.data as { id: string }).id,
        );

        const conflictingReplay = await owner.client.rpc(
          "create_master_booking_with_services",
          {
            p_idempotency_key: `manual-multi-service-${suffix}`,
            p_name: "Manual Multi Service Customer",
            p_service_ids: [...serviceIds].reverse(),
            p_starts_at: "2030-01-07T08:15:00.000Z",
            p_workspace_id: workspaceId,
          },
        );
        expect(conflictingReplay.error?.message).toContain(
          "Idempotency key was already used for another service selection",
        );
      } finally {
        await admin.from("workspaces").delete().eq("id", workspaceId);
        if (userId) await admin.auth.admin.deleteUser(userId);
      }
    },
  );

  rlsIntegrationTest(
    "previews future series cancellations and preserves the appointment history",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = randomUUID();
      const workspaceId = randomUUID();
      const serviceId = randomUUID();
      const email = `recurring-series-${suffix}@example.test`;
      const password = `Test-${randomUUID()}-Aa1!`;
      let userId: string | undefined;
      let outsiderId: string | undefined;

      try {
        expect(
          (
            await admin.from("workspaces").insert({
              id: workspaceId,
              name: "Recurring series test",
              slug: `recurring-series-${suffix}`,
              timezone: "Europe/Prague",
            })
          ).error,
        ).toBeNull();
        const owner = await createAuthenticatedTestUser({
          admin,
          email,
          password,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        userId = owner.user.id;
        expect(
          (
            await admin.from("workspace_members").insert({
              role: "owner",
              user_id: userId,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("services").insert({
              duration_minutes: 60,
              id: serviceId,
              name: "Recurring service",
              price_amount: 700,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("availability_rules").insert({
              day_of_week: 1,
              end_local_time: "12:00",
              start_local_time: "09:00",
              valid_from: "2030-01-01",
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();

        const conflict = await owner.client.rpc(
          "create_master_booking_with_services",
          {
            p_idempotency_key: `recurring-conflict-${suffix}`,
            p_name: "Recurring customer",
            p_service_ids: [serviceId],
            p_starts_at: "2030-01-14T08:00:00.000Z",
            p_workspace_id: workspaceId,
          },
        );
        expect(conflict.error).toBeNull();

        const preview = await owner.client.rpc(
          "preview_master_recurring_bookings",
          {
            p_interval_weeks: 1,
            p_occurrence_count: 3,
            p_service_ids: [serviceId],
            p_starts_at: "2030-01-07T08:00:00.000Z",
            p_workspace_id: workspaceId,
          },
        );
        expect(preview.error).toBeNull();
        expect(
          preview.data?.map(({ available, local_date }) => ({
            available,
            local_date,
          })),
        ).toEqual([
          { available: true, local_date: "2030-01-07" },
          { available: false, local_date: "2030-01-14" },
          { available: true, local_date: "2030-01-21" },
        ]);

        const creation = await owner.client.rpc(
          "create_master_recurring_bookings",
          {
            p_excluded_dates: ["2030-01-14"],
            p_idempotency_key: `recurring-series-${suffix}`,
            p_interval_weeks: 1,
            p_name: "Recurring customer",
            p_occurrence_count: 3,
            p_service_ids: [serviceId],
            p_starts_at: "2030-01-07T08:00:00.000Z",
            p_workspace_id: workspaceId,
          },
        );
        expect(creation.error).toBeNull();
        const appointmentIds = (
          creation.data as { appointments: Array<{ id: string }> }
        ).appointments.map(({ id }) => id);
        expect(appointmentIds).toHaveLength(2);

        const replay = await owner.client.rpc(
          "create_master_recurring_bookings",
          {
            p_excluded_dates: ["2030-01-14"],
            p_idempotency_key: `recurring-series-${suffix}`,
            p_interval_weeks: 1,
            p_name: "Recurring customer",
            p_occurrence_count: 3,
            p_service_ids: [serviceId],
            p_starts_at: "2030-01-07T08:00:00.000Z",
            p_workspace_id: workspaceId,
          },
        );
        expect(replay.error).toBeNull();
        expect(
          (
            replay.data as { appointments: Array<{ id: string }> }
          ).appointments.map(({ id }) => id),
        ).toEqual(appointmentIds);

        const futureAppointments = await owner.client.rpc(
          "list_master_appointment_series_future",
          { p_appointment_id: appointmentIds[0], p_workspace_id: workspaceId },
        );
        expect(futureAppointments.error).toBeNull();
        expect(futureAppointments.data).toHaveLength(2);

        const outsider = await createAuthenticatedTestUser({
          admin,
          email: `recurring-series-outsider-${suffix}@example.test`,
          password: `Test-${randomUUID()}-Aa1!`,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        outsiderId = outsider.user.id;
        const denied = await outsider.client.rpc(
          "list_master_appointment_series_future",
          { p_appointment_id: appointmentIds[0], p_workspace_id: workspaceId },
        );
        expect(denied.error?.code).toBe("42501");

        const cancellation = await owner.client.rpc(
          "cancel_master_appointment_series_future",
          { p_appointment_id: appointmentIds[0], p_workspace_id: workspaceId },
        );
        expect(cancellation.error).toBeNull();
        expect(cancellation.data).toMatchObject({ cancelledCount: 2 });
        const retainedAppointments = await admin
          .from("appointments")
          .select("id, status")
          .in("id", appointmentIds)
          .eq("workspace_id", workspaceId)
          .order("id");
        expect(retainedAppointments.error).toBeNull();
        expect(retainedAppointments.data).toHaveLength(2);
        expect(retainedAppointments.data?.map(({ status }) => status)).toEqual([
          "cancelled_by_master",
          "cancelled_by_master",
        ]);
      } finally {
        await admin.from("workspaces").delete().eq("id", workspaceId);
        if (userId) await admin.auth.admin.deleteUser(userId);
        if (outsiderId) await admin.auth.admin.deleteUser(outsiderId);
      }
    },
    30_000,
  );

  integrationTest(
    "rejects public booking requests without a contact or with an invalid email",
    async () => {
      if (!supabase) return;

      for (const [index, [email, message]] of [
        ["", "Customer phone or email is required"],
        ["invalid-email", "Valid customer email is required"],
      ].entries()) {
        const response = await supabase.rpc("create_public_booking", {
          p_email: email,
          p_idempotency_key: `missing-email-${Date.now()}-${index}`,
          p_name: "Missing email client",
          p_phone: "",
          p_service_id: serviceId,
          p_slug: "demo-studio",
          p_starts_at: "2030-01-03T09:00:00.000Z",
        });

        expect(response.data).toBeNull();
        expect(response.error?.message).toContain(message);
      }
    },
  );

  integrationTest(
    "enforces public booking boundaries and idempotency",
    async () => {
      if (!supabase) return;

      const context = await supabase.rpc("get_public_booking_context", {
        p_slug: "demo-studio",
      });
      expect(context.error).toBeNull();
      expect(context.data).toMatchObject({
        workspace: { slug: "demo-studio" },
      });

      const slots = await supabase.rpc("get_public_available_slots", {
        p_date: bookingDate,
        p_service_id: serviceId,
        p_slug: "demo-studio",
      });
      expect(slots.error).toBeNull();
      const availableSlot = slots.data?.[0];
      expect(availableSlot).toBeDefined();
      const bookingStart = availableSlot?.starts_at;
      expect(bookingStart).toEqual(expect.any(String));

      const idempotencyKey = `integration-${Date.now()}`;
      const first = await supabase.rpc("create_public_booking", {
        p_email: "integration@example.test",
        p_idempotency_key: idempotencyKey,
        p_name: "Integration client",
        p_phone: "+420111222333",
        p_service_id: serviceId,
        p_slug: "demo-studio",
        p_starts_at: bookingStart as string,
      });
      expect(first.error).toBeNull();

      const retry = await supabase.rpc("create_public_booking", {
        p_email: "integration@example.test",
        p_idempotency_key: idempotencyKey,
        p_name: "Integration retry",
        p_phone: "+420111222333",
        p_service_id: serviceId,
        p_slug: "demo-studio",
        p_starts_at: bookingStart as string,
      });
      expect(retry.error).toBeNull();
      expect(retry.data).toEqual(first.data);

      const nextDaySlots = await supabase.rpc("get_public_available_slots", {
        p_date: "2030-01-04",
        p_service_id: serviceId,
        p_slug: "demo-studio",
      });
      expect(nextDaySlots.error).toBeNull();
      const secondSlot = nextDaySlots.data?.[0];
      expect(secondSlot).toBeDefined();

      const secondBooking = await supabase.rpc("create_public_booking", {
        p_email: "integration@example.test",
        p_idempotency_key: `${idempotencyKey}-second`,
        p_name: "Different guest name",
        p_phone: "+420111222333",
        p_service_id: serviceId,
        p_slug: "demo-studio",
        p_starts_at: secondSlot?.starts_at as string,
      });

      expect(secondBooking.error).toBeNull();
      const firstBookingId = (first.data as { id?: string } | null)?.id;
      const secondBookingId = (secondBooking.data as { id?: string } | null)
        ?.id;
      expect(secondBookingId).not.toEqual(firstBookingId);
    },
  );

  rlsIntegrationTest(
    "keeps one-off workday overrides isolated from weekly rules and shares them with public booking",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      const otherWorkspaceId = randomUUID();
      const password = `Availability-${suffix}-Password!`;
      const ownerEmail = `availability-owner-${suffix}@example.test`;
      const outsiderEmail = `availability-outsider-${suffix}@example.test`;
      const workDate = "2030-01-07"; // Monday in the workspace timezone.
      const nextWorkDate = "2030-01-14";
      const cutoffDate = new Intl.DateTimeFormat("en-CA", {
        day: "2-digit",
        month: "2-digit",
        timeZone: "Europe/Prague",
        year: "numeric",
      }).format(new Date(Date.now() + 4 * 24 * 60 * 60 * 1000));

      const createdWorkspaces = await admin.from("workspaces").insert([
        {
          id: workspaceId,
          name: "Availability override test",
          slug: `availability-override-${suffix}`,
          timezone: "Europe/Prague",
        },
        {
          id: otherWorkspaceId,
          name: "Availability outsider test",
          slug: `availability-outsider-${suffix}`,
          timezone: "Europe/Prague",
        },
      ]);
      expect(createdWorkspaces.error).toBeNull();

      const owner = await createAuthenticatedTestUser({
        admin,
        email: ownerEmail,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });
      const outsider = await createAuthenticatedTestUser({
        admin,
        email: outsiderEmail,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });

      try {
        const membership = await admin.from("workspace_members").insert([
          {
            role: "owner",
            user_id: owner.user.id,
            workspace_id: workspaceId,
          },
          {
            role: "owner",
            user_id: outsider.user.id,
            workspace_id: otherWorkspaceId,
          },
        ]);
        expect(membership.error).toBeNull();

        const service = await admin
          .from("services")
          .insert({
            duration_minutes: 60,
            name: "Availability test service",
            price_amount: 500,
            workspace_id: workspaceId,
          })
          .select("id")
          .single();
        expect(service.error).toBeNull();
        const serviceId = service.data?.id;
        if (!serviceId) throw new Error("Test service was not created");

        const bookingLink = await admin.from("booking_links").insert({
          slug: `availability-${suffix}`,
          workspace_id: workspaceId,
        });
        expect(bookingLink.error).toBeNull();

        const weeklyRule = await admin.from("availability_rules").insert({
          day_of_week: 1,
          end_local_time: "17:00",
          start_local_time: "09:00",
          valid_from: workDate,
          workspace_id: workspaceId,
        });
        expect(weeklyRule.error).toBeNull();

        const customHours = await owner.client.rpc(
          "set_master_availability_date_override",
          {
            p_date: workDate,
            p_end_local_time: "15:00",
            p_kind: "modified",
            p_start_local_time: "12:00",
            p_workspace_id: workspaceId,
          },
        );
        expect(customHours.error).toBeNull();

        const visibleToOutsider = await outsider.client
          .from("availability_date_overrides")
          .select("id")
          .eq("workspace_id", workspaceId);
        expect(visibleToOutsider.error).toBeNull();
        expect(visibleToOutsider.data).toEqual([]);

        const masterSlots = await owner.client.rpc(
          "get_master_available_slots",
          {
            p_date: workDate,
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        const publicSlots = await owner.client.rpc(
          "get_public_available_slots",
          {
            p_date: workDate,
            p_service_id: serviceId,
            p_slug: `availability-${suffix}`,
          },
        );
        expect(masterSlots.error).toBeNull();
        expect(publicSlots.error).toBeNull();
        expect(masterSlots.data).toHaveLength(9);
        expect(publicSlots.data).toHaveLength(5);
        expect(
          masterSlots.data?.some(
            (slot) => slot.starts_at === "2030-01-07T11:15:00+00:00",
          ),
        ).toBe(true);
        expect(
          publicSlots.data?.every((publicSlot) =>
            masterSlots.data?.some(
              (masterSlot) => masterSlot.starts_at === publicSlot.starts_at,
            ),
          ),
        ).toBe(true);

        const cutoffHours = await owner.client.rpc(
          "set_master_availability_date_override",
          {
            p_date: cutoffDate,
            p_end_local_time: "12:00",
            p_kind: "modified",
            p_start_local_time: "09:00",
            p_workspace_id: workspaceId,
          },
        );
        expect(cutoffHours.error).toBeNull();

        const cutoffSetting = await owner.client.rpc(
          "update_master_public_booking_notice",
          { p_notice_minutes: 10080, p_workspace_id: workspaceId },
        );
        expect(cutoffSetting.error).toBeNull();
        expect(cutoffSetting.data).toBe(10080);

        const masterSlotsBeforeCutoff = await owner.client.rpc(
          "get_master_available_slots",
          {
            p_date: cutoffDate,
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        const publicSlotsBeforeCutoff = await owner.client.rpc(
          "get_public_available_slots",
          {
            p_date: cutoffDate,
            p_service_id: serviceId,
            p_slug: `availability-${suffix}`,
          },
        );
        expect(masterSlotsBeforeCutoff.error).toBeNull();
        expect(masterSlotsBeforeCutoff.data?.length).toBeGreaterThan(0);
        expect(publicSlotsBeforeCutoff.error).toBeNull();
        expect(publicSlotsBeforeCutoff.data).toEqual([]);

        const unauthorizedCutoff = await outsider.client.rpc(
          "update_master_public_booking_notice",
          { p_notice_minutes: 120, p_workspace_id: workspaceId },
        );
        expect(unauthorizedCutoff.error?.message).toContain(
          "Workspace access denied",
        );

        const resetCutoff = await owner.client.rpc(
          "update_master_public_booking_notice",
          { p_notice_minutes: 0, p_workspace_id: workspaceId },
        );
        expect(resetCutoff.error).toBeNull();
        const publicSlotsAfterReset = await owner.client.rpc(
          "get_public_available_slots",
          {
            p_date: cutoffDate,
            p_service_id: serviceId,
            p_slug: `availability-${suffix}`,
          },
        );
        expect(publicSlotsAfterReset.error).toBeNull();
        expect(publicSlotsAfterReset.data?.length).toBeGreaterThan(0);

        expect(
          new Date(masterSlots.data?.[0]?.starts_at ?? "").toISOString(),
        ).toBe("2030-01-07T11:00:00.000Z");

        const booked = await owner.client.rpc("create_public_booking", {
          p_email: `client-${suffix}@example.test`,
          p_idempotency_key: `availability-${suffix}`,
          p_name: "Availability test client",
          p_phone: "+420111222333",
          p_service_id: serviceId,
          p_slug: `availability-${suffix}`,
          p_starts_at: masterSlots.data?.[0]?.starts_at as string,
        });
        expect(booked.error).toBeNull();

        const closeBookedDay = await owner.client.rpc(
          "set_master_availability_date_override",
          {
            p_date: workDate,
            p_kind: "closed",
            p_workspace_id: workspaceId,
          },
        );
        expect(closeBookedDay.error).toBeNull();

        const retainedBooking = await admin
          .from("appointments")
          .select("id, status")
          .eq("workspace_id", workspaceId)
          .eq("starts_at", masterSlots.data?.[0]?.starts_at as string)
          .single();
        expect(retainedBooking.error).toBeNull();
        expect(retainedBooking.data?.status).toBe("pending");

        const closedBookedDaySlots = await owner.client.rpc(
          "get_master_available_slots",
          {
            p_date: workDate,
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(closedBookedDaySlots.error).toBeNull();
        expect(closedBookedDaySlots.data).toEqual([]);

        const unauthorizedOverride = await outsider.client.rpc(
          "set_master_availability_date_override",
          {
            p_date: workDate,
            p_end_local_time: "15:00",
            p_kind: "modified",
            p_start_local_time: "12:00",
            p_workspace_id: workspaceId,
          },
        );
        expect(unauthorizedOverride.error?.message).toContain(
          "Workspace access denied",
        );

        await admin
          .from("appointments")
          .update({ status: "cancelled_by_master" })
          .eq("workspace_id", workspaceId);

        const closedDay = await owner.client.rpc(
          "set_master_availability_date_override",
          {
            p_date: nextWorkDate,
            p_kind: "closed",
            p_workspace_id: workspaceId,
          },
        );
        expect(closedDay.error).toBeNull();

        const unauthorizedReset = await outsider.client.rpc(
          "clear_master_availability_date_override",
          { p_date: nextWorkDate, p_workspace_id: workspaceId },
        );
        expect(unauthorizedReset.error?.message).toContain(
          "Workspace access denied",
        );

        const closedSlots = await owner.client.rpc(
          "get_master_available_slots",
          {
            p_date: nextWorkDate,
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(closedSlots.error).toBeNull();
        expect(closedSlots.data).toEqual([]);

        const closedPublicSlots = await owner.client.rpc(
          "get_public_available_slots",
          {
            p_date: nextWorkDate,
            p_service_id: serviceId,
            p_slug: `availability-${suffix}`,
          },
        );
        expect(closedPublicSlots.error).toBeNull();
        expect(closedPublicSlots.data).toEqual([]);

        const resetDay = await owner.client.rpc(
          "clear_master_availability_date_override",
          { p_date: nextWorkDate, p_workspace_id: workspaceId },
        );
        expect(resetDay.error).toBeNull();

        const resetSlots = await owner.client.rpc(
          "get_master_available_slots",
          {
            p_date: nextWorkDate,
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(resetSlots.error).toBeNull();
        expect(resetSlots.data?.length).toBeGreaterThan(15);

        const bulkOverrides = await owner.client.rpc(
          "set_master_availability_date_overrides",
          {
            p_overrides: [
              {
                date: nextWorkDate,
                endLocalTime: "12:00",
                kind: "modified",
                startLocalTime: "10:00",
              },
              {
                date: "2030-01-21",
                endLocalTime: null,
                kind: "closed",
                startLocalTime: null,
              },
            ],
            p_workspace_id: workspaceId,
          },
        );
        expect(bulkOverrides.error).toBeNull();
        expect(
          (
            bulkOverrides.data as {
              processed?: unknown[];
            } | null
          )?.processed,
        ).toHaveLength(2);

        const savedBulkOverrides = await admin
          .from("availability_date_overrides")
          .select("work_date, override_kind")
          .eq("workspace_id", workspaceId)
          .in("work_date", [nextWorkDate, "2030-01-21"])
          .order("work_date");
        expect(savedBulkOverrides.error).toBeNull();
        expect(savedBulkOverrides.data).toEqual([
          { work_date: nextWorkDate, override_kind: "modified" },
          { work_date: "2030-01-21", override_kind: "closed" },
        ]);

        const unauthorizedBulkOverrides = await outsider.client.rpc(
          "set_master_availability_date_overrides",
          {
            p_overrides: [
              {
                date: "2030-01-21",
                endLocalTime: null,
                kind: "closed",
                startLocalTime: null,
              },
            ],
            p_workspace_id: workspaceId,
          },
        );
        expect(unauthorizedBulkOverrides.error?.message).toContain(
          "Workspace access denied",
        );
      } finally {
        await admin
          .from("workspaces")
          .delete()
          .in("id", [workspaceId, otherWorkspaceId]);
        await admin.auth.admin.deleteUser(owner.user.id);
        await admin.auth.admin.deleteUser(outsider.user.id);
      }
    },
  );

  rlsIntegrationTest(
    "rejects cross-workspace reads and appointment references",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceA = randomUUID();
      const workspaceB = randomUUID();
      const password = `Test-${suffix}-Password!`;
      const emailA = `rls-a-${suffix}@example.test`;
      const emailB = `rls-b-${suffix}@example.test`;

      const createdWorkspaces = await admin.from("workspaces").insert([
        { id: workspaceA, name: "RLS Workspace A", slug: `rls-a-${suffix}` },
        { id: workspaceB, name: "RLS Workspace B", slug: `rls-b-${suffix}` },
      ]);
      expect(createdWorkspaces.error).toBeNull();

      const userA = await createAuthenticatedTestUser({
        admin,
        email: emailA,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });
      const userB = await createAuthenticatedTestUser({
        admin,
        email: emailB,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });

      const memberships = await admin.from("workspace_members").insert([
        { role: "owner", user_id: userA.user.id, workspace_id: workspaceA },
        { role: "owner", user_id: userB.user.id, workspace_id: workspaceB },
      ]);
      expect(memberships.error).toBeNull();

      const customerB = await admin
        .from("customers")
        .insert({ name: "Workspace B Customer", workspace_id: workspaceB })
        .select("id")
        .single();
      const serviceB = await admin
        .from("services")
        .insert({
          duration_minutes: 60,
          name: "Workspace B Service",
          price_amount: 500,
          workspace_id: workspaceB,
        })
        .select("id")
        .single();
      expect(customerB.error).toBeNull();
      expect(serviceB.error).toBeNull();
      const customerBId = customerB.data?.id;
      const serviceBId = serviceB.data?.id;
      if (!customerBId || !serviceBId) {
        throw new Error("Cross-workspace fixtures were not created");
      }

      const block = await userA.client.rpc("create_master_availability_block", {
        p_date: "2030-02-05",
        p_end_local_time: "13:00",
        p_reason: "Lunch",
        p_start_local_time: "12:00",
        p_workspace_id: workspaceA,
      });
      expect(block.error).toBeNull();

      const blockId = (block.data as { id?: string } | null)?.id;
      expect(blockId).toEqual(expect.any(String));

      const listedBlocks = await userA.client.rpc(
        "list_master_availability_blocks",
        {
          p_from_date: "2030-02-05",
          p_to_date: "2030-02-05",
          p_workspace_id: workspaceA,
        },
      );
      expect(listedBlocks.error).toBeNull();
      expect(listedBlocks.data).toHaveLength(1);
      expect(listedBlocks.data?.[0]).toMatchObject({
        id: blockId,
        reason: "Lunch",
      });

      const updatedBlock = await userA.client.rpc(
        "update_master_availability_block",
        {
          p_block_id: blockId as string,
          p_date: "2030-02-05",
          p_end_local_time: "15:00",
          p_reason: "Updated lunch",
          p_start_local_time: "14:00",
          p_workspace_id: workspaceA,
        },
      );
      expect(updatedBlock.error).toBeNull();
      expect(updatedBlock.data).toMatchObject({ reason: "Updated lunch" });

      const duplicateBlock = await userA.client.rpc(
        "create_master_availability_block",
        {
          p_date: "2030-02-05",
          p_end_local_time: "15:30",
          p_reason: "Overlapping lunch",
          p_start_local_time: "14:30",
          p_workspace_id: workspaceA,
        },
      );
      expect(duplicateBlock.error?.message).toContain(
        "overlaps an existing block",
      );

      const crossWorkspaceUpdate = await userB.client.rpc(
        "update_master_availability_block",
        {
          p_block_id: blockId as string,
          p_date: "2030-02-05",
          p_end_local_time: "16:00",
          p_reason: "Cross-workspace update",
          p_start_local_time: "15:00",
          p_workspace_id: workspaceA,
        },
      );
      expect(crossWorkspaceUpdate.data).toBeNull();
      expect(crossWorkspaceUpdate.error?.message).toContain(
        "Workspace access denied",
      );

      const crossWorkspaceBlock = await userB.client.rpc(
        "create_master_availability_block",
        {
          p_date: "2030-02-05",
          p_end_local_time: "14:00",
          p_reason: "Cross-workspace attempt",
          p_start_local_time: "13:00",
          p_workspace_id: workspaceA,
        },
      );
      expect(crossWorkspaceBlock.data).toBeNull();
      expect(crossWorkspaceBlock.error?.message).toContain(
        "Workspace access denied",
      );

      const deletedBlock = await userA.client.rpc(
        "delete_master_availability_block",
        { p_block_id: blockId as string, p_workspace_id: workspaceA },
      );
      expect(deletedBlock.error).toBeNull();

      const crossWorkspaceRead = await userA.client
        .from("customers")
        .select("id")
        .eq("id", customerBId);
      expect(crossWorkspaceRead.error).toBeNull();
      expect(crossWorkspaceRead.data).toEqual([]);

      const crossWorkspaceInsert = await userA.client
        .from("appointments")
        .insert({
          currency_snapshot: "CZK",
          customer_id: customerBId,
          duration_minutes_snapshot: 60,
          ends_at: "2030-02-01T11:00:00.000Z",
          occupied_range: "[2030-02-01T10:00:00.000Z,2030-02-01T11:00:00.000Z)",
          price_amount_snapshot: 500,
          service_id: serviceBId,
          service_name_snapshot: "Workspace B Service",
          source: "master_created",
          starts_at: "2030-02-01T10:00:00.000Z",
          workspace_id: workspaceA,
        });
      expect(crossWorkspaceInsert.data).toBeNull();
      expect(crossWorkspaceInsert.error).not.toBeNull();

      await admin
        .from("workspaces")
        .delete()
        .in("id", [workspaceA, workspaceB]);
      await admin.auth.admin.deleteUser(userA.user.id);
      await admin.auth.admin.deleteUser(userB.user.id);
    },
  );

  rlsIntegrationTest(
    "limits service catalog mutations to managers and preserves service history",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceA = randomUUID();
      const workspaceB = randomUUID();
      const ownerEmail = `service-owner-${suffix}@example.test`;
      const memberEmail = `service-member-${suffix}@example.test`;
      const password = `Test-${suffix}-Password!`;

      const createdWorkspaces = await admin.from("workspaces").insert([
        { id: workspaceA, name: "Services A", slug: `services-a-${suffix}` },
        { id: workspaceB, name: "Services B", slug: `services-b-${suffix}` },
      ]);
      expect(createdWorkspaces.error).toBeNull();

      const owner = await createAuthenticatedTestUser({
        admin,
        email: ownerEmail,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });
      const member = await createAuthenticatedTestUser({
        admin,
        email: memberEmail,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });

      const memberships = await admin.from("workspace_members").insert([
        { role: "owner", user_id: owner.user.id, workspace_id: workspaceA },
        { role: "member", user_id: member.user.id, workspace_id: workspaceA },
      ]);
      expect(memberships.error).toBeNull();

      const service = await admin
        .from("services")
        .insert({
          duration_minutes: 60,
          name: "Initial service",
          price_amount: 700,
          workspace_id: workspaceA,
        })
        .select("id")
        .single();
      expect(service.error).toBeNull();
      const serviceId = service.data?.id;
      if (!serviceId) throw new Error("Service fixture was not created");

      const ownerServices = await owner.client
        .from("services")
        .select("id, name, archived_at, is_active")
        .eq("workspace_id", workspaceA);
      expect(ownerServices.error).toBeNull();
      expect(ownerServices.data).toHaveLength(1);

      const memberServices = await member.client
        .from("services")
        .select("id")
        .eq("workspace_id", workspaceA);
      expect(memberServices.error).toBeNull();
      expect(memberServices.data).toHaveLength(1);

      const createdByOwner = await owner.client
        .from("services")
        .insert({
          duration_minutes: 45,
          name: "Created by owner",
          price_amount: 500,
          workspace_id: workspaceA,
        })
        .select("id")
        .single();
      expect(createdByOwner.error).toBeNull();

      const createdByMember = await member.client
        .from("services")
        .insert({
          duration_minutes: 45,
          name: "Created by member",
          price_amount: 500,
          workspace_id: workspaceA,
        })
        .select("id")
        .single();
      expect(createdByMember.data).toBeNull();
      expect(createdByMember.error).not.toBeNull();

      const updatedByOwner = await owner.client
        .from("services")
        .update({ name: "Updated service" })
        .eq("id", serviceId)
        .eq("workspace_id", workspaceA)
        .select("name")
        .single();
      expect(updatedByOwner.error).toBeNull();
      expect(updatedByOwner.data?.name).toBe("Updated service");

      const updatedByMember = await member.client
        .from("services")
        .update({ name: "Member update" })
        .eq("id", serviceId)
        .eq("workspace_id", workspaceA)
        .select("name")
        .single();
      expect(updatedByMember.data).toBeNull();
      expect(updatedByMember.error).not.toBeNull();

      const archived = await owner.client
        .from("services")
        .update({ archived_at: new Date().toISOString(), is_active: false })
        .eq("id", serviceId)
        .eq("workspace_id", workspaceA)
        .select("archived_at, is_active")
        .single();
      expect(archived.error).toBeNull();
      expect(archived.data).toMatchObject({ is_active: false });

      const restored = await owner.client
        .from("services")
        .update({ archived_at: null, is_active: true })
        .eq("id", serviceId)
        .eq("workspace_id", workspaceA)
        .select("archived_at, is_active")
        .single();
      expect(restored.error).toBeNull();
      expect(restored.data).toMatchObject({
        archived_at: null,
        is_active: true,
      });

      const deleted = await owner.client
        .from("services")
        .delete()
        .eq("id", serviceId);
      expect(deleted.data).toBeNull();
      expect(deleted.error).toBeNull();

      const afterDelete = await owner.client
        .from("services")
        .select("id")
        .eq("id", serviceId)
        .single();
      expect(afterDelete.error).toBeNull();
      expect(afterDelete.data?.id).toBe(serviceId);

      const movedByAdmin = await admin
        .from("services")
        .update({ workspace_id: workspaceB })
        .eq("id", serviceId);
      expect(movedByAdmin.data).toBeNull();
      expect(movedByAdmin.error?.message).toContain(
        "Service workspace cannot be changed",
      );

      await admin
        .from("workspaces")
        .delete()
        .in("id", [workspaceA, workspaceB]);
      await admin.auth.admin.deleteUser(owner.user.id);
      await admin.auth.admin.deleteUser(member.user.id);
    },
    30_000,
  );

  rlsIntegrationTest(
    "uses tenant-scoped availability while allowing finer manual booking slots",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      const userEmail = `availability-${suffix}@example.test`;
      const outsiderEmail = `availability-outsider-${suffix}@example.test`;
      const password = `Test-${suffix}-Password!`;
      const serviceId = randomUUID();

      const workspace = await admin.from("workspaces").insert({
        id: workspaceId,
        name: "Availability Workspace",
        slug: `availability-${suffix}`,
        timezone: "Europe/Prague",
      });
      expect(workspace.error).toBeNull();

      const user = await createAuthenticatedTestUser({
        admin,
        email: userEmail,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });
      const outsider = await createAuthenticatedTestUser({
        admin,
        email: outsiderEmail,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });

      const membership = await admin.from("workspace_members").insert({
        role: "owner",
        user_id: user.user.id,
        workspace_id: workspaceId,
      });
      expect(membership.error).toBeNull();

      const bookingLink = await admin.from("booking_links").insert({
        slug: `availability-${suffix}`,
        workspace_id: workspaceId,
      });
      expect(bookingLink.error).toBeNull();

      const service = await admin
        .from("services")
        .insert({
          buffer_after_minutes: 30,
          duration_minutes: 60,
          id: serviceId,
          name: "Availability service",
          price_amount: 700,
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      expect(service.error).toBeNull();

      const weekdayRule = await admin
        .from("availability_rules")
        .insert({
          day_of_week: 4,
          end_local_time: "17:00",
          start_local_time: "09:00",
          valid_from: "2030-01-01",
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      const dstRule = await admin
        .from("availability_rules")
        .insert({
          day_of_week: 7,
          end_local_time: "05:00",
          start_local_time: "00:00",
          valid_from: "2030-01-01",
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      expect(weekdayRule.error).toBeNull();
      expect(dstRule.error).toBeNull();
      const weekdayRuleId = weekdayRule.data?.id;
      if (!weekdayRuleId) {
        throw new Error("Weekday availability rule was not created");
      }

      const availabilityBreak = await admin.from("availability_breaks").insert({
        availability_rule_id: weekdayRuleId,
        end_local_time: "13:00",
        start_local_time: "12:00",
      });
      expect(availabilityBreak.error).toBeNull();

      const customer = await admin
        .from("customers")
        .insert({ name: "Booked customer", workspace_id: workspaceId })
        .select("id")
        .single();
      expect(customer.error).toBeNull();
      const customerId = customer.data?.id;
      if (!customerId) {
        throw new Error("Customer fixture was not created");
      }

      const appointment = await admin.from("appointments").insert({
        currency_snapshot: "CZK",
        customer_id: customerId,
        duration_minutes_snapshot: 60,
        ends_at: "2030-03-28T14:00:00.000Z",
        occupied_range: "[2030-03-28T13:00:00.000Z,2030-03-28T14:00:00.000Z)",
        price_amount_snapshot: 700,
        service_id: serviceId,
        service_name_snapshot: "Availability service",
        source: "master_created",
        starts_at: "2030-03-28T13:00:00.000Z",
        status: "confirmed",
        workspace_id: workspaceId,
      });
      expect(appointment.error).toBeNull();

      const block = await user.client.rpc("create_master_availability_block", {
        p_date: "2030-03-28",
        p_end_local_time: "16:00",
        p_reason: "Personal task",
        p_start_local_time: "15:00",
        p_workspace_id: workspaceId,
      });
      expect(block.error).toBeNull();

      const appointmentDuringBlock = await admin.from("appointments").insert({
        currency_snapshot: "CZK",
        customer_id: customerId,
        duration_minutes_snapshot: 60,
        ends_at: "2030-03-28T15:15:00.000Z",
        occupied_range: "[2030-03-28T14:15:00.000Z,2030-03-28T15:15:00.000Z)",
        price_amount_snapshot: 700,
        service_id: serviceId,
        service_name_snapshot: "Availability service",
        source: "master_created",
        starts_at: "2030-03-28T14:15:00.000Z",
        status: "confirmed",
        workspace_id: workspaceId,
      });
      expect(appointmentDuringBlock.error?.message).toContain(
        "Selected time overlaps a personal availability block",
      );

      const masterSlots = await user.client.rpc("get_master_available_slots", {
        p_date: "2030-03-28",
        p_service_id: serviceId,
        p_workspace_id: workspaceId,
      });
      expect(masterSlots.error).toBeNull();
      expect(masterSlots.data?.map((slot) => slot.starts_at)).toContain(
        "2030-03-28T08:00:00+00:00",
      );
      expect(masterSlots.data?.map((slot) => slot.starts_at)).not.toContain(
        "2030-03-28T11:30:00+00:00",
      );
      expect(masterSlots.data?.map((slot) => slot.starts_at)).not.toContain(
        "2030-03-28T12:30:00+00:00",
      );

      if (!supabase) {
        throw new Error("Supabase client is not configured");
      }
      const publicSlots = await supabase.rpc("get_public_available_slots", {
        p_date: "2030-03-28",
        p_service_id: serviceId,
        p_slug: `availability-${suffix}`,
      });
      expect(publicSlots.error).toBeNull();
      expect(
        masterSlots.data?.some(
          (slot) => slot.starts_at === "2030-03-28T08:15:00+00:00",
        ),
      ).toBe(true);
      expect(
        publicSlots.data?.every((publicSlot) =>
          masterSlots.data?.some(
            (masterSlot) => masterSlot.starts_at === publicSlot.starts_at,
          ),
        ),
      ).toBe(true);
      expect(Object.keys(publicSlots.data?.[0] ?? {}).sort()).toEqual([
        "ends_at",
        "starts_at",
      ]);

      const dstSlots = await user.client.rpc("get_master_available_slots", {
        p_date: "2030-03-31",
        p_service_id: serviceId,
        p_workspace_id: workspaceId,
      });
      expect(dstSlots.error).toBeNull();
      const dstStartTimes = (dstSlots.data ?? []).map((slot) =>
        new Intl.DateTimeFormat("en-GB", {
          hour: "2-digit",
          hourCycle: "h23",
          minute: "2-digit",
          timeZone: "Europe/Prague",
        }).format(new Date(slot.starts_at)),
      );
      expect(dstStartTimes).not.toContain("02:00");

      const outsiderSlots = await outsider.client.rpc(
        "get_master_available_slots",
        {
          p_date: "2030-03-28",
          p_service_id: serviceId,
          p_workspace_id: workspaceId,
        },
      );
      expect(outsiderSlots.data).toBeNull();
      expect(outsiderSlots.error?.message).toContain("Workspace access denied");

      await admin.from("workspaces").delete().eq("id", workspaceId);
      await admin.auth.admin.deleteUser(user.user.id);
      await admin.auth.admin.deleteUser(outsider.user.id);
    },
    30_000,
  );

  integrationTest(
    "rejects direct anonymous access to appointments",
    async () => {
      if (!supabase) return;

      const appointments = await supabase.from("appointments").select("id");
      expect(appointments.data).toBeNull();
      expect(appointments.error).not.toBeNull();
    },
  );

  rlsIntegrationTest(
    "creates an idempotent confirmed master booking for a tenant",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      const serviceId = randomUUID();
      const email = `manual-booking-${suffix}@example.test`;
      const password = `Test-${suffix}-Password!`;

      expect(
        (
          await admin.from("workspaces").insert({
            id: workspaceId,
            name: "Manual Booking Workspace",
            slug: `manual-booking-${suffix}`,
            timezone: "Europe/Prague",
          })
        ).error,
      ).toBeNull();

      const user = await createAuthenticatedTestUser({
        admin,
        email,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });
      expect(
        (
          await admin.from("workspace_members").insert({
            role: "owner",
            user_id: user.user.id,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();
      expect(
        (
          await admin.from("services").insert({
            duration_minutes: 60,
            id: serviceId,
            name: "Manual booking service",
            price_amount: 700,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();
      expect(
        (
          await admin.from("availability_rules").insert({
            day_of_week: 4,
            end_local_time: "17:00",
            start_local_time: "09:00",
            valid_from: "2030-01-01",
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();

      const monthSlots = await user.client.rpc(
        "get_master_month_available_slots",
        {
          p_month_start: "2030-01-01",
          p_service_id: serviceId,
          p_workspace_id: workspaceId,
        },
      );
      expect(monthSlots.error).toBeNull();
      expect([
        ...new Set(monthSlots.data?.map((slot) => slot.available_date)),
      ]).toEqual([
        "2030-01-03",
        "2030-01-10",
        "2030-01-17",
        "2030-01-24",
        "2030-01-31",
      ]);
      const selectedSlot = monthSlots.data?.find(
        (slot) => slot.available_date === "2030-01-03",
      );
      expect(selectedSlot).toBeDefined();

      const idempotencyKey = `manual-${suffix}`;
      const first = await user.client.rpc("create_master_booking", {
        p_duration_minutes: 60,
        p_email: undefined,
        p_idempotency_key: idempotencyKey,
        p_name: "Manual customer",
        p_phone: undefined,
        p_price_amount: 700,
        p_service_id: serviceId,
        p_starts_at: selectedSlot?.starts_at as string,
        p_workspace_id: workspaceId,
      });
      expect(first.error).toBeNull();
      expect(first.data).toMatchObject({
        source: "master_created",
        status: "confirmed",
      });

      const retry = await user.client.rpc("create_master_booking", {
        p_idempotency_key: idempotencyKey,
        p_name: "Retry customer",
        p_service_id: serviceId,
        p_starts_at: selectedSlot?.starts_at as string,
        p_workspace_id: workspaceId,
      });
      expect(retry.error).toBeNull();
      expect(retry.data).toEqual(first.data);

      const customers = await user.client.rpc("list_master_customers", {
        p_workspace_id: workspaceId,
      });
      expect(customers.error).toBeNull();
      expect(customers.data).toHaveLength(1);
      expect(customers.data?.[0]).toMatchObject({
        email: null,
        name: "Manual customer",
        phone: null,
      });

      const appointments = await user.client.rpc("list_master_appointments", {
        p_from_date: "2030-01-03",
        p_to_date: "2030-01-03",
        p_workspace_id: workspaceId,
      });
      expect(appointments.error).toBeNull();
      expect(appointments.data).toHaveLength(1);
      expect(appointments.data?.[0]).toMatchObject({
        customer_name: "Manual customer",
        source: "master_created",
        status: "confirmed",
      });

      await admin.from("workspaces").delete().eq("id", workspaceId);
      await admin.auth.admin.deleteUser(user.user.id);
    },
    30_000,
  );

  rlsIntegrationTest(
    "lists only this workspace's pending public booking requests in urgency order",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      const serviceId = randomUUID();
      const customerId = randomUUID();
      const password = `Test-${suffix}-Password!`;
      const email = `booking-requests-${suffix}@example.test`;
      let userId: string | null = null;

      try {
        const workspace = await admin.from("workspaces").insert({
          id: workspaceId,
          name: "Booking Requests Workspace",
          slug: `booking-requests-${suffix}`,
        });
        expect(workspace.error).toBeNull();

        const user = await createAuthenticatedTestUser({
          admin,
          email,
          password,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        userId = user.user.id;
        expect(
          (
            await admin.from("workspace_members").insert({
              role: "owner",
              user_id: userId,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("services").insert({
              duration_minutes: 60,
              id: serviceId,
              name: "Request service",
              price_amount: 700,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("customers").insert({
              email: "request@example.test",
              id: customerId,
              name: "Request customer",
              phone: "+420111222333",
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();

        const appointments = await admin
          .from("appointments")
          .insert([
            {
              currency_snapshot: "CZK",
              customer_id: customerId,
              duration_minutes_snapshot: 60,
              ends_at: "2030-04-01T10:00:00.000Z",
              occupied_range:
                "[2030-04-01T09:00:00.000Z,2030-04-01T10:00:00.000Z)",
              price_amount_snapshot: 700,
              service_id: serviceId,
              service_name_snapshot: "Request service",
              source: "public_booking",
              starts_at: "2030-04-01T09:00:00.000Z",
              status: "pending",
              workspace_id: workspaceId,
            },
            {
              currency_snapshot: "CZK",
              customer_id: customerId,
              duration_minutes_snapshot: 60,
              ends_at: "2030-04-03T10:00:00.000Z",
              occupied_range:
                "[2030-04-03T09:00:00.000Z,2030-04-03T10:00:00.000Z)",
              price_amount_snapshot: 700,
              service_id: serviceId,
              service_name_snapshot: "Request service",
              source: "public_booking",
              starts_at: "2030-04-03T09:00:00.000Z",
              status: "pending",
              workspace_id: workspaceId,
            },
            {
              currency_snapshot: "CZK",
              customer_id: customerId,
              duration_minutes_snapshot: 60,
              ends_at: "2030-04-05T10:00:00.000Z",
              occupied_range:
                "[2030-04-05T09:00:00.000Z,2030-04-05T10:00:00.000Z)",
              price_amount_snapshot: 700,
              service_id: serviceId,
              service_name_snapshot: "Request service",
              source: "master_created",
              starts_at: "2030-04-05T09:00:00.000Z",
              status: "pending",
              workspace_id: workspaceId,
            },
            {
              currency_snapshot: "CZK",
              customer_id: customerId,
              duration_minutes_snapshot: 60,
              ends_at: "2030-04-07T10:00:00.000Z",
              occupied_range:
                "[2030-04-07T09:00:00.000Z,2030-04-07T10:00:00.000Z)",
              price_amount_snapshot: 700,
              service_id: serviceId,
              service_name_snapshot: "Request service",
              source: "public_booking",
              starts_at: "2030-04-07T09:00:00.000Z",
              status: "confirmed",
              workspace_id: workspaceId,
            },
          ])
          .select("id");
        expect(appointments.error).toBeNull();

        const result = await user.client.rpc(
          "list_master_pending_booking_requests",
          { p_workspace_id: workspaceId },
        );
        expect(result.error).toBeNull();
        expect(result.data).toHaveLength(2);
        expect(
          result.data?.map((request) =>
            new Date(request.starts_at).toISOString(),
          ),
        ).toEqual(["2030-04-01T09:00:00.000Z", "2030-04-03T09:00:00.000Z"]);
        expect(result.data?.[0]).toMatchObject({
          customer_email: "request@example.test",
          customer_name: "Request customer",
          customer_phone: "+420111222333",
          service_name: "Request service",
          status: "pending",
        });

        const earliestRequestId = result.data?.[0]?.id;
        if (!earliestRequestId)
          throw new Error("The earliest pending request was not listed");
        const declinedRequest = await user.client.rpc(
          "set_appointment_status",
          {
            p_appointment_id: earliestRequestId,
            p_status: "cancelled_by_master",
          },
        );
        expect(declinedRequest.error).toBeNull();
        const remainingRequests = await user.client.rpc(
          "list_master_pending_booking_requests",
          { p_workspace_id: workspaceId },
        );
        expect(remainingRequests.data).toHaveLength(1);
        expect(
          new Date(remainingRequests.data?.[0]?.starts_at ?? "").toISOString(),
        ).toBe("2030-04-03T09:00:00.000Z");

        const outsider = await createAuthenticatedTestUser({
          admin,
          email: `booking-requests-outsider-${suffix}@example.test`,
          password: `Test-${suffix}-Outsider!`,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        const denied = await outsider.client.rpc(
          "list_master_pending_booking_requests",
          { p_workspace_id: workspaceId },
        );
        expect(denied.error?.code).toBe("42501");
        await admin.auth.admin.deleteUser(outsider.user.id);
      } finally {
        await admin.from("workspaces").delete().eq("id", workspaceId);
        if (userId) await admin.auth.admin.deleteUser(userId);
      }
    },
    30_000,
  );

  rlsIntegrationTest(
    "enforces the appointment status lifecycle and records transitions",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      const serviceId = randomUUID();
      const customerId = randomUUID();
      const email = `status-lifecycle-${suffix}@example.test`;
      const password = `Test-${suffix}-Password!`;
      // This is April 3 in the Prague workspace, but still April 2 in UTC.
      const startsAt = "2030-04-02T22:30:00.000Z";
      const endsAt = "2030-04-02T23:30:00.000Z";

      expect(
        (
          await admin.from("workspaces").insert({
            id: workspaceId,
            name: "Status Lifecycle Workspace",
            slug: `status-lifecycle-${suffix}`,
          })
        ).error,
      ).toBeNull();

      const user = await createAuthenticatedTestUser({
        admin,
        email,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });
      expect(
        (
          await admin.from("workspace_members").insert({
            role: "owner",
            user_id: user.user.id,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();
      expect(
        (
          await admin.from("services").insert({
            duration_minutes: 60,
            id: serviceId,
            name: "Lifecycle service",
            price_amount: 700,
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();
      expect(
        (
          await admin.from("customers").insert({
            email: `lifecycle-client-${suffix}@example.test`,
            id: customerId,
            name: "Lifecycle customer",
            workspace_id: workspaceId,
          })
        ).error,
      ).toBeNull();

      const appointment = await admin
        .from("appointments")
        .insert({
          currency_snapshot: "CZK",
          customer_id: customerId,
          duration_minutes_snapshot: 60,
          ends_at: endsAt,
          occupied_range: `[${startsAt},${endsAt})`,
          price_amount_snapshot: 700,
          service_id: serviceId,
          service_name_snapshot: "Lifecycle service",
          source: "public_booking",
          starts_at: startsAt,
          status: "pending",
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      expect(appointment.error).toBeNull();
      const appointmentId = appointment.data?.id;
      if (!appointmentId)
        throw new Error("Lifecycle appointment was not created");

      const paymentBeforeCompletion = await user.client.rpc(
        "set_master_appointment_paid_amount",
        { p_appointment_id: appointmentId, p_paid_amount: 350 },
      );
      expect(paymentBeforeCompletion.error?.message).toContain(
        "completed appointments",
      );

      const confirmed = await user.client.rpc("set_appointment_status", {
        p_appointment_id: appointmentId,
        p_status: "confirmed",
      });
      expect(confirmed.error).toBeNull();
      expect(confirmed.data).toMatchObject({
        id: appointmentId,
        status: "confirmed",
      });
      const acceptedNotification = await admin
        .from("booking_decision_email_outbox")
        .select("decision, recipient, status")
        .eq("appointment_id", appointmentId);
      expect(acceptedNotification.error).toBeNull();
      expect(acceptedNotification.data).toEqual([
        {
          decision: "accepted",
          recipient: `lifecycle-client-${suffix}@example.test`,
          status: "not_configured",
        },
      ]);
      const excludedFromSmokeTest = await admin.rpc(
        "claim_booking_decision_emails_for_delivery",
        {
          p_batch_size: 20,
          p_recipient_allowlist: ["controlled-inbox@example.test"],
        },
      );
      expect(excludedFromSmokeTest.error).toBeNull();
      expect(excludedFromSmokeTest.data).toEqual([]);
      const queuedNotification = await admin
        .from("booking_decision_email_outbox")
        .select("status")
        .eq("appointment_id", appointmentId)
        .single();
      expect(queuedNotification.data?.status).toBe("not_configured");
      const includedInSmokeTest = await admin.rpc(
        "claim_booking_decision_emails_for_delivery",
        {
          p_batch_size: 20,
          p_recipient_allowlist: [`lifecycle-client-${suffix}@example.test`],
        },
      );
      expect(includedInSmokeTest.error).toBeNull();
      expect(includedInSmokeTest.data).toEqual([
        expect.objectContaining({
          decision: "accepted",
          recipient: `lifecycle-client-${suffix}@example.test`,
          duration_minutes: 60,
          price_amount: 700,
          currency: "CZK",
        }),
      ]);

      const completed = await user.client.rpc("set_appointment_status", {
        p_appointment_id: appointmentId,
        p_status: "completed",
      });
      expect(completed.error).toBeNull();
      expect(completed.data).toMatchObject({
        id: appointmentId,
        status: "completed",
      });

      const payment = await user.client.rpc(
        "set_master_appointment_paid_amount",
        { p_appointment_id: appointmentId, p_paid_amount: 350 },
      );
      expect(payment.error).toBeNull();
      expect(payment.data).toMatchObject({
        id: appointmentId,
        paid_amount: 350,
      });
      const aboveServicePrice = await user.client.rpc(
        "set_master_appointment_paid_amount",
        { p_appointment_id: appointmentId, p_paid_amount: 701 },
      );
      expect(aboveServicePrice.error).toBeNull();
      expect(aboveServicePrice.data).toMatchObject({ paid_amount: 701 });
      const overPrecision = await user.client.rpc(
        "set_master_appointment_paid_amount",
        { p_appointment_id: appointmentId, p_paid_amount: 350.123 },
      );
      expect(overPrecision.error?.message).toContain("payment amount");

      // Payments ledger: each accepted amount keeps its method; older builds
      // still sending a total add an 'unspecified' difference row.
      const cashPayment = await user.client.rpc(
        "record_master_appointment_payment",
        { p_amount: 50, p_appointment_id: appointmentId, p_method: "cash" },
      );
      expect(cashPayment.error).toBeNull();
      expect(cashPayment.data).toMatchObject({
        paidAmount: 751,
        payment: { amount: 50, appointmentId, method: "cash" },
      });
      const cashPaymentId = (
        cashPayment.data as { payment: { id: string } } | null
      )?.payment.id;
      if (!cashPaymentId) throw new Error("Cash payment was not recorded");
      const withoutMethod = await user.client.rpc(
        "record_master_appointment_payment",
        {
          p_amount: 10,
          p_appointment_id: appointmentId,
          p_method: "unspecified",
        },
      );
      expect(withoutMethod.error?.message).toContain("method is required");
      const zeroPayment = await user.client.rpc(
        "record_master_appointment_payment",
        { p_amount: 0, p_appointment_id: appointmentId, p_method: "card" },
      );
      expect(zeroPayment.error?.message).toContain("payment amount");

      const ledgerList = await user.client.rpc(
        "list_master_appointment_payments",
        { p_appointment_id: appointmentId },
      );
      expect(ledgerList.error).toBeNull();
      expect(ledgerList.data).toEqual([
        expect.objectContaining({ amount: 350, method: "unspecified" }),
        expect.objectContaining({ amount: 351, method: "unspecified" }),
        expect.objectContaining({ amount: 50, method: "cash" }),
      ]);

      const voided = await user.client.rpc("void_master_appointment_payment", {
        p_payment_id: cashPaymentId,
      });
      expect(voided.error).toBeNull();
      expect(voided.data).toMatchObject({
        paidAmount: 701,
        payment: { amount: -50, method: "cash", voidsPaymentId: cashPaymentId },
      });
      const voidedTwice = await user.client.rpc(
        "void_master_appointment_payment",
        { p_payment_id: cashPaymentId },
      );
      expect(voidedTwice.error?.message).toContain("already cancelled");
      const voidId = (voided.data as { payment: { id: string } } | null)
        ?.payment.id;
      if (!voidId) throw new Error("Payment cancellation was not recorded");
      const voidOfVoid = await user.client.rpc(
        "void_master_appointment_payment",
        { p_payment_id: voidId },
      );
      expect(voidOfVoid.error?.message).toContain("cannot be cancelled");

      const legacyLower = await user.client.rpc(
        "set_master_appointment_paid_amount",
        { p_appointment_id: appointmentId, p_paid_amount: 600 },
      );
      expect(legacyLower.error).toBeNull();
      const ledger = await admin
        .from("appointment_payments")
        .select("amount")
        .eq("appointment_id", appointmentId);
      expect(ledger.error).toBeNull();
      const ledgerTotal = (ledger.data ?? []).reduce(
        (sum, row) => sum + Number(row.amount),
        0,
      );
      const storedTotal = await admin
        .from("appointments")
        .select("paid_amount")
        .eq("id", appointmentId)
        .single();
      expect(ledgerTotal).toBe(600);
      expect(Number(storedTotal.data?.paid_amount)).toBe(600);
      const legacyRestore = await user.client.rpc(
        "set_master_appointment_paid_amount",
        { p_appointment_id: appointmentId, p_paid_amount: 701 },
      );
      expect(legacyRestore.error).toBeNull();

      const outsider = await createAuthenticatedTestUser({
        admin,
        email: `status-outsider-${suffix}@example.test`,
        password: `Test-${suffix}-Outsider!`,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });
      const crossWorkspacePayment = await outsider.client.rpc(
        "set_master_appointment_paid_amount",
        { p_appointment_id: appointmentId, p_paid_amount: 350 },
      );
      expect(crossWorkspacePayment.error?.code).toBe("42501");
      const crossWorkspaceRecord = await outsider.client.rpc(
        "record_master_appointment_payment",
        { p_amount: 10, p_appointment_id: appointmentId, p_method: "cash" },
      );
      expect(crossWorkspaceRecord.error?.code).toBe("42501");
      const crossWorkspaceList = await outsider.client.rpc(
        "list_master_appointment_payments",
        { p_appointment_id: appointmentId },
      );
      expect(crossWorkspaceList.error?.code).toBe("42501");
      const crossWorkspaceVoid = await outsider.client.rpc(
        "void_master_appointment_payment",
        { p_payment_id: cashPaymentId },
      );
      expect(crossWorkspaceVoid.error?.code).toBe("42501");
      const directLedgerRead = await user.client
        .from("appointment_payments")
        .select("id")
        .eq("appointment_id", appointmentId);
      expect(directLedgerRead.data ?? []).toEqual([]);

      const invalidTransition = await user.client.rpc(
        "set_appointment_status",
        {
          p_appointment_id: appointmentId,
          p_status: "confirmed",
        },
      );
      expect(invalidTransition.data).toBeNull();
      expect(invalidTransition.error?.message).toContain(
        "Invalid appointment status transition",
      );

      const declinedAppointment = await admin
        .from("appointments")
        .insert({
          currency_snapshot: "CZK",
          customer_id: customerId,
          duration_minutes_snapshot: 60,
          ends_at: "2030-04-03T23:30:00.000Z",
          occupied_range: "[2030-04-03T22:30:00.000Z,2030-04-03T23:30:00.000Z)",
          price_amount_snapshot: 700,
          service_id: serviceId,
          service_name_snapshot: "Lifecycle service",
          source: "public_booking",
          starts_at: "2030-04-03T22:30:00.000Z",
          status: "pending",
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      expect(declinedAppointment.error).toBeNull();
      const declinedId = declinedAppointment.data?.id;
      if (!declinedId) throw new Error("Declined appointment was not created");

      const declined = await user.client.rpc("set_appointment_status", {
        p_appointment_id: declinedId,
        p_status: "cancelled_by_master",
      });
      expect(declined.error).toBeNull();
      const declinedAgain = await user.client.rpc("set_appointment_status", {
        p_appointment_id: declinedId,
        p_status: "cancelled_by_master",
      });
      expect(declinedAgain.error).toBeNull();
      const decisionNotifications = await admin
        .from("booking_decision_email_outbox")
        .select("appointment_id, decision")
        .in("appointment_id", [appointmentId, declinedId]);
      expect(decisionNotifications.error).toBeNull();
      expect(decisionNotifications.data).toHaveLength(2);
      expect(decisionNotifications.data).toEqual(
        expect.arrayContaining([
          { appointment_id: appointmentId, decision: "accepted" },
          { appointment_id: declinedId, decision: "declined" },
        ]),
      );
      const oldFinalizedAt = new Date(
        Date.now() - 31 * 24 * 60 * 60 * 1000,
      ).toISOString();
      const finalizedNotification = await admin
        .from("booking_decision_email_outbox")
        .update({
          finalized_at: oldFinalizedAt,
          status: "accepted_by_provider",
        })
        .eq("appointment_id", appointmentId);
      expect(finalizedNotification.error).toBeNull();
      const oldUnconfiguredNotification = await admin
        .from("booking_decision_email_outbox")
        .update({
          created_at: new Date(
            Date.now() - 91 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        })
        .eq("appointment_id", declinedId);
      expect(oldUnconfiguredNotification.error).toBeNull();
      const purgedNotifications = await admin.rpc(
        "purge_expired_booking_decision_emails",
      );
      expect(purgedNotifications.error).toBeNull();
      expect(purgedNotifications.data).toBe(2);
      const remainingNotifications = await admin
        .from("booking_decision_email_outbox")
        .select("id")
        .in("appointment_id", [appointmentId, declinedId]);
      expect(remainingNotifications.data).toEqual([]);

      const events = await user.client
        .from("appointment_events")
        .select("from_status, to_status, event_type")
        .eq("appointment_id", appointmentId)
        .order("created_at");
      expect(events.error).toBeNull();
      expect(events.data).toEqual(
        expect.arrayContaining([
          {
            event_type: "confirmed",
            from_status: "pending",
            to_status: "confirmed",
          },
          {
            event_type: "completed",
            from_status: "confirmed",
            to_status: "completed",
          },
        ]),
      );

      const listed = await user.client.rpc("list_master_appointments", {
        p_from_date: "2030-04-03",
        p_to_date: "2030-04-03",
        p_workspace_id: workspaceId,
      });
      expect(listed.error).toBeNull();
      expect(listed.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: appointmentId,
            is_new_customer: true,
            is_returning_customer: false,
            paid_amount: 701,
            status: "completed",
          }),
        ]),
      );
      const listedUtcPreviousDay = await user.client.rpc(
        "list_master_appointments",
        {
          p_from_date: "2030-04-02",
          p_to_date: "2030-04-02",
          p_workspace_id: workspaceId,
        },
      );
      expect(listedUtcPreviousDay.error).toBeNull();
      expect(listedUtcPreviousDay.data).toEqual([]);

      await admin.from("workspaces").delete().eq("id", workspaceId);
      await admin.auth.admin.deleteUser(user.user.id);
      await admin.auth.admin.deleteUser(outsider.user.id);
    },
  );

  integrationTest("limits new public booking attempts", async () => {
    if (!supabaseUrl || !supabasePublishableKey) return;
    // Exhaust only this test's own IP budget, never the runner's shared one.
    const flooder = createAnonymousTestClientWithOwnIp({
      publishableKey: supabasePublishableKey,
      url: supabaseUrl,
    });

    const firstDate = new Date("2030-01-07T00:00:00Z");
    const errors: string[] = [];

    for (let attempt = 0; attempt < 50; attempt += 1) {
      const bookingDate = firstDate.toISOString().slice(0, 10);
      const slots = await flooder.rpc("get_public_available_slots", {
        p_date: bookingDate,
        p_service_id: serviceId,
        p_slug: "demo-studio",
      });
      const slot = slots.data?.[0];

      if (slot?.starts_at) {
        const booking = await flooder.rpc("create_public_booking", {
          p_email: `quota-${attempt}@example.test`,
          p_idempotency_key: `quota-${Date.now()}-${attempt}`,
          p_name: `Quota test ${attempt}`,
          p_phone: `+42011122${String(attempt).padStart(4, "0")}`,
          p_service_id: serviceId,
          p_slug: "demo-studio",
          p_starts_at: slot.starts_at,
        });

        if (booking.error) {
          errors.push(booking.error.message);
        }
      }

      firstDate.setUTCDate(firstDate.getUTCDate() + 1);
    }

    expect(
      errors.some(
        (message) =>
          message.includes("temporarily unavailable") ||
          message.includes("Too many booking requests"),
      ),
    ).toBe(true);
  });
});

describe("customer directory RPC", () => {
  rlsIntegrationTest(
    "returns workspace-scoped customers and their appointment history",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      const otherWorkspaceId = randomUUID();
      const customerId = randomUUID();
      const otherCustomerId = randomUUID();
      const pendingAppointmentId = randomUUID();
      const waitingListEntryId = randomUUID();
      const accessTokenId = randomUUID();
      const email = `customer-directory-${suffix}@example.test`;
      const password = `Test-${suffix}-Password!`;
      let userId: string | undefined;

      try {
        expect(
          (
            await admin.from("workspaces").insert([
              {
                id: workspaceId,
                name: "Customer Directory Workspace",
                slug: `customer-directory-${suffix}`,
              },
              {
                id: otherWorkspaceId,
                name: "Other Customer Directory Workspace",
                slug: `other-customer-directory-${suffix}`,
              },
            ])
          ).error,
        ).toBeNull();

        const user = await createAuthenticatedTestUser({
          admin,
          email,
          password,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        userId = user.user.id;
        expect(
          (
            await admin.from("workspace_members").insert({
              role: "owner",
              user_id: user.user.id,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();

        expect(
          (
            await admin.from("customers").insert([
              {
                email: "anna@example.test",
                id: customerId,
                name: "Anna Customer",
                notes: "Prefers mornings",
                phone: "+420111222333",
                workspace_id: workspaceId,
              },
              {
                email: "other@example.test",
                id: otherCustomerId,
                name: "Other Workspace Customer",
                workspace_id: otherWorkspaceId,
              },
            ])
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("appointments").insert({
              completed_at: "2020-04-03T10:00:00.000Z",
              currency_snapshot: "CZK",
              customer_id: customerId,
              duration_minutes_snapshot: 60,
              ends_at: "2020-04-03T10:00:00.000Z",
              occupied_range:
                "[2020-04-03T09:00:00.000Z,2020-04-03T10:00:00.000Z)",
              price_amount_snapshot: 700,
              service_name_snapshot: "Directory service",
              source: "master_created",
              starts_at: "2020-04-03T09:00:00.000Z",
              status: "completed",
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();

        const service = await admin
          .from("services")
          .insert({
            duration_minutes: 60,
            name: "Privacy test service",
            price_amount: 900,
            workspace_id: workspaceId,
          })
          .select("id")
          .single();
        expect(service.error).toBeNull();
        if (!service.data)
          throw new Error("Privacy test service was not created");

        expect(
          (
            await admin.from("appointments").insert({
              customer_id: customerId,
              customer_note: "Sensitive booking note",
              currency_snapshot: "CZK",
              duration_minutes_snapshot: 60,
              ends_at: "2030-04-03T11:00:00.000Z",
              id: pendingAppointmentId,
              occupied_range:
                "[2030-04-03T10:00:00.000Z,2030-04-03T11:00:00.000Z)",
              price_amount_snapshot: 900,
              service_id: service.data.id,
              service_name_snapshot: "Privacy test service",
              source: "public_booking",
              starts_at: "2030-04-03T10:00:00.000Z",
              status: "pending",
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("appointment_events").insert({
              appointment_id: pendingAppointmentId,
              event_type: "created",
              reason: "Sensitive event note",
              to_status: "pending",
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("waiting_list_entries").insert({
              customer_email: "anna@example.test",
              customer_id: customerId,
              customer_name: "Anna Customer",
              customer_phone: "+420111222333",
              desired_date: "2030-04-04",
              id: waitingListEntryId,
              note: "Sensitive wait-list note",
              service_id: service.data.id,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("appointment_access_tokens").insert({
              appointment_id: pendingAppointmentId,
              expires_at: "2030-04-02T00:00:00.000Z",
              id: accessTokenId,
              purpose: "manage",
              token_hash: `privacy-test-${suffix}`,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("notification_jobs").insert({
              appointment_id: pendingAppointmentId,
              channel: "email",
              recipient: "anna@example.test",
              scheduled_for: "2030-04-02T00:00:00.000Z",
              type: "confirmation",
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("booking_decision_email_outbox").insert({
              appointment_id: pendingAppointmentId,
              decision: "accepted",
              locale: "en",
              recipient: "anna@example.test",
              service_name: "Privacy test service",
              starts_at: "2030-04-03T10:00:00.000Z",
              timezone: "Europe/Prague",
              workspace_id: workspaceId,
              workspace_name: "Customer Directory Workspace",
            })
          ).error,
        ).toBeNull();

        const directory = await user.client.rpc(
          "list_master_customer_directory",
          { p_workspace_id: workspaceId },
        );
        expect(directory.error).toBeNull();
        expect(directory.data).toHaveLength(1);
        expect(directory.data?.[0]).toMatchObject({
          completed_visits: 1,
          email: "anna@example.test",
          id: customerId,
          name: "Anna Customer",
          notes: "Prefers mornings",
          phone: "+420111222333",
        });
        const profile = await user.client.rpc("get_master_customer_profile", {
          p_workspace_id: workspaceId,
          p_customer_id: customerId,
        });
        expect(profile.error).toBeNull();
        expect(profile.data?.[0]).toMatchObject({
          id: customerId,
          completed_visits: 1,
        });
        const forbiddenProfile = await user.client.rpc(
          "get_master_customer_profile",
          {
            p_workspace_id: otherWorkspaceId,
            p_customer_id: otherCustomerId,
          },
        );
        expect(forbiddenProfile.error?.code).toBe("42501");

        const contact = await user.client
          .from("customers")
          .select("phone")
          .eq("workspace_id", workspaceId)
          .eq("id", customerId)
          .is("anonymized_at", null)
          .maybeSingle();
        expect(contact.error).toBeNull();
        expect(contact.data).toEqual({ phone: "+420111222333" });

        const history = await user.client.rpc("list_master_customer_history", {
          p_customer_id: customerId,
          p_workspace_id: workspaceId,
        });
        expect(history.error).toBeNull();
        expect(history.data).toHaveLength(2);
        expect(history.data).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              customer_id: customerId,
              duration_minutes: 60,
              price_amount: 700,
              service_name: "Directory service",
              status: "completed",
            }),
            expect.objectContaining({
              customer_id: customerId,
              service_name: "Privacy test service",
              status: "pending",
            }),
          ]),
        );

        const crossWorkspaceHistory = await user.client.rpc(
          "list_master_customer_history",
          { p_customer_id: otherCustomerId, p_workspace_id: workspaceId },
        );
        expect(crossWorkspaceHistory.data).toBeNull();
        expect(crossWorkspaceHistory.error?.code).toBe("P0002");

        const crossWorkspaceContact = await user.client
          .from("customers")
          .select("phone")
          .eq("workspace_id", workspaceId)
          .eq("id", otherCustomerId)
          .maybeSingle();
        expect(crossWorkspaceContact.data).toBeNull();
        expect(crossWorkspaceContact.error).toBeNull();

        const crossWorkspaceAnonymization = await user.client.rpc(
          "anonymize_master_customer",
          { p_customer_id: otherCustomerId, p_workspace_id: otherWorkspaceId },
        );
        expect(crossWorkspaceAnonymization.error?.code).toBe("42501");

        const anonymize = await user.client.rpc("anonymize_master_customer", {
          p_customer_id: customerId,
          p_workspace_id: workspaceId,
        });
        expect(anonymize.error).toBeNull();
        const repeatedAnonymize = await user.client.rpc(
          "anonymize_master_customer",
          { p_customer_id: customerId, p_workspace_id: workspaceId },
        );
        expect(repeatedAnonymize.error).toBeNull();

        const erasedCustomer = await admin
          .from("customers")
          .select(
            "name, email, phone, normalized_email, normalized_phone, notes, anonymized_at, auth_user_id",
          )
          .eq("id", customerId)
          .single();
        expect(erasedCustomer.error).toBeNull();
        expect(erasedCustomer.data).toMatchObject({
          anonymized_at: expect.any(String),
          auth_user_id: null,
          email: null,
          name: "Anonymized customer",
          notes: null,
          normalized_email: null,
          normalized_phone: null,
          phone: null,
        });
        const otherWorkspaceCustomer = await admin
          .from("customers")
          .select("email, name")
          .eq("id", otherCustomerId)
          .single();
        expect(otherWorkspaceCustomer.data).toEqual({
          email: "other@example.test",
          name: "Other Workspace Customer",
        });

        const anonymizedDirectory = await user.client.rpc(
          "list_master_customer_directory",
          { p_workspace_id: workspaceId },
        );
        expect(anonymizedDirectory.error).toBeNull();
        expect(anonymizedDirectory.data).toEqual([]);
        const anonymizedBookingSearch = await user.client.rpc(
          "list_master_customers",
          { p_workspace_id: workspaceId, p_search: "Anonymized customer" },
        );
        expect(anonymizedBookingSearch.error).toBeNull();
        expect(anonymizedBookingSearch.data).toEqual([]);
        const erasedProfile = await user.client.rpc(
          "get_master_customer_profile",
          {
            p_workspace_id: workspaceId,
            p_customer_id: customerId,
          },
        );
        expect(erasedProfile.error).toBeNull();
        expect(erasedProfile.data).toEqual([]);
        expect(
          (
            await admin.from("customers").insert(
              Array.from({ length: 105 }, (_, index) => ({
                workspace_id: workspaceId,
                name: `Searchfixture ${index}`,
              })),
            )
          ).error,
        ).toBeNull();
        const manyCustomers = await user.client.rpc("list_master_customers", {
          p_workspace_id: workspaceId,
          p_search: "Searchfixture",
        });
        expect(manyCustomers.error).toBeNull();
        expect(manyCustomers.data).toHaveLength(105);
        const secondPage = await user.client
          .rpc("list_master_customers", {
            p_workspace_id: workspaceId,
            p_search: "Searchfixture",
          })
          .range(100, 199);
        expect(secondPage.error).toBeNull();
        expect(secondPage.data).toHaveLength(5);
        const anonymizedCustomerHistory = await user.client.rpc(
          "list_master_customer_history",
          { p_customer_id: customerId, p_workspace_id: workspaceId },
        );
        expect(anonymizedCustomerHistory.data).toBeNull();
        expect(anonymizedCustomerHistory.error?.code).toBe("P0002");

        const anonymizedWaitingList = await user.client.rpc(
          "list_master_waiting_list",
          { p_workspace_id: workspaceId },
        );
        expect(anonymizedWaitingList.error).toBeNull();
        expect(anonymizedWaitingList.data).toEqual([]);

        const pendingRequests = await user.client.rpc(
          "list_master_pending_booking_requests",
          { p_workspace_id: workspaceId },
        );
        expect(pendingRequests.error).toBeNull();
        expect(pendingRequests.data).toContainEqual(
          expect.objectContaining({
            customer_email: null,
            customer_name: "Anonymized customer",
            customer_phone: null,
            id: pendingAppointmentId,
          }),
        );

        const appointments = await user.client
          .from("appointments")
          .select("id, customer_note, price_amount_snapshot")
          .eq("workspace_id", workspaceId)
          .eq("customer_id", customerId);
        expect(appointments.error).toBeNull();
        expect(appointments.data).toHaveLength(2);
        expect(appointments.data).toContainEqual(
          expect.objectContaining({
            customer_note: null,
            id: pendingAppointmentId,
            price_amount_snapshot: 900,
          }),
        );

        const retainedScheduleHistory = await user.client.rpc(
          "list_master_appointments",
          {
            p_from_date: "2030-04-03",
            p_to_date: "2030-04-03",
            p_workspace_id: workspaceId,
          },
        );
        expect(retainedScheduleHistory.error).toBeNull();
        expect(retainedScheduleHistory.data).toContainEqual(
          expect.objectContaining({
            customer_name: "Anonymized customer",
            id: pendingAppointmentId,
            price_amount: 900,
          }),
        );

        const event = await admin
          .from("appointment_events")
          .select("reason")
          .eq("appointment_id", pendingAppointmentId)
          .single();
        expect(event.data).toEqual({ reason: null });
        const waitingEntry = await admin
          .from("waiting_list_entries")
          .select("id")
          .eq("id", waitingListEntryId)
          .maybeSingle();
        expect(waitingEntry.data).toBeNull();
        const revokedToken = await admin
          .from("appointment_access_tokens")
          .select("revoked_at")
          .eq("id", accessTokenId)
          .single();
        expect(revokedToken.data?.revoked_at).not.toBeNull();
        const notifications = await admin
          .from("notification_jobs")
          .select("id")
          .eq("appointment_id", pendingAppointmentId);
        expect(notifications.data).toEqual([]);
        const emails = await admin
          .from("booking_decision_email_outbox")
          .select("id")
          .eq("appointment_id", pendingAppointmentId);
        expect(emails.data).toEqual([]);
      } finally {
        const deletedWorkspaces = await admin
          .from("workspaces")
          .delete()
          .in("id", [workspaceId, otherWorkspaceId]);
        const deletedUser = userId
          ? await admin.auth.admin.deleteUser(userId)
          : null;
        expect(deletedWorkspaces.error).toBeNull();
        expect(deletedUser?.error).toBeNull();
      }
    },
    30_000,
  );

  rlsIntegrationTest(
    "limits customer appointment links to expiring, revocable booking details",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey) {
        return;
      }

      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      const otherWorkspaceId = randomUUID();
      const password = `Test-${suffix}-Password!`;
      const owner = await createAuthenticatedTestUser({
        admin,
        email: `appointment-link-${suffix}@example.test`,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });
      const otherOwner = await createAuthenticatedTestUser({
        admin,
        email: `appointment-link-other-${suffix}@example.test`,
        password,
        publishableKey: supabasePublishableKey,
        url: supabaseUrl,
      });

      await admin.from("workspaces").insert([
        {
          id: workspaceId,
          name: "Appointment link studio",
          slug: `appointment-link-${suffix}`,
        },
        {
          id: otherWorkspaceId,
          name: "Other appointment studio",
          slug: `appointment-link-other-${suffix}`,
        },
      ]);
      await admin.from("workspace_members").insert([
        {
          role: "owner",
          user_id: owner.user.id,
          workspace_id: workspaceId,
        },
        {
          role: "owner",
          user_id: otherOwner.user.id,
          workspace_id: otherWorkspaceId,
        },
      ]);
      const customer = await admin
        .from("customers")
        .insert({
          email: "private@example.test",
          name: "Private Customer",
          phone: "+420123456789",
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      const customerId = customer.data?.id;
      expect(customer.error).toBeNull();
      if (!customerId) throw new Error("Customer fixture was not created");

      const appointment = await admin
        .from("appointments")
        .insert({
          currency_snapshot: "CZK",
          customer_id: customerId,
          duration_minutes_snapshot: 60,
          ends_at: "2030-03-01T11:00:00.000Z",
          occupied_range: "[2030-03-01T10:00:00.000Z,2030-03-01T11:00:00.000Z)",
          price_amount_snapshot: 700,
          service_name_snapshot: "Private Service",
          source: "master_created",
          starts_at: "2030-03-01T10:00:00.000Z",
          status: "pending",
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      const appointmentId = appointment.data?.id;
      expect(appointment.error).toBeNull();
      if (!appointmentId)
        throw new Error("Appointment fixture was not created");

      const withoutConsent = await owner.client.rpc(
        "create_customer_appointment_link",
        {
          p_appointment_id: appointmentId,
          p_customer_consent_confirmed: false,
        },
      );
      expect(withoutConsent.error?.message).toContain("consent is required");
      const crossWorkspaceLink = await otherOwner.client.rpc(
        "create_customer_appointment_link",
        { p_appointment_id: appointmentId, p_customer_consent_confirmed: true },
      );
      expect(crossWorkspaceLink.data).toBeNull();
      expect(crossWorkspaceLink.error?.message).toContain(
        "Appointment access denied",
      );

      const createdLink = await owner.client.rpc(
        "create_customer_appointment_link",
        { p_appointment_id: appointmentId, p_customer_consent_confirmed: true },
      );
      expect(createdLink.error).toBeNull();
      const token = (createdLink.data as { token?: string } | null)?.token;
      expect(token).toMatch(/^[0-9a-f]{128}$/);
      if (!token) throw new Error("Appointment link token was not created");

      const storedToken = await admin
        .from("appointment_access_tokens")
        .select("token_hash, expires_at, revoked_at")
        .eq("appointment_id", appointmentId)
        .single();
      expect(storedToken.error).toBeNull();
      expect(storedToken.data?.token_hash).not.toBe(token);
      expect(storedToken.data?.token_hash).toMatch(/^[0-9a-f]{64}$/);

      const shareOpened = await owner.client.rpc("record_customer_link_share", {
        p_appointment_id: appointmentId,
        p_status: "share_sheet_opened",
      });
      expect(shareOpened.error).toBeNull();
      const notificationEvents = await owner.client
        .from("appointment_notification_events")
        .select("status, error_code, channel")
        .eq("appointment_id", appointmentId);
      expect(notificationEvents.error).toBeNull();
      expect(notificationEvents.data?.map((event) => event.status)).toEqual(
        expect.arrayContaining(["manual_required", "share_sheet_opened"]),
      );
      const crossWorkspaceEvents = await otherOwner.client
        .from("appointment_notification_events")
        .select("status")
        .eq("appointment_id", appointmentId);
      expect(crossWorkspaceEvents.error).toBeNull();
      expect(crossWorkspaceEvents.data).toEqual([]);

      const details = await supabase?.rpc("get_customer_appointment", {
        p_token: token,
      });
      expect(details?.error).toBeNull();
      expect(details?.data).toMatchObject({
        canCancel: true,
        canConfirm: true,
        serviceName: "Private Service",
        status: "pending",
        workspaceName: "Appointment link studio",
      });
      expect(details?.data).not.toHaveProperty("customerName");
      expect(details?.data).not.toHaveProperty("email");
      expect(details?.data).not.toHaveProperty("phone");

      const confirmed = await supabase?.rpc("update_customer_appointment", {
        p_action: "confirm",
        p_token: token,
      });
      expect(confirmed?.error).toBeNull();
      expect(confirmed?.data).toMatchObject({ status: "confirmed" });
      const confirmationRetry = await supabase?.rpc(
        "update_customer_appointment",
        { p_action: "confirm", p_token: token },
      );
      expect(confirmationRetry?.error).toBeNull();
      expect(confirmationRetry?.data).toMatchObject({ status: "confirmed" });

      const cancelled = await supabase?.rpc("update_customer_appointment", {
        p_action: "cancel",
        p_token: token,
      });
      expect(cancelled?.error).toBeNull();
      expect(cancelled?.data).toMatchObject({
        status: "cancelled_by_customer",
      });
      const cancellationRetry = await supabase?.rpc(
        "update_customer_appointment",
        { p_action: "cancel", p_token: token },
      );
      expect(cancellationRetry?.error).toBeNull();
      expect(cancellationRetry?.data).toMatchObject({
        status: "cancelled_by_customer",
      });

      const revokedDetails = await supabase?.rpc("get_customer_appointment", {
        p_token: token,
      });
      expect(revokedDetails?.data).toBeNull();

      const rescheduledAppointment = await admin
        .from("appointments")
        .insert({
          currency_snapshot: "CZK",
          customer_id: customerId,
          duration_minutes_snapshot: 60,
          ends_at: "2030-03-02T11:00:00.000Z",
          occupied_range: "[2030-03-02T10:00:00.000Z,2030-03-02T11:00:00.000Z)",
          price_amount_snapshot: 700,
          service_name_snapshot: "Rescheduled Service",
          source: "master_created",
          starts_at: "2030-03-02T10:00:00.000Z",
          status: "confirmed",
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      const rescheduledId = rescheduledAppointment.data?.id;
      expect(rescheduledAppointment.error).toBeNull();
      if (!rescheduledId) {
        throw new Error("Rescheduled appointment fixture was not created");
      }
      const rescheduleLink = await owner.client.rpc(
        "create_customer_appointment_link",
        { p_appointment_id: rescheduledId, p_customer_consent_confirmed: true },
      );
      const rescheduleToken = (rescheduleLink.data as { token?: string } | null)
        ?.token;
      expect(rescheduleLink.error).toBeNull();
      expect(rescheduleToken).toMatch(/^[0-9a-f]{128}$/);
      await admin
        .from("appointments")
        .update({
          ends_at: "2030-03-04T11:00:00.000Z",
          starts_at: "2030-03-04T10:00:00.000Z",
        })
        .eq("id", rescheduledId);
      const staleScheduleDetails = await supabase?.rpc(
        "get_customer_appointment",
        { p_token: rescheduleToken as string },
      );
      expect(staleScheduleDetails?.data).toBeNull();

      const expiringAppointment = await admin
        .from("appointments")
        .insert({
          currency_snapshot: "CZK",
          customer_id: customerId,
          duration_minutes_snapshot: 60,
          ends_at: "2030-03-05T11:00:00.000Z",
          occupied_range: "[2030-03-05T10:00:00.000Z,2030-03-05T11:00:00.000Z)",
          price_amount_snapshot: 700,
          service_name_snapshot: "Expiring Service",
          source: "master_created",
          starts_at: "2030-03-05T10:00:00.000Z",
          status: "confirmed",
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      const expiringId = expiringAppointment.data?.id;
      expect(expiringAppointment.error).toBeNull();
      if (!expiringId)
        throw new Error("Expiring appointment fixture is missing");
      const expiringLink = await owner.client.rpc(
        "create_customer_appointment_link",
        { p_appointment_id: expiringId, p_customer_consent_confirmed: true },
      );
      const expiringToken = (expiringLink.data as { token?: string } | null)
        ?.token;
      expect(expiringLink.error).toBeNull();
      if (!expiringToken)
        throw new Error("Expiring link token was not created");
      const expiringHash = createHash("sha256")
        .update(expiringToken)
        .digest("hex");
      await admin
        .from("appointment_access_tokens")
        .update({ expires_at: new Date(Date.now() - 60_000).toISOString() })
        .eq("token_hash", expiringHash);
      const expiredDetails = await supabase?.rpc("get_customer_appointment", {
        p_token: expiringToken,
      });
      expect(expiredDetails?.data).toBeNull();
      const expiredAction = await supabase?.rpc("update_customer_appointment", {
        p_action: "confirm",
        p_token: expiringToken,
      });
      expect(expiredAction?.error?.message).toContain("invalid or expired");

      await admin
        .from("workspaces")
        .delete()
        .in("id", [workspaceId, otherWorkspaceId]);
      await admin.auth.admin.deleteUser(owner.user.id);
      await admin.auth.admin.deleteUser(otherOwner.user.id);
    },
  );
});

describe("workspace settings RPC", () => {
  rlsIntegrationTest(
    "allows only owners to update workspace settings",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey)
        return;
      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      let ownerId: string | undefined;
      let memberId: string | undefined;
      try {
        const createdWorkspace = await admin.from("workspaces").insert({
          id: workspaceId,
          name: "Before settings",
          slug: `settings-before-${suffix}`,
        });
        expect(createdWorkspace.error).toBeNull();
        const owner = await createAuthenticatedTestUser({
          admin,
          email: `workspace-owner-${suffix}@example.test`,
          password: `Test-${suffix}-Password!`,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        ownerId = owner.user.id;
        const member = await createAuthenticatedTestUser({
          admin,
          email: `workspace-member-${suffix}@example.test`,
          password: `Test-${suffix}-Password!`,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        memberId = member.user.id;
        const memberships = await admin.from("workspace_members").insert([
          { role: "owner", user_id: ownerId, workspace_id: workspaceId },
          { role: "member", user_id: memberId, workspace_id: workspaceId },
        ]);
        expect(memberships.error).toBeNull();
        const bookingLink = await admin.from("booking_links").insert({
          slug: `settings-before-${suffix}`,
          workspace_id: workspaceId,
        });
        expect(bookingLink.error).toBeNull();
        const validFrom = new Date().toISOString().slice(0, 10);
        const initialRules = await admin.from("availability_rules").insert([
          {
            day_of_week: 1,
            end_local_time: "17:00",
            start_local_time: "09:00",
            valid_from: validFrom,
            workspace_id: workspaceId,
          },
        ]);
        expect(initialRules.error).toBeNull();
        const args = {
          p_end_local_time: "18:00",
          p_name: "After settings",
          p_slug: `settings-after-${suffix}`,
          p_start_local_time: "08:00",
          p_working_days: [1, 2, 5],
          p_workspace_id: workspaceId,
        };
        const updated = await owner.client.rpc(
          "update_master_workspace_settings",
          args,
        );
        expect(updated.error).toBeNull();
        const savedWorkspace = await admin
          .from("workspaces")
          .select("name, slug")
          .eq("id", workspaceId)
          .single();
        expect(savedWorkspace.data).toEqual({
          name: "After settings",
          slug: `settings-after-${suffix}`,
        });
        const savedLink = await admin
          .from("booking_links")
          .select("slug")
          .eq("workspace_id", workspaceId)
          .single();
        expect(savedLink.data?.slug).toBe(`settings-after-${suffix}`);
        const activeRules = await admin
          .from("availability_rules")
          .select("day_of_week")
          .eq("workspace_id", workspaceId)
          .eq("is_active", true);
        expect(
          activeRules.data?.map((rule) => rule.day_of_week).sort(),
        ).toEqual([1, 2, 5]);
        const denied = await member.client.rpc(
          "update_master_workspace_settings",
          {
            ...args,
            p_name: "Unauthorized change",
            p_slug: `unauthorized-${suffix}`,
          },
        );
        expect(denied.error?.message).toContain("Workspace access denied");
        const unchanged = await admin
          .from("workspaces")
          .select("name, slug")
          .eq("id", workspaceId)
          .single();
        expect(unchanged.data).toEqual(savedWorkspace.data);
      } finally {
        await admin.from("workspaces").delete().eq("id", workspaceId);
        if (ownerId) await admin.auth.admin.deleteUser(ownerId);
        if (memberId) await admin.auth.admin.deleteUser(memberId);
      }
    },
  );
});

describe("master waiting list RPC", () => {
  rlsIntegrationTest(
    "scopes entries and only suggests an exact service, duration, date, and time match",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey)
        return;
      const admin = createSupabaseAdminTestClient({
        serviceRoleKey: supabaseServiceRoleKey,
        url: supabaseUrl,
      });
      const suffix = Date.now();
      const workspaceId = randomUUID();
      const otherWorkspaceId = randomUUID();
      const serviceId = randomUUID();
      const longerServiceId = randomUUID();
      const archivedServiceId = randomUUID();
      const customerId = randomUUID();
      const appointmentId = randomUUID();
      const bookedAppointmentId = randomUUID();
      let userId: string | undefined;
      try {
        expect(
          (
            await admin.from("workspaces").insert([
              {
                id: workspaceId,
                name: "Waiting List",
                slug: `waiting-list-${suffix}`,
              },
              {
                id: otherWorkspaceId,
                name: "Other Waiting List",
                slug: `other-waiting-list-${suffix}`,
              },
            ])
          ).error,
        ).toBeNull();

        const user = await createAuthenticatedTestUser({
          admin,
          email: `waiting-list-${suffix}@example.test`,
          password: `Test-${suffix}-Password!`,
          publishableKey: supabasePublishableKey,
          url: supabaseUrl,
        });
        userId = user.user.id;
        expect(
          (
            await admin.from("workspace_members").insert({
              role: "owner",
              user_id: user.user.id,
              workspace_id: workspaceId,
            })
          ).error,
        ).toBeNull();

        expect(
          (
            await admin.from("services").insert([
              {
                id: serviceId,
                workspace_id: workspaceId,
                name: "Manicure",
                duration_minutes: 60,
                price_amount: 1000,
              },
              {
                id: longerServiceId,
                workspace_id: workspaceId,
                name: "Long manicure",
                duration_minutes: 120,
                price_amount: 1500,
              },
              {
                id: archivedServiceId,
                workspace_id: workspaceId,
                name: "Archived manicure",
                duration_minutes: 60,
                price_amount: 1000,
              },
            ])
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("customers").insert({
              id: customerId,
              workspace_id: workspaceId,
              name: "Waiting Anna",
              email: "anna@example.test",
            })
          ).error,
        ).toBeNull();

        const entry = await user.client.rpc(
          "create_master_waiting_list_entry",
          {
            p_customer_id: customerId,
            p_customer_name: "Waiting Anna",
            p_desired_date: "2030-01-03",
            p_desired_time_from: "09:00",
            p_desired_time_to: "10:00",
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(entry.error).toBeNull();
        const wrongDuration = await user.client.rpc(
          "create_master_waiting_list_entry",
          {
            p_customer_name: "Long Service Anna",
            p_customer_email: "long-service@example.test",
            p_desired_date: "2030-01-03",
            p_service_id: longerServiceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(wrongDuration.error).toBeNull();
        const archivedServiceEntry = await user.client.rpc(
          "create_master_waiting_list_entry",
          {
            p_customer_name: "Archived Service Anna",
            p_customer_email: "archived@example.test",
            p_desired_date: "2030-01-03",
            p_service_id: archivedServiceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(archivedServiceEntry.error).toBeNull();
        const newCustomerEntry = await user.client.rpc(
          "create_master_waiting_list_customer",
          {
            p_customer_email: `new-waiting-${suffix}@example.test`,
            p_customer_name: "New waiting customer",
            p_customer_phone: "+420 777 123 456",
            p_desired_date: "2030-01-05",
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(newCustomerEntry.error).toBeNull();
        const createdCustomerEntry = await admin
          .from("waiting_list_entries")
          .select("customer_id, customer_name")
          .eq("id", newCustomerEntry.data as string)
          .single();
        expect(createdCustomerEntry.error).toBeNull();
        expect(createdCustomerEntry.data?.customer_id).toBeTruthy();
        const createdCustomer = await admin
          .from("customers")
          .select("email, normalized_email, normalized_phone")
          .eq("id", createdCustomerEntry.data?.customer_id ?? "")
          .single();
        expect(createdCustomer.data).toEqual({
          email: `new-waiting-${suffix}@example.test`,
          normalized_email: `new-waiting-${suffix}@example.test`,
          normalized_phone: "420777123456",
        });
        const duplicateCustomer = await user.client.rpc(
          "create_master_waiting_list_customer",
          {
            p_customer_email: `NEW-WAITING-${suffix}@example.test`,
            p_customer_name: "Duplicate waiting customer",
            p_customer_phone: "",
            p_desired_date: "2030-01-06",
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(duplicateCustomer.error?.message).toContain(
          "Customer contact already exists",
        );
        const existingContact = await user.client.rpc(
          "create_master_waiting_list_customer",
          {
            p_customer_email: "anna@example.test",
            p_customer_name: "Legacy duplicate",
            p_customer_phone: "",
            p_desired_date: "2030-01-07",
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(existingContact.error?.message).toContain(
          "Customer contact already exists",
        );
        expect(
          (
            await admin
              .from("services")
              .update({
                archived_at: new Date().toISOString(),
                is_active: false,
              })
              .eq("id", archivedServiceId)
              .eq("workspace_id", workspaceId)
          ).error,
        ).toBeNull();
        const missingContact = await user.client.rpc(
          "create_master_waiting_list_entry",
          {
            p_customer_name: "No Contact",
            p_desired_date: "2030-01-03",
            p_service_id: serviceId,
            p_workspace_id: workspaceId,
          },
        );
        expect(missingContact.error?.message).toContain("Email or phone");
        expect(
          (
            await admin.from("appointments").insert({
              id: appointmentId,
              workspace_id: workspaceId,
              customer_id: customerId,
              service_id: serviceId,
              service_name_snapshot: "Manicure",
              duration_minutes_snapshot: 60,
              price_amount_snapshot: 1000,
              currency_snapshot: "CZK",
              starts_at: "2030-01-03T08:00:00.000Z",
              ends_at: "2030-01-03T09:00:00.000Z",
              occupied_range:
                "[2030-01-03T08:00:00.000Z,2030-01-03T09:00:00.000Z)",
              status: "cancelled_by_master",
              source: "master_created",
            })
          ).error,
        ).toBeNull();

        expect(
          (
            await admin.from("appointments").insert({
              id: bookedAppointmentId,
              workspace_id: workspaceId,
              customer_id: customerId,
              service_id: serviceId,
              service_name_snapshot: "Manicure",
              duration_minutes_snapshot: 60,
              price_amount_snapshot: 1000,
              currency_snapshot: "CZK",
              starts_at: "2030-01-03T08:00:00.000Z",
              ends_at: "2030-01-03T09:00:00.000Z",
              occupied_range:
                "[2030-01-03T08:00:00.000Z,2030-01-03T09:00:00.000Z)",
              status: "confirmed",
              source: "master_created",
            })
          ).error,
        ).toBeNull();

        const matches = await user.client.rpc(
          "list_master_waiting_list_matches",
          {
            p_cancelled_appointment_id: appointmentId,
            p_workspace_id: workspaceId,
          },
        );
        expect(matches.error).toBeNull();
        expect(matches.data?.map(({ id }) => id)).toEqual([entry.data]);
        const booked = await user.client.rpc(
          "set_master_waiting_list_entry_status",
          {
            p_appointment_id: bookedAppointmentId,
            p_entry_id: entry.data as string,
            p_status: "booked",
            p_workspace_id: workspaceId,
          },
        );
        expect(booked.error).toBeNull();
        const history = await admin
          .from("waiting_list_entry_events")
          .select("from_status, to_status, appointment_id")
          .eq("entry_id", entry.data as string)
          .order("created_at");
        expect(history.error).toBeNull();
        expect(history.data).toEqual(
          expect.arrayContaining([
            { from_status: null, to_status: "active", appointment_id: null },
            {
              from_status: "active",
              to_status: "booked",
              appointment_id: bookedAppointmentId,
            },
          ]),
        );
        const list = await user.client.rpc("list_master_waiting_list", {
          p_workspace_id: workspaceId,
        });
        expect(list.error).toBeNull();
        expect(list.data).toHaveLength(4);
        expect(list.data?.find(({ id }) => id === entry.data)?.status).toBe(
          "booked",
        );
        const denied = await user.client.rpc("list_master_waiting_list", {
          p_workspace_id: otherWorkspaceId,
        });
        expect(denied.error?.code).toBe("42501");

        const requestId = randomUUID();
        expect(
          (
            await admin.from("appointments").insert({
              id: requestId,
              workspace_id: workspaceId,
              customer_id: customerId,
              service_id: serviceId,
              service_name_snapshot: "Manicure",
              duration_minutes_snapshot: 60,
              price_amount_snapshot: 1000,
              currency_snapshot: "CZK",
              starts_at: "2030-01-04T08:00:00.000Z",
              ends_at: "2030-01-04T09:00:00.000Z",
              occupied_range:
                "[2030-01-04T08:00:00.000Z,2030-01-04T09:00:00.000Z)",
              status: "pending",
              source: "public_booking",
            })
          ).error,
        ).toBeNull();
        const movedEntry = await user.client.rpc(
          "move_booking_request_to_waiting_list",
          { p_appointment_id: requestId, p_workspace_id: workspaceId },
        );
        expect(movedEntry.error).toBeNull();
        const deniedMove = await user.client.rpc(
          "move_booking_request_to_waiting_list",
          { p_appointment_id: requestId, p_workspace_id: otherWorkspaceId },
        );
        expect(deniedMove.error?.code).toBe("42501");
        const movedAgain = await user.client.rpc(
          "move_booking_request_to_waiting_list",
          { p_appointment_id: requestId, p_workspace_id: workspaceId },
        );
        expect(movedAgain.data).toBe(movedEntry.data);
        const movedRequest = await admin
          .from("appointments")
          .select("status")
          .eq("id", requestId)
          .single();
        expect(movedRequest.data?.status).toBe("cancelled_by_master");
        const notification = await admin
          .from("booking_decision_email_outbox")
          .select("decision, recipient")
          .eq("appointment_id", requestId)
          .single();
        expect(notification.data).toEqual({
          decision: "declined",
          recipient: "anna@example.test",
        });

        const removedCount = await user.client.rpc(
          "remove_all_master_waiting_list_entries",
          { p_workspace_id: workspaceId },
        );
        expect(removedCount.data).toBe(4);
        const deniedBulkRemove = await user.client.rpc(
          "remove_all_master_waiting_list_entries",
          { p_workspace_id: otherWorkspaceId },
        );
        expect(deniedBulkRemove.error?.code).toBe("42501");
        const remainingEntries = await admin
          .from("waiting_list_entries")
          .select("status")
          .eq("workspace_id", workspaceId);
        expect(
          remainingEntries.data?.filter(({ status }) => status === "active"),
        ).toHaveLength(0);
      } finally {
        await admin
          .from("workspaces")
          .delete()
          .in("id", [workspaceId, otherWorkspaceId]);
        if (userId) await admin.auth.admin.deleteUser(userId);
      }
    },
  );
});

describe("email retention", () => {
  rlsIntegrationTest(
    "preserves all processing claims while removing expired finished and queued jobs",
    async () => {
      if (!supabaseUrl || !supabasePublishableKey || !supabaseServiceRoleKey)
        throw new Error("Integration configuration required");
      const admin = createSupabaseAdminTestClient({
        url: supabaseUrl,
        serviceRoleKey: supabaseServiceRoleKey,
      });
      const owner = await createAuthenticatedTestUser({
        admin,
        url: supabaseUrl,
        publishableKey: supabasePublishableKey,
        email: `retention-${randomUUID()}@example.test`,
        password: `Test-${randomUUID()}!`,
      });
      const workspaceId = randomUUID(),
        customerId = randomUUID(),
        appointmentId = randomUUID();
      const old = new Date(Date.now() - 91 * 86400_000).toISOString();
      const recent = new Date().toISOString();
      const stale = new Date(Date.now() - 11 * 60_000).toISOString();
      try {
        expect(
          (
            await admin.from("workspaces").insert({
              id: workspaceId,
              name: "Retention fixture",
              slug: `retention-${randomUUID()}`,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("workspace_members").insert({
              workspace_id: workspaceId,
              user_id: owner.user.id,
              role: "owner",
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("customers").insert({
              id: customerId,
              workspace_id: workspaceId,
              name: "Fixture",
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from("appointments").insert({
              id: appointmentId,
              workspace_id: workspaceId,
              customer_id: customerId,
              service_name_snapshot: "Fixture",
              duration_minutes_snapshot: 60,
              price_amount_snapshot: 100,
              paid_amount: 50,
              currency_snapshot: "CZK",
              starts_at: "2030-01-07T09:00:00Z",
              ends_at: "2030-01-07T10:00:00Z",
              occupied_range: "empty",
              status: "completed",
              source: "master_created",
            })
          ).error,
        ).toBeNull();
        const base = {
          workspace_id: workspaceId,
          appointment_id: appointmentId,
          recipient: "fixture@example.test",
          locale: "en",
          workspace_name: "Fixture",
          service_name: "Fixture",
          starts_at: "2030-01-07T09:00:00Z",
          timezone: "UTC",
          created_at: old,
          next_attempt_at: old,
          processing_at: null,
          finalized_at: null,
        };
        expect(
          (
            await admin.from("booking_decision_email_outbox").insert([
              {
                ...base,
                decision: "accepted",
                status: "processing",
                processing_at: recent,
              },
              {
                ...base,
                decision: "declined",
                status: "processing",
                processing_at: stale,
              },
              { ...base, decision: "request_received", status: "pending" },
              {
                ...base,
                decision: "master_request_received",
                status: "accepted_by_provider",
                finalized_at: old,
              },
              {
                ...base,
                decision: "customer_confirmed",
                status: "pending",
                created_at: recent,
              },
            ])
          ).error,
        ).toBeNull();
        expect(
          (await owner.client.rpc("purge_expired_booking_decision_emails"))
            .error,
        ).not.toBeNull();
        const result = await admin.rpc("purge_expired_booking_decision_emails");
        expect(result.error).toBeNull();
        const rows = await admin
          .from("booking_decision_email_outbox")
          .select("decision,status")
          .eq("workspace_id", workspaceId);
        expect(rows.error).toBeNull();
        expect(rows.data).toEqual(
          expect.arrayContaining([
            { decision: "accepted", status: "processing" },
            { decision: "declined", status: "processing" },
            { decision: "customer_confirmed", status: "pending" },
          ]),
        );
        expect(rows.data).toHaveLength(3);
        const appointment = await admin
          .from("appointments")
          .select("status,paid_amount")
          .eq("id", appointmentId)
          .single();
        expect(appointment.data).toMatchObject({
          status: "completed",
          paid_amount: 50,
        });
      } finally {
        await admin.from("workspaces").delete().eq("id", workspaceId);
        await admin.auth.admin.deleteUser(owner.user.id);
      }
    },
    30000,
  );
});
