import assert from "node:assert/strict";
import {
  createPushContent,
  formatPushTime,
  pushEvents,
  pushLocales,
} from "./pushContent.ts";

Deno.test("formats compact local time in the workspace timezone", () => {
  // 2026-12-11 is a Friday; 13:00 UTC is 14:00 in Prague (CET).
  assert.equal(
    formatPushTime("2026-12-11T13:00:00Z", "Europe/Prague", "cz"),
    "pá 11.12, 14:00",
  );
  assert.equal(
    formatPushTime("2026-12-11T13:00:00Z", "Europe/Prague", "ru"),
    "пт 11.12, 14:00",
  );
  assert.equal(
    formatPushTime("2026-12-11T13:00:00Z", "Europe/Prague", "en"),
    "Fri 11.12, 14:00",
  );
});

Deno.test("uses the workspace timezone for the calendar day", () => {
  // 23:30 UTC on Friday is already Saturday 00:30 in Prague.
  assert.equal(
    formatPushTime("2026-12-11T23:30:00Z", "Europe/Prague", "sk"),
    "so 12.12, 00:30",
  );
  assert.equal(
    formatPushTime("2026-12-11T23:30:00Z", "America/New_York", "uk"),
    "пт 11.12, 18:30",
  );
});

Deno.test("falls back to UTC for an unknown timezone", () => {
  assert.equal(
    formatPushTime("2026-12-11T13:00:00Z", "Not/AZone", "en"),
    "Fri 11.12, 13:00",
  );
});

Deno.test("has a title for every locale and event, and a compact body", () => {
  for (const locale of pushLocales) {
    for (const event of pushEvents) {
      const content = createPushContent({
        customerName: "Anna",
        event,
        locale,
        serviceName: "Haircut",
        startsAt: "2026-12-11T13:00:00Z",
        timezone: "Europe/Prague",
      });
      assert.ok(content.title.length > 0);
      assert.match(content.body, /^Anna · Haircut · \S+ 11\.12, 14:00$/u);
    }
  }
});

Deno.test("uses the Russian copy and skips missing parts", () => {
  const content = createPushContent({
    customerName: null,
    event: "new_request",
    locale: "ru",
    serviceName: "Стрижка",
    startsAt: "2026-12-11T13:00:00Z",
    timezone: "Europe/Prague",
  });
  assert.equal(content.title, "Новая заявка");
  assert.equal(content.body, "Стрижка · пт 11.12, 14:00");
});

Deno.test("truncates very long names", () => {
  const content = createPushContent({
    customerName: "A".repeat(200),
    event: "customer_cancelled",
    locale: "en",
    serviceName: "S",
    startsAt: "2026-12-11T13:00:00Z",
    timezone: "UTC",
  });
  assert.ok(content.body.length < 80);
  assert.ok(content.body.includes("…"));
});

Deno.test("says an automatically confirmed booking is confirmed, not a request", () => {
  const input = {
    customerName: "Anna",
    locale: "en" as const,
    serviceName: "Haircut",
    startsAt: "2026-12-11T13:00:00Z",
    timezone: "Europe/Prague",
  };
  assert.equal(
    createPushContent({ ...input, event: "new_confirmed_booking" }).title,
    "New confirmed booking",
  );
  assert.equal(
    createPushContent({ ...input, event: "new_request" }).title,
    "New booking request",
  );
});
