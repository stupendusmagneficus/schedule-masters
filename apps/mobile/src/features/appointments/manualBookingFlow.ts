export const manualBookingSteps = ["time", "customer", "review"] as const;

export type ManualBookingStep = (typeof manualBookingSteps)[number];

/**
 * Tapping a free time in the calendar already fixes the time, so that flow
 * asks for the time first. Starting from "New booking" asks for the client
 * first: the master usually knows who is calling, and the client's last
 * service can be suggested before a slot is picked.
 */
export type ManualBookingOrder = "timeFirst" | "customerFirst";

const stepsByOrder: Record<ManualBookingOrder, readonly ManualBookingStep[]> = {
  customerFirst: ["customer", "time", "review"],
  timeFirst: manualBookingSteps,
};

export function getManualBookingOrder({
  hasCustomer,
  hasStartsAt,
}: {
  readonly hasCustomer: boolean;
  readonly hasStartsAt: boolean;
}): ManualBookingOrder {
  return hasCustomer || hasStartsAt ? "timeFirst" : "customerFirst";
}

export function getManualBookingSteps(
  order: ManualBookingOrder = "timeFirst",
): readonly ManualBookingStep[] {
  return stepsByOrder[order];
}

export function getInitialManualBookingStep({
  hasCustomer,
  hasStartsAt,
}: {
  readonly hasCustomer: boolean;
  readonly hasStartsAt: boolean;
}): ManualBookingStep {
  if (!hasCustomer && !hasStartsAt) return "customer";
  return hasCustomer && hasStartsAt ? "customer" : "time";
}

export function nextManualBookingStep(
  step: ManualBookingStep,
  order: ManualBookingOrder = "timeFirst",
): ManualBookingStep {
  const steps = getManualBookingSteps(order);
  const index = steps.indexOf(step);
  return steps[Math.min(index + 1, steps.length - 1)];
}

export function previousManualBookingStep(
  step: ManualBookingStep,
  order: ManualBookingOrder = "timeFirst",
): ManualBookingStep {
  const steps = getManualBookingSteps(order);
  const index = steps.indexOf(step);
  return steps[Math.max(index - 1, 0)];
}

export function manualBookingStepIndex(
  step: ManualBookingStep,
  order: ManualBookingOrder = "timeFirst",
): number {
  return getManualBookingSteps(order).indexOf(step);
}
