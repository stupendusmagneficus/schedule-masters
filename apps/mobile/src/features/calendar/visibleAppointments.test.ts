import { describe, expect, it } from "vitest";

import type { MasterAppointment } from "../appointments/manualBooking";
import {
  getCancelledAppointmentsForDate,
  getVisibleCalendarAppointments,
  isCancelledAppointmentStatus,
} from "./visibleAppointments";

function make(
  id: string,
  status: MasterAppointment["status"],
  starts_at = "2030-01-09T09:00:00.000Z",
) {
  return { id, starts_at, status } as MasterAppointment;
}

describe("visible calendar appointments", () => {
  it("treats only cancelled-by-master and cancelled-by-customer as cancelled", () => {
    expect(isCancelledAppointmentStatus("cancelled_by_master")).toBe(true);
    expect(isCancelledAppointmentStatus("cancelled_by_customer")).toBe(true);
    for (const status of [
      "pending",
      "confirmed",
      "completed",
      "no_show",
    ] as const) {
      expect(isCancelledAppointmentStatus(status)).toBe(false);
    }
  });

  it("keeps active, completed and no-show visits and drops cancelled ones", () => {
    const visible = getVisibleCalendarAppointments([
      make("a", "confirmed"),
      make("b", "cancelled_by_master"),
      make("c", "completed"),
      make("d", "no_show"),
      make("e", "cancelled_by_customer"),
      make("f", "pending"),
    ]);
    expect(visible.map((item) => item.id)).toEqual(["a", "c", "d", "f"]);
  });

  it("lists and counts cancelled records of one local day in time order", () => {
    const list = getCancelledAppointmentsForDate(
      [
        make("late", "cancelled_by_customer", "2030-01-09T12:00:00.000Z"),
        make("early", "cancelled_by_master", "2030-01-09T08:00:00.000Z"),
        make("active", "confirmed", "2030-01-09T09:00:00.000Z"),
        make("other-day", "cancelled_by_master", "2030-01-10T09:00:00.000Z"),
      ],
      "2030-01-09",
      "Europe/Prague",
    );
    expect(list.map((item) => item.id)).toEqual(["early", "late"]);
    expect(list).toHaveLength(2);
  });

  it("assigns late-evening records to the workspace local date", () => {
    const list = getCancelledAppointmentsForDate(
      [make("night", "cancelled_by_master", "2030-01-09T23:30:00.000Z")],
      "2030-01-10",
      "Europe/Prague",
    );
    expect(list).toHaveLength(1);
  });

  it("returns an empty list when nothing is cancelled that day", () => {
    expect(
      getCancelledAppointmentsForDate(
        [make("a", "confirmed")],
        "2030-01-09",
        "Europe/Prague",
      ),
    ).toEqual([]);
  });
});
