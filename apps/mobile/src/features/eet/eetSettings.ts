import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

type EetClient = SupabaseClient<Database>;

export type EetEnvironment = Database["public"]["Enums"]["eet_environment"];

export type EetSettings = {
  readonly enabled: boolean;
  readonly environment: EetEnvironment;
  readonly eic: string;
  readonly unitId: number;
  readonly registerId: string;
  readonly hasCertificate: boolean;
  readonly certificateEic: string | null;
  readonly certificateNotAfter: string | null;
};

export type EetSettingsDraft = {
  readonly eic: string;
  readonly unitId: string;
  readonly enabled: boolean;
  readonly environment: EetEnvironment;
};

export type EetDraftError = "eic" | "unitId";

export type EetSaveError =
  | "certificateRequired"
  | "certificateMismatch"
  | "certificateExpired"
  | "failed";

export type EetUploadError =
  | "wrongFileOrPassword"
  | "certificateExpired"
  | "settingsRequired"
  | "failed";

export function createEetDraft(settings: EetSettings | null): EetSettingsDraft {
  return {
    eic: settings?.eic ?? "CZ",
    enabled: settings?.enabled ?? false,
    environment: settings?.environment ?? "production",
    unitId: settings ? String(settings.unitId) : "",
  };
}

export function normalizeEic(value: string): string {
  return value.replace(/\s+/gu, "").toUpperCase();
}

export function validateEetDraft(
  draft: EetSettingsDraft,
): EetDraftError | null {
  if (!/^CZ[0-9]{8,10}$/u.test(normalizeEic(draft.eic))) return "eic";
  const unitId = Number(draft.unitId.trim());
  if (!/^\d{1,9}$/u.test(draft.unitId.trim()) || unitId < 1) return "unitId";
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseEetSettings(value: unknown): EetSettings | null {
  if (value === null) return null;
  if (
    !isRecord(value) ||
    typeof value.enabled !== "boolean" ||
    (value.environment !== "playground" &&
      value.environment !== "production") ||
    typeof value.eic !== "string" ||
    typeof value.unitId !== "number" ||
    typeof value.registerId !== "string" ||
    typeof value.hasCertificate !== "boolean"
  ) {
    throw new Error("EET settings response is invalid");
  }
  return {
    certificateEic:
      typeof value.certificateEic === "string" ? value.certificateEic : null,
    certificateNotAfter:
      typeof value.certificateNotAfter === "string"
        ? value.certificateNotAfter
        : null,
    eic: value.eic,
    enabled: value.enabled,
    environment: value.environment,
    hasCertificate: value.hasCertificate,
    registerId: value.registerId,
    unitId: value.unitId,
  };
}

export async function getEetSettings(
  client: EetClient,
  workspaceId: string,
): Promise<EetSettings | null> {
  const { data, error } = await client.rpc("get_master_eet_settings", {
    p_workspace_id: workspaceId,
  });
  if (error) throw new Error(error.message);
  return parseEetSettings(data);
}

export function toEetSaveError(message: string): EetSaveError {
  if (message.includes("certificate is required")) return "certificateRequired";
  if (message.includes("another taxpayer")) return "certificateMismatch";
  if (message.includes("has expired")) return "certificateExpired";
  return "failed";
}

export async function saveEetSettings(
  client: EetClient,
  workspaceId: string,
  draft: EetSettingsDraft,
): Promise<{ settings: EetSettings } | { error: EetSaveError }> {
  const { data, error } = await client.rpc("save_master_eet_settings", {
    p_eic: normalizeEic(draft.eic),
    p_enabled: draft.enabled,
    p_environment: draft.environment,
    p_unit_id: Number(draft.unitId.trim()),
    p_workspace_id: workspaceId,
  });
  if (error) return { error: toEetSaveError(error.message) };
  const settings = parseEetSettings(data);
  return settings ? { settings } : { error: "failed" };
}

const uploadErrors: Record<string, EetUploadError> = {
  certificate_expired: "certificateExpired",
  settings_required: "settingsRequired",
  wrong_file_or_password: "wrongFileOrPassword",
};

/** Reads a picked file (native file:// or web blob: URI) as base64. */
export async function readFileAsBase64(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("File could not be read"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl.indexOf(",");
  if (comma < 0) throw new Error("File could not be read");
  return dataUrl.slice(comma + 1);
}

export async function uploadEetCertificate(
  client: EetClient,
  workspaceId: string,
  p12Base64: string,
  password: string,
): Promise<{ eic: string; notAfter: string } | { error: EetUploadError }> {
  const { data, error } = await client.functions.invoke("eet-certificate", {
    body: { p12: p12Base64, password, workspaceId },
  });
  if (error) {
    let code: unknown = null;
    const context = (error as { context?: unknown }).context;
    if (context instanceof Response) {
      try {
        code = ((await context.json()) as { error?: unknown }).error;
      } catch {
        code = null;
      }
    }
    return {
      error: (typeof code === "string" && uploadErrors[code]) || "failed",
    };
  }
  if (
    !isRecord(data) ||
    typeof data.eic !== "string" ||
    typeof data.notAfter !== "string"
  ) {
    return { error: "failed" };
  }
  return { eic: data.eic, notAfter: data.notAfter };
}
