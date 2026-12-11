import { describe, expect, it, vi } from "vitest";

import { registerMasterPushDevice, unregisterMasterPushDevice } from "./index";
import type { SupabaseDatabaseClient } from "./supabase/client";

function clientWith(rpc: ReturnType<typeof vi.fn>) {
  return { rpc } as unknown as SupabaseDatabaseClient;
}

describe("registerMasterPushDevice", () => {
  it("calls the RPC with the token, platform and app version", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });

    await registerMasterPushDevice(clientWith(rpc), {
      token: "ExponentPushToken[abcdefghij]",
      platform: "ios",
      appVersion: "1.2.3",
    });

    expect(rpc).toHaveBeenCalledWith("register_master_push_device", {
      p_token: "ExponentPushToken[abcdefghij]",
      p_platform: "ios",
      p_app_version: "1.2.3",
    });
  });

  it("omits the app version when it is not provided", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });

    await registerMasterPushDevice(clientWith(rpc), {
      token: "ExponentPushToken[abcdefghij]",
      platform: "android",
    });

    expect(rpc).toHaveBeenCalledWith("register_master_push_device", {
      p_token: "ExponentPushToken[abcdefghij]",
      p_platform: "android",
      p_app_version: undefined,
    });
  });

  it("throws the database error", async () => {
    const error = new Error("Invalid push token");
    const rpc = vi.fn().mockResolvedValue({ error });

    await expect(
      registerMasterPushDevice(clientWith(rpc), {
        token: "bad",
        platform: "ios",
      }),
    ).rejects.toBe(error);
  });
});

describe("unregisterMasterPushDevice", () => {
  it("calls the RPC with the token", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });

    await unregisterMasterPushDevice(
      clientWith(rpc),
      "ExponentPushToken[abcdefghij]",
    );

    expect(rpc).toHaveBeenCalledWith("unregister_master_push_device", {
      p_token: "ExponentPushToken[abcdefghij]",
    });
  });

  it("throws the database error", async () => {
    const error = new Error("Authentication required");
    const rpc = vi.fn().mockResolvedValue({ error });

    await expect(unregisterMasterPushDevice(clientWith(rpc), "x")).rejects.toBe(
      error,
    );
  });
});
