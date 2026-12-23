import type { DemoAppointment } from "../../demo/types";
import type { WorkspaceAvailabilityRule } from "../../types";
import type {
  AppointmentStatus,
  MasterAppointment,
} from "../appointments/manualBooking";
import {
  type AvailabilityDateOverride,
  getEffectiveAvailability,
} from "../availability/dateOverrides";
import {
  formatDateInTimeZone,
  formatTimeInTimeZone,
  type PersonalBlock,
} from "../availability/personalBlocks";
import { addCalendarDays, getCalendarDateRange } from "./calendar";
import { calculateCalendarWorkload } from "./calendarWorkload";
import { getDayTimelineSlotStart, timeToMinutes } from "./dayTimeline";
import { isCancelledAppointmentStatus } from "./visibleAppointments";

export type WeekCalendarEvent = {
  readonly appointment?: MasterAppointment;
  readonly block?: PersonalBlock;
  readonly endAt: string;
  readonly id: string;
  readonly kind: "appointment" | "block";
  readonly startAt: string;
  readonly status?: AppointmentStatus;
  readonly subtitle: string;
  readonly title: string;
};

export type WeekCalendarDay = {
  readonly date: string;
  readonly endMinute: number;
  readonly events: readonly WeekCalendarEvent[];
  readonly isClosed: boolean;
  readonly bookingCount: number;
  readonly startMinute: number;
  readonly workloadPercent: number | null;
};

type BuildWeekCalendarParams = {
  readonly appointments: readonly MasterAppointment[];
  readonly availabilityRules: readonly WorkspaceAvailabilityRule[];
  readonly blocks: readonly PersonalBlock[];
  readonly dateOverrides?: readonly AvailabilityDateOverride[];
  readonly selectedDate: string;
  readonly timezone: string;
};

export function buildWeekCalendar({
  appointments,
  availabilityRules,
  blocks,
  dateOverrides = [],
  selectedDate,
  timezone,
}: BuildWeekCalendarParams): WeekCalendarDay[] {
  const { fromDate } = getCalendarDateRange(selectedDate, "week");
  const dates = Array.from({ length: 7 }, (_, index) =>
    addCalendarDays(fromDate, index),
  );
  const days = dates.map((date) => {
    const availability = getEffectiveAvailability(
      date,
      availabilityRules,
      dateOverrides,
    );
    const rule = availability.isClosed
      ? undefined
      : {
          dayOfWeek: getIsoDayOfWeek(date),
          startLocalTime: availability.startLocalTime ?? "00:00",
          endLocalTime: availability.endLocalTime ?? "00:00",
        };

    const workload = calculateCalendarWorkload({
      appointments,
      availabilityRule: rule,
      blocks,
      date,
      timezone,
    });

    return {
      bookingCount: appointments.filter((appointment) => {
        if (
          formatDateInTimeZone(new Date(appointment.starts_at), timezone) !==
          date
        ) {
          return false;
        }
        return (
          appointment.status === "confirmed" ||
          appointment.status === "completed"
        );
      }).length,
      date,
      endMinute: rule ? timeToMinutes(rule.endLocalTime) : 20 * 60,
      events: [] as WeekCalendarEvent[],
      isClosed: availability.isClosed,
      startMinute: rule ? timeToMinutes(rule.startLocalTime) : 8 * 60,
      workloadPercent: workload.percent,
    };
  });
  const daysByDate = new Map(days.map((day) => [day.date, day]));

  for (const appointment of appointments) {
    if (isCancelledAppointmentStatus(appointment.status)) continue;
    const date = formatDateInTimeZone(
      new Date(appointment.starts_at),
      timezone,
    );
    const day = daysByDate.get(date);
    if (!day) continue;
    day.events.push({
      appointment,
      endAt: appointment.ends_at,
      id: appointment.id,
      kind: "appointment",
      startAt: appointment.starts_at,
      status: appointment.status,
      subtitle: appointment.service_name,
      title: appointment.customer_name,
    });
  }

  for (const block of blocks) {
    const date = formatDateInTimeZone(new Date(block.starts_at), timezone);
    const day = daysByDate.get(date);
    if (!day) continue;
    day.events.push({
      block,
      endAt: block.ends_at,
      id: block.id,
      kind: "block",
      startAt: block.starts_at,
      subtitle: "",
      title: block.reason || "Personal block",
    });
  }

  return days.map((day) => ({
    ...day,
    events: [...day.events].sort(
      (left, right) =>
        new Date(left.startAt).getTime() - new Date(right.startAt).getTime(),
    ),
  }));
}

/**
 * Minutes shown by the week grid: the working hours of the open days, wider
 * by whole hours when a booking or a break lies outside them, such as an
 * evening booking without a client.
 */
export function getWeekGridRange(
  days: readonly WeekCalendarDay[],
  timezone: string,
): { readonly endMinute: number; readonly startMinute: number } {
  const openDays = days.filter((day) => !day.isClosed);
  const shownDays = openDays.length ? openDays : days;
  const starts = shownDays.map((day) => day.startMinute);
  const ends = shownDays.map((day) => day.endMinute);
  const workStart = Math.min(...starts);
  const workEnd = Math.max(...ends);
  for (const event of days.flatMap((day) => day.events)) {
    const start = timeToMinutes(
      formatTimeInTimeZone(new Date(event.startAt), timezone),
    );
    const minutes =
      (new Date(event.endAt).getTime() - new Date(event.startAt).getTime()) /
      60_000;
    const end = start + minutes;
    if (start < workStart) starts.push(Math.floor(start / 60) * 60);
    if (end > workEnd) ends.push(Math.min(Math.ceil(end / 60) * 60, 24 * 60));
  }
  return { endMinute: Math.max(...ends), startMinute: Math.min(...starts) };
}

export function buildDemoWeekCalendar(
  appointments: readonly DemoAppointment[],
  selectedDate: string,
  timezone: string,
): WeekCalendarDay[] {
  const { fromDate } = getCalendarDateRange(selectedDate, "week");
  const days = Array.from({ length: 7 }, (_, index) => ({
    date: addCalendarDays(fromDate, index),
    endMinute: 21 * 60,
    events: [] as WeekCalendarEvent[],
    isClosed: false,
    startMinute: 8 * 60,
  }));

  appointments.forEach((appointment, index) => {
    const date = days[index % days.length]?.date;
    if (!date) return;
    const startAt = getDayTimelineSlotStart(
      date,
      timeToMinutes(appointment.startsAt),
      timezone,
    );
    const endAt = new Date(
      new Date(startAt).getTime() + appointment.durationMinutes * 60_000,
    ).toISOString();
    days[index % days.length]?.events.push({
      endAt,
      id: appointment.id,
      kind: "appointment",
      startAt,
      status: appointment.status,
      subtitle: appointment.serviceName,
      title: appointment.clientName,
    });
  });

  return days.map((day) => {
    const acceptedEvents = day.events.filter(
      (event) => event.status === "confirmed" || event.status === "completed",
    );
    const bookedMinutes = acceptedEvents.reduce(
      (total, event) =>
        total +
        (new Date(event.endAt).getTime() - new Date(event.startAt).getTime()) /
          60_000,
      0,
    );
    return {
      ...day,
      bookingCount: acceptedEvents.length,
      workloadPercent: Math.min(
        100,
        Math.round((bookedMinutes / (13 * 60)) * 100),
      ),
    };
  });
}

function getIsoDayOfWeek(value: string): number {
  const date = new Date(`${value}T00:00:00.000Z`);
  return date.getUTCDay() || 7;
}
