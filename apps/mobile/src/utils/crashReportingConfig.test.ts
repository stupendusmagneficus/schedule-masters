import { describe, expect, it } from "vitest";

import {
  isCrashReportingEnabled,
  resolveCrashEnvironment,
  toError,
} from "./crashReportingConfig";

describe("isCrashReportingEnabled", () => {
  it("is off without a DSN", () => {
    expect(isCrashReportingEnabled(undefined)).toBe(false);
    expect(isCrashReportingEnabled("")).toBe(false);
    expect(isCrashReportingEnabled("   ")).toBe(false);
  });

  it("is on with a DSN", () => {
    expect(isCrashReportingEnabled("https://k@o1.ingest.sentry.io/2")).toBe(
      true,
    );
  });
});

describe("resolveCrashEnvironment", () => {
  it("prefers the build profile", () => {
    expect(
      resolveCrashEnvironment({ buildProfile: "pilot", isDevelopment: false }),
    ).toBe("pilot");
  });

  it("falls back to development or production", () => {
    expect(resolveCrashEnvironment({ isDevelopment: true })).toBe(
      "development",
    );
    expect(
      resolveCrashEnvironment({ buildProfile: "", isDevelopment: false }),
    ).toBe("production");
  });
});

describe("toError", () => {
  it("keeps Error instances", () => {
    const error = new Error("x");
    expect(toError(error)).toBe(error);
  });

  it("wraps other thrown values", () => {
    expect(toError("boom").message).toBe("boom");
    expect(toError({ a: 1 }).message).toBe("Non-error value thrown");
  });
});
