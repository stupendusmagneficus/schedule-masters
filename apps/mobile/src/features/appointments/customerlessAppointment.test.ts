import { describe, expect, it, vi } from "vitest";

import {
  type CustomerlessDraft,
  createCustomerlessAppointment,
  createCustomerlessDraft,
  getCustomerlessDraft,
  isCustomerlessAppointment,
  moveCalendarAppointment,
  validateCustomerlessDraft,
} from "./customerlessAppointment";
import type { MasterAppointment } from "./manualBooking";
import { RescheduleConflictError } from "./rescheduleAppointment";

const timezone = "Europe/Prague";
const draft: CustomerlessDraft = {
  date: "2030-01-07",
  duration: "90",
  locationId: null,
  note: " ",
  startTime: "19:00",
  title: " Boxing ",
};
const appointment: MasterAppointment = {
  currency: "CZK",
  customer_id: null,
  customer_name: "Boxing",
  duration_minutes: 90,
  ends_at: "2030-01-07T19:30:00.000Z",
  id: "boxing",
  location_id: "salon",
  master_note: "Gym",
  paid_amount: 0,
  price_amount: 0,
  service_name: "Boxing",
  source: "master_created",
  starts_at: "2030-01-07T18:00:00.000Z",
  status: "confirmed",
};

type Client = Parameters<typeof createCustomerlessAppointment>[0];
function fakeClient(result: unknown) {
  const rpc = vi.fn().mockResolvedValue(result);
  return { client: { rpc } as unknown as Client, rpc };
}

describe("bookings without a client", () => {
  it("recognises them by the missing client only", () => {
    expect(isCustomerlessAppointment(appointment)).toBe(true);
    expect(isCustomerlessAppointment({ customer_id: "anna" })).toBe(false);
    expect(isCustomerlessAppointment({})).toBe(false);
  });

  it("starts at the tapped time, the next half hour or noon", () => {
    const now = new Date("2030-01-07T08:10:00.000Z");
    const startOf = (date: string, startsAt?: string) => {
      const next = createCustomerlessDraft(date, startsAt, timezone, now);
      return `${next.date} ${next.startTime}`;
    };
    expect(startOf("2030-01-07", "2030-01-08T10:15:00.000Z")).toBe(
      "2030-01-08 11:15",
    );
    expect(startOf("2030-01-07")).toBe("2030-01-07 09:30");
    expect(startOf("2030-01-09")).toBe("2030-01-09 12:00");
  });

  it("requires a title, a duration and an end on the same day", () => {
    const check = (patch: Partial<CustomerlessDraft>) =>
      validateCustomerlessDraft({ ...draft, ...patch });
    expect(check({})).toBeNull();
    expect(check({ title: "  " })).toBe("title");
    expect(check({ date: "" })).toBe("date");
    expect(check({ startTime: "25:00" })).toBe("time");
    expect(check({ duration: "" })).toBe("duration");
    expect(check({ duration: "4" })).toBe("duration");
    expect(check({ duration: "299" })).toBeNull();
    expect(check({ duration: "300" })).toBe("endsNextDay");
  });

  it("creates the booking in workspace time", async () => {
    const { client, rpc } = fakeClient({ data: "new-id", error: null });
    await expect(
      createCustomerlessAppointment(client, "ws", timezone, draft, "key"),
    ).resolves.toBe("new-id");
    expect(rpc).toHaveBeenCalledWith("create_master_customerless_appointment", {
      p_duration_minutes: 90,
      p_idempotency_key: "key",
      p_location_id: undefined,
      p_master_note: undefined,
      p_starts_at: "2030-01-07T18:00:00.000Z",
      p_title: "Boxing",
      p_workspace_id: "ws",
    });
  });

  it("reports taken time as a conflict the master can confirm", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "Selected time is no longer available" },
    });
    await expect(
      createCustomerlessAppointment(client, "ws", timezone, draft, "key"),
    ).rejects.toBeInstanceOf(RescheduleConflictError);
  });

  it("reads a saved booking back into the form", () => {
    expect(getCustomerlessDraft(appointment, timezone)).toEqual({
      date: "2030-01-07",
      duration: "90",
      locationId: "salon",
      note: "Gym",
      startTime: "19:00",
      title: "Boxing",
    });
  });

  it("moves it with everything else unchanged", async () => {
    const { client, rpc } = fakeClient({ error: null });
    const startsAt = "2030-01-08T18:00:00.000Z";
    await moveCalendarAppointment(client, "ws", appointment, startsAt);
    expect(rpc).toHaveBeenLastCalledWith(
      "update_master_customerless_appointment",
      {
        p_appointment_id: "boxing",
        p_duration_minutes: 90,
        p_location_id: "salon",
        p_master_note: "Gym",
        p_starts_at: startsAt,
        p_title: "Boxing",
        p_workspace_id: "ws",
      },
    );
    await moveCalendarAppointment(
      client,
      "ws",
      { ...appointment, customer_id: "anna" },
      startsAt,
    );
    expect(rpc).toHaveBeenLastCalledWith(
      "reschedule_master_appointment",
      expect.objectContaining({ p_appointment_id: "boxing" }),
    );
  });
});
