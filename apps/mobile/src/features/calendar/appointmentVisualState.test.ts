import { describe, expect, it } from "vitest";

import {
  getAppointmentVisualState,
  isClosedVisualState,
} from "./appointmentVisualState";

const now = new Date("2026-12-16T12:00:00.000Z");
const at = (startAt: string, endAt: string) => ({ endAt, startAt });
const future = at("2026-12-16T14:00:00.000Z", "2026-12-16T15:00:00.000Z");
const current = at("2026-12-16T11:30:00.000Z", "2026-12-16T12:30:00.000Z");
const past = at("2026-12-16T09:00:00.000Z", "2026-12-16T10:00:00.000Z");

describe("getAppointmentVisualState", () => {
  it("keeps the source colour for confirmed bookings ahead", () => {
    expect(
      getAppointmentVisualState(
        { ...future, source: "master_created", status: "confirmed" },
        now,
      ),
    ).toBe("upcoming");
    expect(
      getAppointmentVisualState(
        { ...future, source: "public_booking", status: "confirmed" },
        now,
      ),
    ).toBe("online");
  });

  it("marks the visit happening now", () => {
    expect(
      getAppointmentVisualState(
        { ...current, source: "public_booking", status: "confirmed" },
        now,
      ),
    ).toBe("inProgress");
  });

  it("leaves nothing to close after a booking without a client", () => {
    const own = { customerId: null, status: "confirmed" as const };
    expect(getAppointmentVisualState({ ...past, ...own }, now)).toBe(
      "completed",
    );
    expect(getAppointmentVisualState({ ...future, ...own }, now)).toBe(
      "upcoming",
    );
  });

  it("marks a finished visit that was never closed", () => {
    expect(
      getAppointmentVisualState({ ...past, status: "confirmed" }, now),
    ).toBe("unclosed");
    expect(getAppointmentVisualState({ ...past, status: "pending" }, now)).toBe(
      "unclosed",
    );
  });

  it("keeps undecided requests visible until they end", () => {
    expect(
      getAppointmentVisualState({ ...future, status: "pending" }, now),
    ).toBe("pending");
    expect(
      getAppointmentVisualState({ ...current, status: "pending" }, now),
    ).toBe("pending");
  });

  it("follows closed statuses regardless of time", () => {
    expect(
      getAppointmentVisualState({ ...future, status: "completed" }, now),
    ).toBe("completed");
    expect(getAppointmentVisualState({ ...past, status: "no_show" }, now)).toBe(
      "noShow",
    );
    expect(
      getAppointmentVisualState(
        { ...future, status: "cancelled_by_customer" },
        now,
      ),
    ).toBe("cancelled");
  });

  it("treats the exact end minute as over", () => {
    expect(
      getAppointmentVisualState(
        {
          ...at("2026-12-16T11:00:00.000Z", "2026-12-16T12:00:00.000Z"),
          status: "confirmed",
        },
        now,
      ),
    ).toBe("unclosed");
  });
});

describe("isClosedVisualState", () => {
  it("is true only for visits the master has nothing left to do with", () => {
    expect(
      (["completed", "noShow", "cancelled"] as const).every(
        isClosedVisualState,
      ),
    ).toBe(true);
    expect(
      (
        ["upcoming", "online", "pending", "inProgress", "unclosed"] as const
      ).some(isClosedVisualState),
    ).toBe(false);
  });
});
