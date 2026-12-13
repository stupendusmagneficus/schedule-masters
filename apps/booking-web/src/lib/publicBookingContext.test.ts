import { describe, expect, it, vi } from "vitest";
import { fetchPublicBookingContext } from "./publicBookingContext";

const environment = {
  publishableKey: "anon-key",
  url: "https://project.supabase.test",
};
const context = {
  services: [],
  workspace: {
    id: "w1",
    name: "Anna Nails",
    slug: "anna-nails",
    timezone: "Europe/Prague",
  },
};

describe("fetchPublicBookingContext", () => {
  it("calls the public RPC with the anon key and parses the context", async () => {
    const fetcher = vi.fn(async () => Response.json(context));
    const result = await fetchPublicBookingContext(
      "Anna-Nails",
      environment,
      fetcher as unknown as typeof fetch,
    );
    expect(result).toMatchObject({
      context: { workspace: { name: "Anna Nails", address: null } },
      kind: "found",
    });
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://project.supabase.test/rest/v1/rpc/get_public_booking_context",
    );
    expect(JSON.parse(String(init.body))).toEqual({ p_slug: "anna-nails" });
    expect(init.headers).toMatchObject({
      apikey: "anon-key",
      authorization: "Bearer anon-key",
    });
  });

  it("reports an unknown workspace as missing", async () => {
    const fetcher = vi.fn(async () => Response.json(null));
    expect(
      await fetchPublicBookingContext(
        "nobody",
        environment,
        fetcher as unknown as typeof fetch,
      ),
    ).toEqual({ kind: "missing" });
  });

  it("does not call the backend for impossible slugs", async () => {
    const fetcher = vi.fn();
    for (const slug of [
      "",
      "a/b",
      "%E0%A4%A",
      "x y",
      "-bad",
      "a".repeat(101),
    ]) {
      expect(
        await fetchPublicBookingContext(
          slug,
          environment,
          fetcher as unknown as typeof fetch,
        ),
      ).toEqual({ kind: "missing" });
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("falls back to the browser when the backend is unreachable or unconfigured", async () => {
    const failing = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(
      await fetchPublicBookingContext(
        "anna",
        environment,
        failing as unknown as typeof fetch,
      ),
    ).toEqual({ kind: "unavailable" });
    const serverError = vi.fn(async () => new Response("x", { status: 503 }));
    expect(
      await fetchPublicBookingContext(
        "anna",
        environment,
        serverError as unknown as typeof fetch,
      ),
    ).toEqual({ kind: "unavailable" });
    expect(
      await fetchPublicBookingContext(
        "anna",
        {},
        failing as unknown as typeof fetch,
      ),
    ).toEqual({ kind: "unavailable" });
  });

  it("treats a malformed response as unavailable instead of crashing", async () => {
    const fetcher = vi.fn(async () => Response.json({ workspace: 1 }));
    expect(
      await fetchPublicBookingContext(
        "anna",
        environment,
        fetcher as unknown as typeof fetch,
      ),
    ).toEqual({ kind: "unavailable" });
  });
});
