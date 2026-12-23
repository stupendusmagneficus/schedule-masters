import { describe, expect, it, vi } from "vitest";

import {
  canDeleteAppointment,
  deleteMasterAppointment,
} from "./deleteAppointment";

const now = new Date("2030-01-07T10:00:00.000Z");
const past = "2030-01-07T09:00:00.000Z";
const future = "2030-01-07T11:00:00.000Z";

describe("canDeleteAppointment", () => {
  it("allows deleting finished visits and the master's own bookings", () => {
    for (const source of ["master_created", "public_booking"] as const) {
      for (const status of ["completed", "no_show", "confirmed"] as const) {
        expect(
          canDeleteAppointment({ source, starts_at: past, status }, now),
        ).toBe(true);
      }
    }
    expect(
      canDeleteAppointment(
        { source: "master_created", starts_at: future, status: "confirmed" },
        now,
      ),
    ).toBe(true);
  });

  it("asks to cancel an upcoming online booking first", () => {
    const online = { source: "public_booking", starts_at: future } as const;
    expect(canDeleteAppointment({ ...online, status: "pending" }, now)).toBe(
      false,
    );
    expect(canDeleteAppointment({ ...online, status: "confirmed" }, now)).toBe(
      false,
    );
    expect(
      canDeleteAppointment({ ...online, status: "cancelled_by_master" }, now),
    ).toBe(true);
  });
});

describe("deleteMasterAppointment", () => {
  it("deletes through the workspace RPC and reports a failure", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: null, error: null });
    const client = { rpc } as unknown as Parameters<
      typeof deleteMasterAppointment
    >[0];
    await deleteMasterAppointment(client, "workspace", "visit");
    expect(rpc).toHaveBeenCalledWith("delete_master_appointment", {
      p_appointment_id: "visit",
      p_workspace_id: "workspace",
    });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "nope" } });
    await expect(
      deleteMasterAppointment(client, "workspace", "visit"),
    ).rejects.toThrow("nope");
  });
});
