import type { PushPermissionStatus } from "../notifications/masterPushState";

export type FirstStepId =
  | "shareLink"
  | "services"
  | "publicPage"
  | "notifications";

export type FirstStep = {
  readonly id: FirstStepId;
  readonly done: boolean;
};

export type FirstStepsInput = {
  readonly hasSharedLink: boolean;
  readonly serviceCount: number;
  readonly publicAddress: string | null;
  readonly pushStatus: PushPermissionStatus;
};

/**
 * The few things a new master does in the first days so clients can book.
 * Notifications are left out where the device cannot receive pushes (web).
 */
export function getFirstSteps(input: FirstStepsInput): readonly FirstStep[] {
  const steps: FirstStep[] = [
    { id: "shareLink", done: input.hasSharedLink },
    { id: "services", done: input.serviceCount > 1 },
    { id: "publicPage", done: Boolean(input.publicAddress?.trim()) },
  ];
  if (input.pushStatus !== "unavailable") {
    steps.push({ id: "notifications", done: input.pushStatus === "granted" });
  }
  return steps;
}

export function shouldShowFirstSteps(
  steps: readonly FirstStep[],
  dismissed: boolean,
): boolean {
  return !dismissed && steps.some((step) => !step.done);
}

const pushPrimerPauseMs = 7 * 24 * 60 * 60 * 1000;

/**
 * Our own explanation comes before the one-time iOS permission prompt, so a
 * master knows why to allow it. After "Not now" it waits a week.
 */
export function shouldShowPushPrimer(
  status: PushPermissionStatus,
  dismissedAt: string | null,
  now: Date,
): boolean {
  if (status !== "undetermined") return false;
  if (!dismissedAt) return true;
  const dismissed = new Date(dismissedAt).getTime();
  return (
    Number.isNaN(dismissed) || now.getTime() - dismissed >= pushPrimerPauseMs
  );
}
