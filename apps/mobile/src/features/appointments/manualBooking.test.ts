import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import {
  createIdempotencyKey,
  createMasterBooking,
  deduplicateManualBookingCustomers,
  getPopularManualBookingCustomers,
  listMasterAvailableSlots,
  listMasterCustomers,
  listMasterFutureSeriesAppointments,
  listMasterMonthAvailableSlots,
  type ManualBookingDraft,
  shouldSearchManualBookingCustomers,
  validateManualBookingDraft,
} from "./manualBooking";
import {
  countManualBookingService,
  moveManualBookingService,
  removeManualBookingServiceAt,
  removeOneManualBookingService,
} from "./manualBookingServices";

const validDraft: ManualBookingDraft = {
  customerId: null,
  date: "2030-01-03",
  discountPercent: "",
  email: "",
  masterNote: "",
  name: "Anna",
  phone: "",
  listPrices: {},
  priceOverrides: {},
  serviceIds: ["service-id"],
  startsAt: "2030-01-03T08:30:00.000Z",
};

const catalog = [
  { id: "service-id", price_amount: 1000 },
  { id: "pedicure-id", price_amount: 900 },
  { id: "manicure-id", price_amount: 1200 },
];

describe("manual booking validation", () => {
  it("loads matching customers past the first page for booking", async () => {
    const customers = Array.from({ length: 105 }, (_, index) => ({
      id: `customer-${index}`,
      name: `Anna ${index}`,
      email: null,
      phone: null,
    }));
    const range = vi.fn(async (from: number, to: number) => ({
      data: customers.slice(from, to + 1),
      error: null,
    }));
    const rpc = vi.fn().mockReturnValue({ range });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    expect(await listMasterCustomers(client, "workspace-a", " Anna ")).toEqual(
      customers,
    );
    expect(rpc).toHaveBeenCalledWith("list_master_customers", {
      p_search: "Anna",
      p_workspace_id: "workspace-a",
    });
    expect(range).toHaveBeenNthCalledWith(1, 0, 99);
    expect(range).toHaveBeenNthCalledWith(2, 100, 199);
  });

  it("accepts a new customer without email or phone", () => {
    expect(validateManualBookingDraft(validDraft)).toBeNull();
  });

  it("accepts an existing customer without a repeated name", () => {
    expect(
      validateManualBookingDraft({
        ...validDraft,
        customerId: "customer-id",
        name: "",
      }),
    ).toBeNull();
  });

  it("requires a customer name for a new customer", () => {
    expect(validateManualBookingDraft({ ...validDraft, name: "" })).toBe(
      "name",
    );
  });

  it("validates optional email only when it is provided", () => {
    expect(
      validateManualBookingDraft({ ...validDraft, email: "invalid-email" }),
    ).toBe("email");
  });

  it("requires a selected available slot", () => {
    expect(validateManualBookingDraft({ ...validDraft, startsAt: "" })).toBe(
      "slot",
    );
  });

  it("requires at least one selected service", () => {
    expect(validateManualBookingDraft({ ...validDraft, serviceIds: [] })).toBe(
      "services",
    );
  });

  it("keeps the service selection within the booking API limit", () => {
    expect(
      validateManualBookingDraft({
        ...validDraft,
        serviceIds: Array.from(
          { length: 21 },
          (_, index) => `service-${index}`,
        ),
      }),
    ).toBe("serviceLimit");
  });

  it("generates a non-empty idempotency key", () => {
    expect(createIdempotencyKey()).toEqual(expect.any(String));
  });

  it("removes duplicate customers by id while preserving order", () => {
    const customer = {
      id: "customer-id",
      name: "Anna",
      email: "",
      phone: "",
      regular_discount_percent: null,
    };

    expect(
      deduplicateManualBookingCustomers([
        customer,
        customer,
        { ...customer, id: "second-customer-id", name: "Marta" },
      ]),
    ).toEqual([
      customer,
      { ...customer, id: "second-customer-id", name: "Marta" },
    ]);
  });

  it("keeps separate profiles even when contact details match", () => {
    const customer = {
      id: "customer-id",
      name: "Yahor Dunayeu",
      email: "",
      phone: "+420 123 456 789",
      regular_discount_percent: null,
    };

    expect(
      deduplicateManualBookingCustomers([
        customer,
        {
          ...customer,
          id: "duplicate-customer-id",
          phone: "420123456789",
        },
        {
          ...customer,
          id: "second-customer-id",
          name: "Marta",
          phone: "420987654321",
        },
      ]),
    ).toEqual([
      customer,
      { ...customer, id: "duplicate-customer-id", phone: "420123456789" },
      {
        ...customer,
        id: "second-customer-id",
        name: "Marta",
        phone: "420987654321",
      },
    ]);
  });
});

describe("manual booking customer search", () => {
  it("waits for a useful query instead of loading every customer", () => {
    expect(shouldSearchManualBookingCustomers("")).toBe(false);
    expect(shouldSearchManualBookingCustomers("a")).toBe(false);
    expect(shouldSearchManualBookingCustomers("  ")).toBe(false);
    expect(shouldSearchManualBookingCustomers("an")).toBe(true);
  });
});

describe("manual booking service order", () => {
  it("moves a selected line without losing the remaining order", () => {
    expect(moveManualBookingService(["a", "b", "c"], 2, -1)).toEqual([
      "a",
      "c",
      "b",
    ]);
  });

  it("moves one copy of a repeated service by its position", () => {
    expect(moveManualBookingService(["a", "b", "a"], 2, -1)).toEqual([
      "a",
      "a",
      "b",
    ]);
  });

  it("keeps the order unchanged at its boundary or for an unknown line", () => {
    expect(moveManualBookingService(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveManualBookingService(["a", "b"], 5, 1)).toEqual(["a", "b"]);
  });
});

describe("repeated services", () => {
  it("removes only the line at the given position", () => {
    expect(removeManualBookingServiceAt(["a", "b", "a"], 0)).toEqual([
      "b",
      "a",
    ]);
  });

  it("removes the last copy of a service from the picker", () => {
    expect(removeOneManualBookingService(["a", "b", "a"], "a")).toEqual([
      "a",
      "b",
    ]);
    expect(removeOneManualBookingService(["a"], "x")).toEqual(["a"]);
  });

  it("counts how many times a service is selected", () => {
    expect(countManualBookingService(["a", "b", "a"], "a")).toBe(2);
    expect(countManualBookingService(["a"], "b")).toBe(0);
  });
});

describe("monthly manual booking availability", () => {
  it("loads all month slots through the shared master availability RPC", async () => {
    const rows = [
      {
        available_date: "2030-01-03",
        ends_at: "2030-01-03T10:00:00.000Z",
        starts_at: "2030-01-03T09:00:00.000Z",
      },
    ];
    const rpc = vi.fn().mockResolvedValue({ data: rows, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(
      listMasterMonthAvailableSlots(
        client,
        "workspace-id",
        "service-id",
        "2030-01-18",
      ),
    ).resolves.toEqual(rows);
    expect(rpc).toHaveBeenCalledWith("get_master_month_available_slots", {
      p_month_start: "2030-01-01",
      p_service_id: "service-id",
      p_workspace_id: "workspace-id",
    });
  });
});

describe("multi-service manual booking API", () => {
  it("loads availability for the ordered service selection", async () => {
    const rows = [
      {
        ends_at: "2030-01-03T11:00:00.000Z",
        on_booking_grid: true,
        starts_at: "2030-01-03T09:00:00.000Z",
      },
    ];
    const rpc = vi.fn().mockResolvedValue({ data: rows, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(
      listMasterAvailableSlots(
        client,
        "workspace-id",
        ["service-a", "service-b"],
        "2030-01-03",
      ),
    ).resolves.toEqual(rows);
    expect(rpc).toHaveBeenCalledWith("get_master_slot_options_for_services", {
      p_date: "2030-01-03",
      p_service_ids: ["service-a", "service-b"],
      p_workspace_id: "workspace-id",
    });
  });

  it("loads only the future appointments affected by series cancellation", async () => {
    const rows = [
      {
        ends_at: "2030-01-10T10:00:00.000Z",
        id: "appointment-id",
        service_name: "Manicure",
        starts_at: "2030-01-10T09:00:00.000Z",
        status: "confirmed",
      },
    ];
    const rpc = vi.fn().mockResolvedValue({ data: rows, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(
      listMasterFutureSeriesAppointments(
        client,
        "workspace-id",
        "appointment-id",
      ),
    ).resolves.toEqual(rows);
    expect(rpc).toHaveBeenCalledWith("list_master_appointment_series_future", {
      p_appointment_id: "appointment-id",
      p_workspace_id: "workspace-id",
    });
  });

  it("creates one appointment with the ordered service selection", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: { id: "appointment-id" }, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(
      createMasterBooking(
        client,
        "workspace-id",
        validDraft,
        catalog,
        "idempotency-key",
      ),
    ).resolves.toEqual({ id: "appointment-id" });
    expect(rpc).toHaveBeenCalledWith("create_master_booking_with_services", {
      p_customer_id: undefined,
      p_email: undefined,
      p_idempotency_key: "idempotency-key",
      p_master_note: undefined,
      p_name: "Anna",
      p_phone: undefined,
      p_service_ids: ["service-id"],
      p_starts_at: validDraft.startsAt,
      p_workspace_id: "workspace-id",
    });
  });

  it("keeps the selected service order when creating a combined appointment", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: { id: "appointment-id" }, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;
    const draft = { ...validDraft, serviceIds: ["pedicure-id", "manicure-id"] };

    await createMasterBooking(
      client,
      "workspace-id",
      draft,
      catalog,
      "idempotency-key",
    );

    expect(rpc).toHaveBeenCalledWith(
      "create_master_booking_with_services",
      expect.objectContaining({
        p_service_ids: ["pedicure-id", "manicure-id"],
      }),
    );
  });

  it("sends price overrides and the discount only when they differ", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: { id: "appointment-id" }, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;
    const draft = {
      ...validDraft,
      discountPercent: "10",
      priceOverrides: { "manicure-id": 1000, "gone-id": 5 },
      serviceIds: ["pedicure-id", "manicure-id"],
    };

    await createMasterBooking(client, "workspace-id", draft, catalog, "key");

    expect(rpc).toHaveBeenCalledWith(
      "create_master_booking_with_services",
      expect.objectContaining({
        p_discount_percent: 10,
        p_price_amounts: [900, 1000],
      }),
    );
    const plain = rpc.mock.calls[0][1];
    rpc.mockClear();
    await createMasterBooking(client, "workspace-id", validDraft, catalog, "k");
    expect(rpc.mock.calls[0][1]).not.toHaveProperty("p_price_amounts", [1000]);
    expect(rpc.mock.calls[0][1].p_discount_percent).toBeUndefined();
    expect(plain.p_price_amounts).toEqual([900, 1000]);
  });

  it("rejects an invalid discount", () => {
    for (const discountPercent of ["101", "-1", "1.5", "x"]) {
      expect(
        validateManualBookingDraft({ ...validDraft, discountPercent }),
      ).toBe("discount");
    }
    expect(
      validateManualBookingDraft({ ...validDraft, discountPercent: "100" }),
    ).toBeNull();
  });
});

describe("getPopularManualBookingCustomers", () => {
  const row = (
    id: string,
    completed_visits: number,
    last_completed_visit_at: string | null,
  ) => ({
    completed_visits,
    email: null,
    id,
    last_completed_visit_at,
    name: `Client ${id}`,
    phone: null,
    regular_discount_percent: null,
  });

  it("orders by completed visits, then latest visit, and drops new clients", () => {
    const result = getPopularManualBookingCustomers([
      row("a", 2, "2026-12-01T10:00:00Z"),
      row("b", 5, "2026-11-01T10:00:00Z"),
      row("c", 2, "2026-12-10T10:00:00Z"),
      row("d", 0, null),
    ]);
    expect(result.map((customer) => customer.id)).toEqual(["b", "c", "a"]);
    expect(result[0]).toMatchObject({ email: "", phone: "" });
  });

  it("keeps at most five", () => {
    const rows = Array.from({ length: 8 }, (_, index) =>
      row(String(index), index + 1, null),
    );
    expect(getPopularManualBookingCustomers(rows)).toHaveLength(5);
  });
});
