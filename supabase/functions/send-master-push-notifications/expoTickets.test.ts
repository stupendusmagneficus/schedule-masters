import assert from "node:assert/strict";
import { chunk, parseExpoTickets } from "./expoTickets.ts";

Deno.test("counts ok tickets and collects DeviceNotRegistered tokens", () => {
  const summary = parseExpoTickets(
    {
      data: [
        { status: "ok", id: "a" },
        {
          status: "error",
          message: "gone",
          details: { error: "DeviceNotRegistered" },
        },
        { status: "error", details: { error: "MessageRateExceeded" } },
        { status: "error", details: { error: "InvalidCredentials" } },
        { status: "error" },
      ],
    },
    ["t1", "t2", "t3", "t4", "t5"],
  );
  assert.deepEqual(summary, {
    invalidTokens: ["t2"],
    okCount: 1,
    rejectedCount: 2,
    retryableCount: 1,
  });
});

Deno.test("rejects malformed responses", () => {
  assert.equal(parseExpoTickets(null, ["t"]), null);
  assert.equal(parseExpoTickets({}, ["t"]), null);
  assert.equal(parseExpoTickets({ data: [] }, ["t"]), null);
  assert.equal(parseExpoTickets({ data: [{ status: "weird" }] }, ["t"]), null);
  assert.equal(parseExpoTickets({ data: ["x"] }, ["t"]), null);
});

Deno.test("splits items into chunks", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([], 2), []);
});
