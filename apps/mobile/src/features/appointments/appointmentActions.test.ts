import { describe, expect, it } from "vitest";
import {
  getAppointmentStatusActions,
  hasAppointmentStarted,
} from "./appointmentActions";

const translate = (key: string) => key;

describe("appointment status actions", () => {
  it("makes confirmation primary and cancellation destructive", () => {
    expect(getAppointmentStatusActions("pending", translate)).toEqual([
      {
        label: "mobile.confirmBooking",
        status: "confirmed",
        variant: "primary",
      },
      {
        label: "mobile.cancelBooking",
        status: "cancelled_by_master",
        variant: "destructive",
      },
    ]);
  });

  it("makes completion primary and no-show a neutral alternative", () => {
    expect(getAppointmentStatusActions("confirmed", translate)).toEqual([
      {
        label: "mobile.completeBooking",
        status: "completed",
        variant: "primary",
      },
      {
        label: "mobile.markNoShow",
        status: "no_show",
        variant: "neutral",
      },
      {
        label: "mobile.cancelBooking",
        status: "cancelled_by_master",
        variant: "destructive",
      },
    ]);
  });

  it("lets a finished visit be cancelled", () => {
    for (const status of ["completed", "no_show"] as const) {
      expect(
        getAppointmentStatusActions(status, translate).map(
          (action) => action.status,
        ),
      ).toEqual(["cancelled_by_master"]);
    }
  });

  it("does not offer lifecycle actions for cancelled visits", () => {
    expect(
      getAppointmentStatusActions("cancelled_by_master", translate),
    ).toHaveLength(0);
    expect(
      getAppointmentStatusActions("cancelled_by_customer", translate),
    ).toHaveLength(0);
  });
});

describe("closing a visit before it starts", () => {
  it("offers only cancellation while a confirmed visit has not started", () => {
    expect(
      getAppointmentStatusActions("confirmed", translate, false).map(
        (action) => action.status,
      ),
    ).toEqual(["cancelled_by_master"]);
  });

  it("knows when a visit has started", () => {
    const now = new Date("2026-12-16T10:00:00Z");
    expect(hasAppointmentStarted("2026-12-16T09:59:00Z", now)).toBe(true);
    expect(hasAppointmentStarted("2026-12-16T10:00:00Z", now)).toBe(true);
    expect(hasAppointmentStarted("2026-12-16T10:30:00Z", now)).toBe(false);
  });
});
