import { describe, expect, it } from "vitest";

import {
  getSetupErrorMessageKey,
  getSetupValidationMessageKey,
  isSetupAccountMissing,
} from "./setupErrorMessage";

describe("getSetupErrorMessageKey", () => {
  it("reports a booking link that is already used as taken, not invalid", () => {
    expect(
      getSetupErrorMessageKey({
        message:
          'duplicate key value violates unique constraint "workspaces_slug_key"',
      }),
    ).toBe("workspace.settingsSlugTaken");
    expect(
      getSetupErrorMessageKey({ message: "Booking slug is already taken" }),
    ).toBe("workspace.settingsSlugTaken");
  });

  it("detects a session whose account was deleted", () => {
    expect(
      isSetupAccountMissing({
        message:
          'insert or update on table "workspace_members" violates foreign key constraint "workspace_members_user_id_fkey"',
      }),
    ).toBe(true);
    expect(isSetupAccountMissing({ message: "Booking slug is invalid" })).toBe(
      false,
    );
  });

  it("maps known bootstrap validation errors", () => {
    expect(
      getSetupErrorMessageKey({ message: "Booking slug is invalid" }),
    ).toBe("workspace.setupInvalidSlug");
    expect(
      getSetupErrorMessageKey({ message: "Service duration is invalid" }),
    ).toBe("workspace.durationInvalid");
  });

  it("maps schedule errors", () => {
    expect(
      getSetupErrorMessageKey({
        message: "Working day end must be after start",
      }),
    ).toBe("workspace.scheduleInvalid");
    expect(
      getSetupErrorMessageKey({
        message: "At least one working day is required",
      }),
    ).toBe("workspace.workingDaysInvalid");
  });

  it("hides unknown provider errors behind a safe message", () => {
    expect(
      getSetupErrorMessageKey({ message: "duplicate key in internal table" }),
    ).toBe("workspace.setupFailed");
  });
});

describe("getSetupValidationMessageKey", () => {
  it("maps client validation errors to localized message keys", () => {
    expect(getSetupValidationMessageKey("required")).toBe(
      "workspace.setupRequiredFields",
    );
    expect(getSetupValidationMessageKey("workingDays")).toBe(
      "workspace.workingDaysInvalid",
    );
  });

  it("names only the fields of the current step", () => {
    expect(getSetupValidationMessageKey("required", 1)).toBe(
      "workspace.setupRequiredMaster",
    );
    expect(getSetupValidationMessageKey("required", 2)).toBe(
      "workspace.setupRequiredService",
    );
  });
});
