import { platformStorage } from "../../lib/platformStorage";

export type FirstStepsState = {
  readonly dismissed: boolean;
  readonly hasSharedLink: boolean;
  /** When the master answered "Not now" to the notifications explanation. */
  readonly pushPrimerDismissedAt: string | null;
};

const emptyState: FirstStepsState = {
  dismissed: false,
  hasSharedLink: false,
  pushPrimerDismissedAt: null,
};

type Storage = {
  readonly getItem: (key: string) => string | null | Promise<string | null>;
  readonly setItem: (key: string, value: string) => void | Promise<void>;
};

export const firstStepsStorageKey = (workspaceId: string) =>
  `schedule-masters.first-steps.${workspaceId}`;

export async function loadFirstStepsState(
  workspaceId: string,
  storage: Storage = platformStorage,
): Promise<FirstStepsState> {
  try {
    const raw = await storage.getItem(firstStepsStorageKey(workspaceId));
    if (!raw) return emptyState;
    const parsed = JSON.parse(raw) as Partial<FirstStepsState>;
    return {
      dismissed: parsed.dismissed === true,
      hasSharedLink: parsed.hasSharedLink === true,
      pushPrimerDismissedAt:
        typeof parsed.pushPrimerDismissedAt === "string"
          ? parsed.pushPrimerDismissedAt
          : null,
    };
  } catch {
    return emptyState;
  }
}

export async function saveFirstStepsState(
  workspaceId: string,
  state: FirstStepsState,
  storage: Storage = platformStorage,
): Promise<void> {
  try {
    await storage.setItem(
      firstStepsStorageKey(workspaceId),
      JSON.stringify(state),
    );
  } catch {
    // The checklist is a hint; losing its state only shows it again.
  }
}
