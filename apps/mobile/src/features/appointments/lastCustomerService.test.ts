import { describe, expect, it } from "vitest";

import { getLastCustomerServiceIds } from "./lastCustomerService";

const services = [
  { id: "cut", name: "Střih" },
  { id: "color", name: "Barvení" },
];

describe("getLastCustomerServiceIds", () => {
  it("picks the services of the latest visit that was not cancelled", () => {
    expect(
      getLastCustomerServiceIds(
        [
          {
            service_name: "Střih",
            starts_at: "2026-11-01T09:00:00Z",
            status: "completed",
          },
          {
            service_name: "Barvení",
            starts_at: "2026-12-01T09:00:00Z",
            status: "cancelled_by_customer",
          },
          {
            service_name: "Střih + Barvení",
            starts_at: "2026-11-20T09:00:00Z",
            status: "completed",
          },
        ],
        services,
      ),
    ).toEqual(["cut", "color"]);
  });

  it("matches names case-insensitively", () => {
    expect(
      getLastCustomerServiceIds(
        [
          {
            service_name: " střih ",
            starts_at: "2026-11-01T09:00:00Z",
            status: "confirmed",
          },
        ],
        services,
      ),
    ).toEqual(["cut"]);
  });

  it("suggests nothing when a past service no longer exists", () => {
    expect(
      getLastCustomerServiceIds(
        [
          {
            service_name: "Střih + Masáž",
            starts_at: "2026-11-01T09:00:00Z",
            status: "completed",
          },
        ],
        services,
      ),
    ).toEqual([]);
  });

  it("suggests nothing for a client without visits", () => {
    expect(getLastCustomerServiceIds([], services)).toEqual([]);
  });
});
