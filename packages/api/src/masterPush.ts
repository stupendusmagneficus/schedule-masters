import type { SupabaseDatabaseClient } from "./supabase/client";

export type MasterPushPlatform = "ios" | "android";

export type RegisterMasterPushDeviceInput = {
  readonly appVersion?: string | null;
  readonly platform: MasterPushPlatform;
  readonly token: string;
};

/**
 * Stores (or re-assigns to the signed-in user) an Expo push token. Safe to
 * call on every app start; throws the database error when the call fails.
 */
export async function registerMasterPushDevice(
  client: SupabaseDatabaseClient,
  { token, platform, appVersion }: RegisterMasterPushDeviceInput,
): Promise<void> {
  const { error } = await client.rpc("register_master_push_device", {
    p_token: token,
    p_platform: platform,
    p_app_version: appVersion ?? undefined,
  });
  if (error) throw error;
}

/** Removes the signed-in user's push token, for example on sign-out. */
export async function unregisterMasterPushDevice(
  client: SupabaseDatabaseClient,
  token: string,
): Promise<void> {
  const { error } = await client.rpc("unregister_master_push_device", {
    p_token: token,
  });
  if (error) throw error;
}

export type MasterPushPreferences = {
  readonly closeDay: boolean;
  readonly morningSummary: boolean;
};

function parsePreferences(value: unknown): MasterPushPreferences {
  const data = (value ?? {}) as Record<string, unknown>;
  return {
    closeDay: data.closeDay !== false,
    morningSummary: data.morningSummary !== false,
  };
}

/** The signed-in master's switches for the two day pushes (default: both on). */
export async function getMasterPushPreferences(
  client: SupabaseDatabaseClient,
  workspaceId: string,
): Promise<MasterPushPreferences> {
  const { data, error } = await client.rpc("get_master_push_preferences", {
    p_workspace_id: workspaceId,
  });
  if (error) throw error;
  return parsePreferences(data);
}

/** Changes only the switches that are given; returns the stored values. */
export async function setMasterPushPreferences(
  client: SupabaseDatabaseClient,
  workspaceId: string,
  changes: Partial<MasterPushPreferences>,
): Promise<MasterPushPreferences> {
  const { data, error } = await client.rpc("set_master_push_preferences", {
    p_workspace_id: workspaceId,
    p_morning_summary: changes.morningSummary,
    p_close_day: changes.closeDay,
  });
  if (error) throw error;
  return parsePreferences(data);
}
