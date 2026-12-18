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
  "stores per-line price overrides and a server-computed discount",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const suffix = randomUUID();
    const workspaceId = randomUUID();
    const serviceIds = [randomUUID(), randomUUID()];
    const userIds: string[] = [];

    try {
      expect(
        (
          await admin.from("workspaces").insert({
            id: workspaceId,
            name: "Price test",
            slug: `price-${suffix}`,
            timezone: "Europe/Prague",
          })
        ).error,
      ).toBeNull();
      const owner = await createAuthenticatedTestUser({
        admin,
        email: `price-owner-${suffix}@example.test`,
        password: `Test-${randomUUID()}-Aa1!`,
        publishableKey,
        url,
      });
      userIds.push(owner.user.id);
      await admin.from("workspace_members").insert({
        role: "owner",
        user_id: owner.user.id,
        workspace_id: workspaceId,
      });
      await admin.from("services").insert([
        {
          duration_minutes: 30,
          id: serviceIds[0],
          name: "Manicure",
          price_amount: 1000,
          workspace_id: workspaceId,
        },
        {
          duration_minutes: 30,
          id: serviceIds[1],
          name: "Design",
          price_amount: 333.33,
          workspace_id: workspaceId,
        },
      ]);
      // Mondays, every week from 2030-01-07 onward.
      await admin.from("availability_rules").insert({
        day_of_week: 1,
        end_local_time: "18:00",
        start_local_time: "09:00",
        valid_from: "2030-01-07",
        workspace_id: workspaceId,
      });

      const book = (
        key: string,
        startsAt: string,
        extra: {
          p_discount_percent?: number;
          p_price_amounts?: number[];
          p_service_ids?: string[];
        } = {},
      ) =>
        owner.client.rpc("create_master_booking_with_services", {
          p_idempotency_key: `${key}-${suffix}`,
          p_name: "Regular Customer",
          p_service_ids: extra.p_service_ids ?? serviceIds,
          p_starts_at: startsAt,
          p_workspace_id: workspaceId,
          ...extra,
        });

      // Catalog price stays the default (no overrides, no discount).
      const plain = await book("plain", "2030-01-07T08:00:00.000Z");
      expect(plain.error).toBeNull();
      expect(plain.data).toMatchObject({
        discountPercent: null,
        listPriceAmount: 1333.33,
        priceAmount: 1333.33,
      });

      // Override + discount: final recomputed server-side from line prices.
      const discounted = await book("disc", "2030-01-07T09:00:00.000Z", {
        p_discount_percent: 10,
        p_price_amounts: [800, 333.33],
      });
      expect(discounted.error).toBeNull();
      expect(discounted.data).toMatchObject({
        discountPercent: 10,
        listPriceAmount: 1133.33,
        priceAmount: 1020,
      });
      const discountedId = (discounted.data as { id: string }).id;
      const stored = await admin
        .from("appointments")
        .select(
          "price_amount_snapshot, list_price_amount_snapshot, discount_percent",
        )
        .eq("id", discountedId)
        .single();
      expect(Number(stored.data?.price_amount_snapshot)).toBe(1020);
      expect(Number(stored.data?.list_price_amount_snapshot)).toBe(1133.33);
      expect(stored.data?.discount_percent).toBe(10);
      const lines = await admin
        .from("appointment_services")
        .select("position, price_amount_snapshot")
        .eq("appointment_id", discountedId)
        .order("position");
      expect(lines.data?.map((l) => Number(l.price_amount_snapshot))).toEqual([
        800, 333.33,
      ]);

      // Free (0) and 100% discount are valid.
      const free = await book("free", "2030-01-07T10:00:00.000Z", {
        p_discount_percent: 100,
        p_service_ids: [serviceIds[0]],
      });
      expect(free.error).toBeNull();
      expect(free.data).toMatchObject({ discountPercent: 100, priceAmount: 0 });

      // The same service can be booked twice: two lines, summed duration
      // (a week later, outside the finance report below).
      const repeated = await book("twice", "2030-01-14T12:00:00.000Z", {
        p_service_ids: [serviceIds[0], serviceIds[0]],
      });
      expect(repeated.error).toBeNull();
      expect(repeated.data).toMatchObject({
        durationMinutes: 60,
        endsAt: "2030-01-14T13:00:00+00:00",
        priceAmount: 2000,
      });
      const repeatedLines = await admin
        .from("appointment_services")
        .select("position, service_id")
        .eq("appointment_id", (repeated.data as { id: string }).id)
        .order("position");
      expect(repeatedLines.data?.map((line) => line.service_id)).toEqual([
        serviceIds[0],
        serviceIds[0],
      ]);

      // Invalid inputs are rejected.
      const invalidCases: [string, Parameters<typeof book>[2]][] = [
        ["neg", { p_price_amounts: [-1, 10] }],
        ["huge", { p_price_amounts: [1000001, 10] }],
        ["dec", { p_price_amounts: [10.005, 10] }],
        ["len", { p_price_amounts: [10] }],
        ["d101", { p_discount_percent: 101 }],
        ["dneg", { p_discount_percent: -5 }],
      ];
      for (const [key, extra] of invalidCases) {
        const rejected = await book(key, "2030-01-07T11:00:00.000Z", extra);
        expect(rejected.error, key).not.toBeNull();
      }

      // Idempotent replay returns the stored amounts.
      const replay = await book("disc", "2030-01-07T09:00:00.000Z", {
        p_discount_percent: 10,
        p_price_amounts: [800, 333.33],
      });
      expect(replay.data).toMatchObject({
        id: discountedId,
        priceAmount: 1020,
      });

      // Listing and history expose the original price and the discount.
      const listed = await owner.client.rpc("list_master_appointments", {
        p_from_date: "2030-01-07",
        p_to_date: "2030-01-07",
        p_workspace_id: workspaceId,
      });
      const row = listed.data?.find((a) => a.id === discountedId);
      expect(Number(row?.price_amount)).toBe(1020);
      expect(Number(row?.list_price_amount)).toBe(1133.33);
      expect(row?.discount_percent).toBe(10);

      // Finance expected totals use the final price.
      const report = await owner.client.rpc("get_master_finance_report", {
        p_as_of: "2030-01-01T00:00:00Z",
        p_from_date: "2030-01-07",
        p_to_date: "2030-01-07",
        p_workspace_id: workspaceId,
      });
      expect(report.error).toBeNull();
      expect(
        (report.data as { expectedByCurrency: Record<string, number> })
          .expectedByCurrency.CZK,
      ).toBeCloseTo(1333.33 + 1020 + 0, 2);

      // Recurring series apply the same prices and discount to each visit.
      const series = await owner.client.rpc(
        "create_master_recurring_bookings",
        {
          p_discount_percent: 20,
          p_idempotency_key: `series-${suffix}`,
          p_interval_weeks: 1,
          p_name: "Series Customer",
          p_occurrence_count: 2,
          p_price_amounts: [500, 100],
          p_service_ids: serviceIds,
          p_starts_at: "2030-01-14T08:00:00.000Z",
          p_workspace_id: workspaceId,
        },
      );
      expect(series.error).toBeNull();
      const occurrences = (
        series.data as { appointments: { priceAmount: number }[] }
      ).appointments;
      expect(occurrences.map((o) => o.priceAmount)).toEqual([480, 480]);

      // Regular-client discount is persisted per customer and validated.
      const customerId = (
        await admin
          .from("appointments")
          .select("customer_id")
          .eq("id", discountedId)
          .single()
      ).data?.customer_id as string;
      const set = await owner.client.rpc(
        "set_master_customer_regular_discount",
        {
          p_customer_id: customerId,
          p_percent: 15,
          p_workspace_id: workspaceId,
        },
      );
      expect(set.error).toBeNull();
      expect(set.data).toBe(15);
      const customers = await owner.client.rpc("list_master_customers", {
        p_workspace_id: workspaceId,
      });
      expect(
        customers.data?.find((c) => c.id === customerId)
          ?.regular_discount_percent,
      ).toBe(15);
      expect(
        (
          await owner.client.rpc("set_master_customer_regular_discount", {
            p_customer_id: customerId,
            p_percent: 101,
            p_workspace_id: workspaceId,
          })
        ).error,
      ).not.toBeNull();
      const cleared = await owner.client.rpc(
        "set_master_customer_regular_discount",
        {
          p_customer_id: customerId,
          p_percent: 0,
          p_workspace_id: workspaceId,
        },
      );
      expect(cleared.data).toBeNull();
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
    }
  },
);
