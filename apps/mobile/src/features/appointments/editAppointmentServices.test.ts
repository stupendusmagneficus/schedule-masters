import { describe, expect, it, vi } from "vitest";

import type { Service } from "../../types";
import {
  toBookingLines,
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

describe("toBookingLines", () => {
  const services = [service("manicure", 1000), service("design", 300)];
  const toLines = (lines: Parameters<typeof toBookingLines>[0]) =>
    toBookingLines(lines, services).map(({ price, serviceId }) => ({
      price,
      serviceId,
    }));

  it("keeps the order and a separate price for each repeat", () => {
    expect(
      toLines([
        {
          durationMinutes: 60,
          listPriceAmount: null,
          priceAmount: 1000,
          serviceId: "manicure",
        },
        {
          durationMinutes: 60,
          listPriceAmount: null,
          priceAmount: 250,
          serviceId: "design",
        },
        {
          durationMinutes: 60,
          listPriceAmount: 1000,
          priceAmount: 500,
          serviceId: "manicure",
        },
      ]),
    ).toEqual([
      { price: { listPrice: 1000, price: 1000 }, serviceId: "manicure" },
      { price: { listPrice: 250, price: 250 }, serviceId: "design" },
      { price: { listPrice: 1000, price: 500 }, serviceId: "manicure" },
    ]);
  });

  it("keeps the duration saved for this visit", () => {
    const [line] = toBookingLines(
      [
        {
          durationMinutes: 45,
          listPriceAmount: null,
          priceAmount: 1000,
          serviceId: "manicure",
        },
      ],
      services,
    );
    expect(line.durationMinutes).toBe(45);
  });

  it("drops lines of services that are no longer offered", () => {
    expect(
      toLines([
        {
          durationMinutes: 60,
          listPriceAmount: null,
          priceAmount: 500,
          serviceId: null,
        },
        {
          durationMinutes: 60,
          listPriceAmount: null,
          priceAmount: 500,
          serviceId: "archived",
        },
        {
          durationMinutes: 60,
          listPriceAmount: null,
          priceAmount: 300,
          serviceId: "design",
        },
      ]),
    ).toEqual([{ price: { listPrice: 300, price: 300 }, serviceId: "design" }]);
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
      durations: [45],
    });
    expect(rpc.mock.calls[0][1]).toEqual({
      p_appointment_id: "a",
      p_service_ids: ["s"],
      p_workspace_id: "w",
    });
    expect(rpc.mock.calls[1][1]).toMatchObject({
      p_allow_overlap: true,
      p_duration_minutes: [45],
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
