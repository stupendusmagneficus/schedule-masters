import { describe, expect, it, vi } from "vitest";

import {
  getMasterPushPreferences,
  registerMasterPushDevice,
  setMasterPushPreferences,
  unregisterMasterPushDevice,
} from "./index";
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

describe("master push preferences", () => {
  it("reads the switches and defaults to on", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({
        data: { morningSummary: false, closeDay: true },
        error: null,
      })
      .mockResolvedValueOnce({ data: null, error: null });
    expect(await getMasterPushPreferences(clientWith(rpc), "w1")).toEqual({
      morningSummary: false,
      closeDay: true,
    });
    expect(rpc).toHaveBeenCalledWith("get_master_push_preferences", {
      p_workspace_id: "w1",
    });
    expect(await getMasterPushPreferences(clientWith(rpc), "w1")).toEqual({
      morningSummary: true,
      closeDay: true,
    });
  });

  it("sends only the changed switch and throws database errors", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { morningSummary: true, closeDay: false },
      error: null,
    });
    await setMasterPushPreferences(clientWith(rpc), "w1", { closeDay: false });
    expect(rpc).toHaveBeenCalledWith("set_master_push_preferences", {
      p_workspace_id: "w1",
      p_morning_summary: undefined,
      p_close_day: false,
    });
    const error = new Error("denied");
    const failing = vi.fn().mockResolvedValue({ data: null, error });
    await expect(
      setMasterPushPreferences(clientWith(failing), "w1", {}),
    ).rejects.toBe(error);
  });
});
