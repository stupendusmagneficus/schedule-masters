import { afterEach, describe, expect, it, vi } from "vitest";

const unregister = vi.fn();
vi.mock("@schedule-app/api", () => ({
  registerMasterPushDevice: vi.fn(),
  unregisterMasterPushDevice: (...args: unknown[]) => unregister(...args),
}));
vi.mock("expo-constants", () => ({ default: { expoConfig: {} } }));
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
vi.mock("../../lib/pushNotifications", () => ({
  getExpoPushToken: async () => "ExponentPushToken[abc]",
}));

import { registerMasterPushDevice } from "@schedule-app/api";
import { registerThisDevice, unregisterThisDevice } from "./masterPush";

const client = {} as never;

afterEach(() => vi.clearAllMocks());

describe("master push device", () => {
  it("does nothing on sign-out before a token was registered", async () => {
    await unregisterThisDevice(client);
    expect(unregister).not.toHaveBeenCalled();
  });

  it("registers the token and removes it on sign-out", async () => {
    await registerThisDevice(client);
    expect(registerMasterPushDevice).toHaveBeenCalledWith(
      client,
      expect.objectContaining({
        platform: "ios",
        token: "ExponentPushToken[abc]",
      }),
    );
    unregister.mockResolvedValue(undefined);
    await unregisterThisDevice(client);
    expect(unregister).toHaveBeenCalledWith(client, "ExponentPushToken[abc]");
  });

  it("never blocks sign-out on a hanging or failing request", async () => {
    await registerThisDevice(client);
    unregister.mockReturnValue(new Promise(() => undefined));
    await expect(unregisterThisDevice(client, 10)).resolves.toBeUndefined();

    await registerThisDevice(client);
    unregister.mockRejectedValue(new Error("offline"));
    await expect(unregisterThisDevice(client, 10)).resolves.toBeUndefined();
  });
});
