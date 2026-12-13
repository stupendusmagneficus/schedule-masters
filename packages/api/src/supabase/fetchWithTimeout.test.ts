import { afterEach, describe, expect, it, vi } from "vitest";
import { createFetchWithTimeout } from "./fetchWithTimeout";

function hangingFetch(): typeof fetch {
  return (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new Error("aborted")),
      );
    });
}

describe("createFetchWithTimeout", () => {
  afterEach(() => vi.useRealTimers());

  it("fails a request that never answers", async () => {
    vi.useFakeTimers();
    const request = createFetchWithTimeout(20_000, hangingFetch())("https://x");
    const assertion = expect(request).rejects.toThrow("aborted");
    await vi.advanceTimersByTimeAsync(20_000);
    await assertion;
  });

  it("passes a quick response through", async () => {
    const response = new Response("ok");
    const result = await createFetchWithTimeout(
      20_000,
      async () => response,
    )("https://x");
    expect(result).toBe(response);
  });

  it("keeps the caller's abort signal working", async () => {
    const caller = new AbortController();
    const request = createFetchWithTimeout(20_000, hangingFetch())(
      "https://x",
      { signal: caller.signal },
    );
    caller.abort();
    await expect(request).rejects.toThrow("aborted");
  });
});
