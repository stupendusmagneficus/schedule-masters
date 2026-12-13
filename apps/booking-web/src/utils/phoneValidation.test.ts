import { describe, expect, it } from "vitest";
import { isValidBookingPhone } from "./phoneValidation";

describe("isValidBookingPhone", () => {
  it.each([
    "+420 777 123 456",
    "777123456",
    "(+420) 777-123-456",
    "+380 67 123 45 67",
  ])("accepts %s", (phone) => {
    expect(isValidBookingPhone(phone)).toBe(true);
  });

  it.each([
    "",
    "12345",
    "phone",
    "+420 777 abc",
    "+420 +777 123",
    "1".repeat(16),
  ])("rejects %s", (phone) => {
    expect(isValidBookingPhone(phone)).toBe(false);
  });
});
