import { describe, expect, it } from "vitest";

import {
  getInitialManualBookingStep,
  getManualBookingOrder,
  manualBookingStepIndex,
  nextManualBookingStep,
  previousManualBookingStep,
} from "./manualBookingFlow";

describe("manual booking flow", () => {
  it("starts with time when a customer is selected but no slot is chosen", () => {
    expect(
      getInitialManualBookingStep({ hasCustomer: true, hasStartsAt: false }),
    ).toBe("time");
  });

  it("moves forward without passing the review step", () => {
    expect(nextManualBookingStep("time")).toBe("customer");
    expect(nextManualBookingStep("customer")).toBe("review");
    expect(nextManualBookingStep("review")).toBe("review");
  });

  it("moves back without passing the time step", () => {
    expect(previousManualBookingStep("review")).toBe("customer");
    expect(previousManualBookingStep("customer")).toBe("time");
    expect(previousManualBookingStep("time")).toBe("time");
  });

  it("exposes a stable progress index", () => {
    expect(manualBookingStepIndex("time")).toBe(0);
    expect(manualBookingStepIndex("customer")).toBe(1);
    expect(manualBookingStepIndex("review")).toBe(2);
  });

  it("asks for the client first when nothing is preselected", () => {
    const flags = { hasCustomer: false, hasStartsAt: false };
    expect(getManualBookingOrder(flags)).toBe("customerFirst");
    expect(getInitialManualBookingStep(flags)).toBe("customer");
    expect(nextManualBookingStep("customer", "customerFirst")).toBe("time");
    expect(nextManualBookingStep("time", "customerFirst")).toBe("review");
    expect(previousManualBookingStep("review", "customerFirst")).toBe("time");
    expect(previousManualBookingStep("time", "customerFirst")).toBe("customer");
    expect(previousManualBookingStep("customer", "customerFirst")).toBe(
      "customer",
    );
    expect(manualBookingStepIndex("time", "customerFirst")).toBe(1);
  });

  it("keeps time first when the calendar or a client prefills the booking", () => {
    expect(
      getManualBookingOrder({ hasCustomer: false, hasStartsAt: true }),
    ).toBe("timeFirst");
    expect(
      getManualBookingOrder({ hasCustomer: true, hasStartsAt: false }),
    ).toBe("timeFirst");
  });
});
