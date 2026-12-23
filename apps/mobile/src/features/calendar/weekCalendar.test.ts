import { describe, expect, it } from "vitest";

import type { MasterAppointment } from "../appointments/manualBooking";
import type { PersonalBlock } from "../availability/personalBlocks";
import {
  buildDemoWeekCalendar,
  buildWeekCalendar,
  getWeekGridRange,
} from "./weekCalendar";

const appointment = {
  currency: "CZK",
  customer_id: "customer-1",
  customer_name: "Anna K.",
  duration_minutes: 60,
  ends_at: "2030-01-09T10:00:00.000Z",
  id: "appointment-1",
  price_amount: 700,
  service_name: "Manicure",
  source: "master_created",
  starts_at: "2030-01-09T09:00:00.000Z",
  status: "confirmed",
} as MasterAppointment;

const block = {
  ends_at: "2030-01-10T12:00:00.000Z",
  id: "block-1",
  reason: "Lunch",
  starts_at: "2030-01-10T11:00:00.000Z",
} as PersonalBlock;

describe("week calendar", () => {
  it("widens the grid for bookings outside the working hours", () => {
    const rangeFor = (startsAt: string, endsAt: string) =>
      getWeekGridRange(
        buildWeekCalendar({
          appointments: [
            { ...appointment, ends_at: endsAt, starts_at: startsAt },
          ],
          availabilityRules: [
            { dayOfWeek: 3, endLocalTime: "18:00", startLocalTime: "08:30" },
          ],
          blocks: [],
          selectedDate: "2030-01-09",
          timezone: "UTC",
        }),
        "UTC",
      );
    expect(
      rangeFor("2030-01-09T08:45:00.000Z", "2030-01-09T10:00:00.000Z"),
    ).toEqual({ endMinute: 18 * 60, startMinute: 8 * 60 + 30 });
    expect(
      rangeFor("2030-01-09T19:00:00.000Z", "2030-01-09T20:30:00.000Z"),
    ).toEqual({ endMinute: 21 * 60, startMinute: 8 * 60 + 30 });
    expect(
      rangeFor("2030-01-09T06:30:00.000Z", "2030-01-09T07:30:00.000Z"),
    ).toEqual({ endMinute: 18 * 60, startMinute: 6 * 60 });
  });

  it("omits cancelled appointments while preserving overlapping active events", () => {
    const week = buildWeekCalendar({
      appointments: [
        appointment,
        {
          ...appointment,
          id: "cancelled-master",
          status: "cancelled_by_master",
        },
        {
          ...appointment,
          id: "cancelled-customer",
          status: "cancelled_by_customer",
        },
      ],
      availabilityRules: [
        { dayOfWeek: 3, endLocalTime: "18:00", startLocalTime: "09:00" },
      ],
      blocks: [],
      selectedDate: "2030-01-09",
      timezone: "Europe/Prague",
    });
    expect(week[2]?.events.map((event) => event.id)).toEqual(["appointment-1"]);
  });
  it("creates seven Monday-to-Sunday days with events grouped by local date", () => {
    const pending = {
      ...appointment,
      ends_at: "2030-01-09T12:00:00.000Z",
      id: "appointment-pending",
      starts_at: "2030-01-09T11:00:00.000Z",
      status: "pending",
    } as MasterAppointment;
    const week = buildWeekCalendar({
      appointments: [appointment, pending],
      availabilityRules: [
        { dayOfWeek: 3, endLocalTime: "18:00", startLocalTime: "09:00" },
        { dayOfWeek: 4, endLocalTime: "18:00", startLocalTime: "09:00" },
      ],
      blocks: [block],
      selectedDate: "2030-01-09",
      timezone: "Europe/Prague",
    });

    expect(week).toHaveLength(7);
    expect(week.map((day) => day.date)).toEqual([
      "2030-01-07",
      "2030-01-08",
      "2030-01-09",
      "2030-01-10",
      "2030-01-11",
      "2030-01-12",
      "2030-01-13",
    ]);
    expect(week[2]?.events[0]).toMatchObject({
      id: "appointment-1",
      title: "Anna K.",
    });
    expect(week[3]?.events[0]).toMatchObject({
      id: "block-1",
      title: "Lunch",
    });
    expect(week[0]?.isClosed).toBe(true);
    expect(week[2]?.isClosed).toBe(false);
    expect(week[2]).toMatchObject({
      bookingCount: 1,
      workloadPercent: 11,
    });
    expect(week[0]).toMatchObject({ bookingCount: 0, workloadPercent: null });
  });

  it("distributes demo appointments across the selected week", () => {
    const week = buildDemoWeekCalendar(
      [
        {
          clientName: "Anna K.",
          durationMinutes: 60,
          id: "demo-1",
          initials: "AK",
          priceAmount: 700,
          serviceName: "Manicure",
          startsAt: "09:00",
          status: "confirmed",
        },
        {
          clientName: "Maria P.",
          durationMinutes: 90,
          id: "demo-2",
          initials: "MP",
          priceAmount: 900,
          serviceName: "Pedicure",
          startsAt: "13:00",
          status: "pending",
        },
      ],
      "2030-01-09",
      "Europe/Prague",
    );

    expect(week[0]?.events[0]?.title).toBe("Anna K.");
    expect(week[1]?.events[0]?.title).toBe("Maria P.");
  });

  it("applies one-off opening hours and closures to their dates in the week", () => {
    const week = buildWeekCalendar({
      appointments: [appointment],
      availabilityRules: [
        { dayOfWeek: 3, endLocalTime: "18:00", startLocalTime: "09:00" },
      ],
      blocks: [],
      dateOverrides: [
        {
          end_local_time: "15:00:00",
          override_kind: "modified",
          start_local_time: "12:00:00",
          work_date: "2030-01-09",
        },
        {
          end_local_time: null,
          override_kind: "closed",
          start_local_time: null,
          work_date: "2030-01-10",
        },
      ],
      selectedDate: "2030-01-09",
      timezone: "UTC",
    });

    expect(week[2]).toMatchObject({
      endMinute: 15 * 60,
      isClosed: false,
      startMinute: 12 * 60,
    });
    expect(week[3]?.isClosed).toBe(true);
  });
});
