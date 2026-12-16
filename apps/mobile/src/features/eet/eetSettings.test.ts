import { describe, expect, it } from "vitest";
import {
  createEetDraft,
  normalizeEic,
  parseEetSettings,
  toEetSaveError,
  validateEetDraft,
} from "./eetSettings";

describe("EET settings", () => {
  it("starts a new draft off and in production", () => {
    expect(createEetDraft(null)).toEqual({
      eic: "CZ",
      enabled: false,
      environment: "production",
      unitId: "",
    });
  });

  it("validates EIČ and the evidence unit id", () => {
    const draft = createEetDraft(null);
    expect(
      validateEetDraft({ ...draft, eic: "cz 1234 5678", unitId: "141" }),
    ).toBeNull();
    expect(validateEetDraft({ ...draft, eic: "12345678", unitId: "1" })).toBe(
      "eic",
    );
    expect(validateEetDraft({ ...draft, eic: "CZ12345678", unitId: "0" })).toBe(
      "unitId",
    );
    expect(normalizeEic(" cz 1234 5678 ")).toBe("CZ12345678");
  });

  it("parses settings without any certificate secret", () => {
    expect(
      parseEetSettings({
        certificateEic: "CZ00000019",
        certificateNotAfter: "2027-12-14T00:00:00+00:00",
        eic: "CZ00000019",
        enabled: true,
        environment: "playground",
        hasCertificate: true,
        registerId: "chvilio",
        unitId: 141,
      }),
    ).toMatchObject({ enabled: true, hasCertificate: true, unitId: 141 });
    expect(parseEetSettings(null)).toBeNull();
    expect(() => parseEetSettings({ enabled: "yes" })).toThrow();
  });

  it("maps database refusals to messages the master can act on", () => {
    expect(toEetSaveError("EET certificate is required")).toBe(
      "certificateRequired",
    );
    expect(toEetSaveError("EET certificate belongs to another taxpayer")).toBe(
      "certificateMismatch",
    );
    expect(toEetSaveError("boom")).toBe("failed");
  });
});
