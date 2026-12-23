import { describe, expect, it, vi } from "vitest";

import type { Service } from "../../types";
import {
  toAppointmentServicesDraft,
  updateAppointmentServices,
} from "./editAppointmentServices";
import { RescheduleConflictError } from "./rescheduleAppointment";

const service = (id: string, price: number): Service => ({
  archived_at: null,
  buffer_after_minutes: 0,
  buffer_before_minutes: 0,
  currency: "CZK",
  description: null,
  duration_minutes: 60,
  id,
  is_active: true,
  name: id,
  price_amount: price,
  sort_order: 0,
});

describe("toAppointmentServicesDraft", () => {
  const services = [service("manicure", 1000), service("design", 300)];

  it("keeps the visit order, repeats and custom line prices", () => {
    expect(
      toAppointmentServicesDraft(
        [
          { listPriceAmount: null, priceAmount: 1000, serviceId: "manicure" },
          { listPriceAmount: null, priceAmount: 250, serviceId: "design" },
          { listPriceAmount: null, priceAmount: 1000, serviceId: "manicure" },
        ],
        services,
      ),
    ).toEqual({
      listPrices: {},
      priceOverrides: { design: 250 },
      serviceIds: ["manicure", "design", "manicure"],
    });
  });

  it("keeps the price before a line discount", () => {
    expect(
      toAppointmentServicesDraft(
        [{ listPriceAmount: 1000, priceAmount: 500, serviceId: "manicure" }],
        services,
      ),
    ).toEqual({
      listPrices: { manicure: 1000 },
      priceOverrides: { manicure: 500 },
      serviceIds: ["manicure"],
    });
  });

  it("drops lines of services that are no longer offered", () => {
    expect(
      toAppointmentServicesDraft(
        [
          { listPriceAmount: null, priceAmount: 500, serviceId: null },
          { listPriceAmount: null, priceAmount: 500, serviceId: "archived" },
          { listPriceAmount: null, priceAmount: 300, serviceId: "design" },
        ],
        services,
      ),
    ).toEqual({ listPrices: {}, priceOverrides: {}, serviceIds: ["design"] });
  });
});

describe("updateAppointmentServices", () => {
  it("sends prices and the overlap confirmation only when given", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: {}, error: null });
    const client = { rpc } as unknown as Parameters<
      typeof updateAppointmentServices
    >[0];
    await updateAppointmentServices(client, "w", "a", ["s"], undefined);
    await updateAppointmentServices(client, "w", "a", ["s"], [900], {
      allowOverlap: true,
    });
    expect(rpc.mock.calls[0][1]).toEqual({
      p_appointment_id: "a",
      p_service_ids: ["s"],
      p_workspace_id: "w",
    });
    expect(rpc.mock.calls[1][1]).toMatchObject({
      p_allow_overlap: true,
      p_price_amounts: [900],
    });
  });

  it("reports a longer visit that overlaps as a conflict", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Selected time is no longer available" },
    });
    const client = { rpc } as unknown as Parameters<
      typeof updateAppointmentServices
    >[0];
    await expect(
      updateAppointmentServices(client, "w", "a", ["s"], undefined),
    ).rejects.toBeInstanceOf(RescheduleConflictError);
  });
});
