import { translate } from "@schedule-app/i18n";
import { describe, expect, it } from "vitest";
import { getBookingConfirmationCopy } from "./bookingConfirmation";

describe("getBookingConfirmationCopy", () => {
  it("tells the client an automatically confirmed booking is confirmed", () => {
    const copy = getBookingConfirmationCopy("confirmed");
    expect(copy).toEqual({
      headingKey: "booking.confirmed",
      noticeKey: "booking.autoConfirmedNotice",
    });
    expect(translate("en", copy.noticeKey)).toMatch(/is confirmed/);
  });

  it("keeps the request wording while the master has yet to confirm", () => {
    for (const status of ["pending", "", "unknown"]) {
      expect(getBookingConfirmationCopy(status)).toEqual({
        headingKey: "booking.requestReceived",
        noticeKey: "booking.pendingConfirmation",
      });
    }
  });

  it("has copy in every locale", () => {
    for (const locale of ["en", "cz", "sk", "ru", "uk"] as const) {
      for (const status of ["confirmed", "pending"]) {
        const copy = getBookingConfirmationCopy(status);
        expect(translate(locale, copy.headingKey).length).toBeGreaterThan(0);
        expect(translate(locale, copy.noticeKey).length).toBeGreaterThan(0);
      }
    }
  });
});
