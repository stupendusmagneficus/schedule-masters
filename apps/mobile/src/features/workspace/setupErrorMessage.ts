import type { MessageKey } from "@schedule-app/i18n";
import type { SetupValidationError } from "./setupValidation";

type SetupError = { readonly message?: string };

export function getSetupValidationMessageKey(
  error: SetupValidationError,
): MessageKey {
  const messages: Record<SetupValidationError, MessageKey> = {
    required: "workspace.setupRequiredFields",
    slug: "workspace.setupInvalidSlug",
    price: "workspace.priceInvalid",
    duration: "workspace.durationInvalid",
    bookingInterval: "workspace.bookingIntervalInvalid",
    workingDays: "workspace.workingDaysInvalid",
    schedule: "workspace.scheduleInvalid",
  };
  return messages[error];
}

// The stored session still names a user that was deleted on the server.
export function isSetupAccountMissing(error: SetupError): boolean {
  return (error.message ?? "").includes("workspace_members_user_id_fkey");
}

export function getSetupErrorMessageKey(error: SetupError): MessageKey {
  const message = error.message?.toLowerCase() ?? "";

  if (message.includes("workspaces_slug_key") || message.includes("taken")) {
    return "workspace.settingsSlugTaken";
  }
  if (message.includes("slug")) return "workspace.setupInvalidSlug";
  if (message.includes("duration")) return "workspace.durationInvalid";
  if (message.includes("at least one working day")) {
    return "workspace.workingDaysInvalid";
  }
  if (message.includes("working day") || message.includes("working days")) {
    return "workspace.scheduleInvalid";
  }
  if (message.includes("service") || message.includes("price")) {
    return "workspace.setupInvalidService";
  }
  if (message.includes("start") || message.includes("end")) {
    return "workspace.scheduleInvalid";
  }

  return "workspace.setupFailed";
}
