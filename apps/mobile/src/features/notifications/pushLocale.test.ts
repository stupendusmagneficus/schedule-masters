import { describe, expect, it, vi } from "vitest";
import { syncPushLocale } from "./pushLocale";

function client(result: { error: unknown } | Error = { error: null }) {
  const updateUser = vi.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  return { auth: { updateUser } };
}

describe("syncPushLocale", () => {
  it("does nothing when the account already has the app language", async () => {
    const fake = client();
    expect(
      await syncPushLocale(fake, { user_metadata: { locale: "ru" } }, "ru"),
    ).toBe(false);
    expect(fake.auth.updateUser).not.toHaveBeenCalled();
  });

  it("stores the app language on the account when it differs", async () => {
    const fake = client();
    expect(
      await syncPushLocale(fake, { user_metadata: { locale: "en" } }, "cz"),
    ).toBe(true);
    expect(fake.auth.updateUser).toHaveBeenCalledWith({
      data: { locale: "cz" },
    });
  });

  it("handles accounts without metadata and never throws", async () => {
    expect(await syncPushLocale(client(), {}, "uk")).toBe(true);
    expect(
      await syncPushLocale(client({ error: new Error("x") }), {}, "uk"),
    ).toBe(false);
    expect(await syncPushLocale(client(new Error("offline")), {}, "uk")).toBe(
      false,
    );
  });
});
