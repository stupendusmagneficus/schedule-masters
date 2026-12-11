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
