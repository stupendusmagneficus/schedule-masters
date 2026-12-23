import { describe, expect, it, vi } from "vitest";

import { RescheduleConflictError } from "./rescheduleAppointment";
import {
  canLineTakeNoTime,
  getVisitDuration,
  replaceDurationAt,
  setAppointmentDurations,
} from "./visitDurations";

describe("visit durations", () => {
  it("changes one line and keeps the others", () => {
    expect(replaceDurationAt([120, 120], 1, 60)).toEqual([120, 60]);
    expect(getVisitDuration([120, 60])).toBe(180);
  });

  it("allows 0 minutes only next to a service that takes time", () => {
    expect(canLineTakeNoTime([60], 0)).toBe(false);
    expect(canLineTakeNoTime([60, 0], 0)).toBe(false);
    expect(canLineTakeNoTime([60, 0], 1)).toBe(true);
    expect(canLineTakeNoTime([60, 30], 0)).toBe(true);
  });
});

describe("setAppointmentDurations", () => {
  function clientReturning(result: { data: unknown; error: unknown }) {
    const rpc = vi.fn().mockResolvedValue(result);
    return {
      client: { rpc } as unknown as Parameters<
        typeof setAppointmentDurations
      >[0],
      rpc,
    };
  }

  it("sends the durations in line order and returns the new end", async () => {
    const { client, rpc } = clientReturning({
      data: { durationMinutes: 75, endsAt: "2030-01-07T10:15:00Z" },
      error: null,
    });
    await expect(
      setAppointmentDurations(client, "w", "a", [60, 15]),
    ).resolves.toEqual({
      durationMinutes: 75,
      endsAt: "2030-01-07T10:15:00Z",
    });
    expect(rpc).toHaveBeenCalledWith("set_master_appointment_durations", {
      p_appointment_id: "a",
      p_duration_minutes: [60, 15],
      p_workspace_id: "w",
    });
  });

  it("reports an overlap as a conflict the master can override", async () => {
    const { client } = clientReturning({
      data: null,
      error: { message: "Selected time is no longer available" },
    });
    await expect(
      setAppointmentDurations(client, "w", "a", [90]),
    ).rejects.toBeInstanceOf(RescheduleConflictError);
  });
});
