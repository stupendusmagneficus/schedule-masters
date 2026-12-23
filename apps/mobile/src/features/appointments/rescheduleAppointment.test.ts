import { describe, expect, it, vi } from "vitest";

import {
  canRescheduleAppointment,
  isRescheduleConflictMessage,
  moveCancelsPayment,
  RescheduleConflictError,
  rescheduleMasterAppointment,
} from "./rescheduleAppointment";

const now = new Date("2030-01-07T10:00:00.000Z");

describe("canRescheduleAppointment", () => {
  it("allows moving open and finished visits", () => {
    for (const status of [
      "pending",
      "confirmed",
      "completed",
      "no_show",
    ] as const) {
      expect(canRescheduleAppointment({ status })).toBe(true);
    }
  });

  it("does not move cancelled bookings", () => {
    for (const status of [
      "cancelled_by_master",
      "cancelled_by_customer",
    ] as const) {
      expect(canRescheduleAppointment({ status })).toBe(false);
    }
  });
});

describe("moveCancelsPayment", () => {
  const paid = { paid_amount: 1400, status: "completed" } as const;
  const past = "2030-01-07T09:00:00.000Z";
  const future = "2030-01-07T11:00:00.000Z";

  it("warns only when a paid visit moves ahead of now", () => {
    expect(moveCancelsPayment(paid, future, now)).toBe(true);
    expect(moveCancelsPayment(paid, past, now)).toBe(false);
    expect(moveCancelsPayment({ ...paid, paid_amount: 0 }, future, now)).toBe(
      false,
    );
    expect(
      moveCancelsPayment({ ...paid, status: "confirmed" }, future, now),
    ).toBe(false);
  });
});

describe("rescheduleMasterAppointment", () => {
  function clientReturning(error: { message: string } | null) {
    const rpc = vi.fn().mockResolvedValue({ data: null, error });
    return {
      client: { rpc } as unknown as Parameters<
        typeof rescheduleMasterAppointment
      >[0],
      rpc,
    };
  }

  it("asks the server to allow an overlap only when the master confirmed it", async () => {
    const { client, rpc } = clientReturning(null);
    await rescheduleMasterAppointment(client, "w", "a", "2030-01-07T10:00:00Z");
    await rescheduleMasterAppointment(
      client,
      "w",
      "a",
      "2030-01-07T10:00:00Z",
      { allowOverlap: true },
    );
    expect(rpc.mock.calls[0][1]).not.toHaveProperty("p_allow_overlap");
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_allow_overlap: true });
  });

  it("sends new durations only when the master changed them", async () => {
    const { client, rpc } = clientReturning(null);
    await rescheduleMasterAppointment(client, "w", "a", "2030-01-07T10:00:00Z");
    await rescheduleMasterAppointment(
      client,
      "w",
      "a",
      "2030-01-07T10:00:00Z",
      { durations: [60, 0] },
    );
    expect(rpc.mock.calls[0][1]).not.toHaveProperty("p_duration_minutes");
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_duration_minutes: [60, 0] });
  });

  it("reports a taken time as a conflict the master can override", async () => {
    const { client } = clientReturning({
      message: "Selected time is no longer available",
    });
    await expect(
      rescheduleMasterAppointment(client, "w", "a", "2030-01-07T10:00:00Z"),
    ).rejects.toBeInstanceOf(RescheduleConflictError);
  });

  it("keeps other failures as plain errors", async () => {
    const { client } = clientReturning({ message: "Workspace access denied" });
    const failure = rescheduleMasterAppointment(
      client,
      "w",
      "a",
      "2030-01-07T10:00:00Z",
    );
    await expect(failure).rejects.toThrow("Workspace access denied");
    await expect(failure).rejects.not.toBeInstanceOf(RescheduleConflictError);
  });

  it("recognises the server conflict message", () => {
    expect(
      isRescheduleConflictMessage("Selected time is no longer available"),
    ).toBe(true);
    expect(isRescheduleConflictMessage("Appointment not found")).toBe(false);
  });
});
