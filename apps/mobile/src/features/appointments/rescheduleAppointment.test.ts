import { describe, expect, it, vi } from "vitest";

import {
  canRescheduleAppointment,
  isRescheduleConflictMessage,
  RescheduleConflictError,
  rescheduleMasterAppointment,
} from "./rescheduleAppointment";

const now = new Date("2030-01-07T10:00:00.000Z");

describe("canRescheduleAppointment", () => {
  it("allows moving pending and confirmed bookings that have not started", () => {
    for (const status of ["pending", "confirmed"] as const) {
      expect(
        canRescheduleAppointment(
          { starts_at: "2030-01-07T11:00:00.000Z", status },
          now,
        ),
      ).toBe(true);
    }
  });

  it("does not move bookings that already started", () => {
    expect(
      canRescheduleAppointment(
        { starts_at: "2030-01-07T10:00:00.000Z", status: "confirmed" },
        now,
      ),
    ).toBe(false);
  });

  it("does not move finished or cancelled bookings", () => {
    for (const status of [
      "completed",
      "no_show",
      "cancelled_by_master",
      "cancelled_by_customer",
    ] as const) {
      expect(
        canRescheduleAppointment(
          { starts_at: "2030-01-08T11:00:00.000Z", status },
          now,
        ),
      ).toBe(false);
    }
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
