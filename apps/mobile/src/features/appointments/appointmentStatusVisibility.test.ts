import { describe, expect, it } from "vitest";

import { shouldShowAppointmentStatus } from "./appointmentStatusVisibility";

describe("shouldShowAppointmentStatus", () => {
  it("hides Confirmed on bookings the master created or imported", () => {
    expect(
      shouldShowAppointmentStatus({
        source: "master_created",
        status: "confirmed",
      }),
    ).toBe(false);
    expect(
      shouldShowAppointmentStatus({ source: "imported", status: "confirmed" }),
    ).toBe(false);
  });

  it("keeps Confirmed on online bookings", () => {
    expect(
      shouldShowAppointmentStatus({
        source: "public_booking",
        status: "confirmed",
      }),
    ).toBe(true);
  });

  it("always shows other statuses", () => {
    for (const status of [
      "pending",
      "completed",
      "no_show",
      "cancelled_by_customer",
      "cancelled_by_master",
    ] as const) {
      expect(
        shouldShowAppointmentStatus({ source: "master_created", status }),
      ).toBe(true);
    }
  });
});
