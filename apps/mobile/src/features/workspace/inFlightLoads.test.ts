import { describe, expect, it, vi } from "vitest";
import { createInFlightLoads } from "./inFlightLoads";

describe("createInFlightLoads", () => {
  it("shares one request between concurrent callers of the same key", async () => {
    const loads = createInFlightLoads();
    const load = vi.fn(async () => "rows");
    const [first, second] = await Promise.all([
      loads.run("a", load),
      loads.run("a", load),
    ]);
    expect([first, second]).toEqual(["rows", "rows"]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("starts a new request after the previous one settled", async () => {
    const loads = createInFlightLoads();
    const load = vi.fn(async () => "rows");
    await loads.run("a", load);
    await loads.run("a", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps different keys independent and forgets failures", async () => {
    const loads = createInFlightLoads();
    await expect(
      loads.run("a", async () => Promise.reject(new Error("x"))),
    ).rejects.toThrow("x");
    const load = vi.fn(async () => 1);
    await Promise.all([loads.run("a", load), loads.run("b", load)]);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("fresh requests do not join an older in-flight load", async () => {
    const loads = createInFlightLoads();
    let resolveOld: (value: string) => void = () => {};
    const old = loads.run(
      "a",
      () => new Promise<string>((r) => (resolveOld = r)),
    );
    const next = loads.run("a", async () => "new", { fresh: true });
    await expect(next).resolves.toBe("new");
    resolveOld("old");
    await old;
    const joined = vi.fn(async () => "x");
    await loads.run("a", joined);
    expect(joined).toHaveBeenCalledTimes(1);
  });
});
