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
      if (
        event === "morning_summary" ||
        event === "close_day" ||
        event === "unclosed_reminder"
      ) {
        continue;
      }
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

const day = {
  customerName: "Anna",
  serviceName: "Haircut",
  startsAt: "2026-12-14T06:00:00Z",
  timezone: "Europe/Prague",
} as const;

Deno.test("morning summary: count and first time, no client names", () => {
  const bodies = {
    en: "Today 4 appointments · first at 9:00",
    cz: "Dnes 4 rezervace · první v 9:00",
    sk: "Dnes 4 rezervácie · prvá o 9:00",
    ru: "Сегодня 4 записи · первая в 9:00",
    uk: "Сьогодні 4 записи · перший о 9:00",
  } as const;
  for (const locale of pushLocales) {
    const content = createPushContent({
      ...day,
      confirmedCount: 4,
      event: "morning_summary",
      firstStartsAt: "2026-12-14T08:00:00Z",
      locale,
    });
    assert.equal(content.body, bodies[locale]);
    assert.ok(!content.body.includes("Anna"));
    assert.ok(content.title.length > 0);
  }
  assert.equal(
    createPushContent({
      ...day,
      confirmedCount: 4,
      event: "morning_summary",
      firstStartsAt: "2026-12-14T08:00:00Z",
      locale: "ru",
    }).title,
    "Утренняя сводка",
  );
});

Deno.test("morning summary: plural forms, pending requests, no confirmed", () => {
  const body = (locale: "ru" | "cz" | "en", confirmedCount: number) =>
    createPushContent({
      ...day,
      confirmedCount,
      event: "morning_summary",
      firstStartsAt: "2026-12-14T08:30:00Z",
      locale,
    }).body;
  assert.equal(body("ru", 1), "Сегодня 1 запись · первая в 9:30");
  assert.equal(body("ru", 11), "Сегодня 11 записей · первая в 9:30");
  assert.equal(body("ru", 22), "Сегодня 22 записи · первая в 9:30");
  assert.equal(body("cz", 5), "Dnes 5 rezervací · první v 9:30");
  assert.equal(body("en", 1), "Today 1 appointment · first at 9:30");
  assert.equal(
    createPushContent({
      ...day,
      confirmedCount: 0,
      event: "morning_summary",
      locale: "en",
      pendingCount: 2,
    }).body,
    "No appointments today · requests waiting: 2",
  );
  assert.equal(
    createPushContent({
      ...day,
      confirmedCount: 2,
      event: "morning_summary",
      firstStartsAt: "2026-12-14T08:00:00Z",
      locale: "en",
      pendingCount: 1,
    }).body,
    "Today 2 appointments · first at 9:00 · requests waiting: 1",
  );
});

Deno.test("close-day: unclosed visit count in every locale", () => {
  const bodies = {
    en: "3 visits without a status",
    cz: "3 návštěvy bez označení",
    sk: "3 návštevy bez označenia",
    ru: "3 визита без отметки",
    uk: "3 візити без позначки",
  } as const;
  for (const locale of pushLocales) {
    const content = createPushContent({
      ...day,
      event: "close_day",
      locale,
      unclosedCount: 3,
    });
    assert.equal(content.body, bodies[locale]);
    assert.ok(content.title.length > 0);
  }
  assert.equal(
    createPushContent({
      ...day,
      event: "close_day",
      locale: "ru",
      unclosedCount: 3,
    }).title,
    "Закройте день",
  );
  assert.equal(
    createPushContent({
      ...day,
      event: "close_day",
      locale: "ru",
      unclosedCount: 5,
    }).body,
    "5 визитов без отметки",
  );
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

Deno.test("unclosed reminder: count of past visits and the oldest date", () => {
  const bodies = {
    en: "4 visits from past days without a status · since 9.12",
    cz: "4 návštěvy z minulých dnů bez označení · od 9.12",
    sk: "4 návštevy z minulých dní bez označenia · od 9.12",
    ru: "4 визита с прошлых дней без отметки · с 9.12",
    uk: "4 візити з минулих днів без позначки · з 9.12",
  } as const;
  for (const locale of pushLocales) {
    const content = createPushContent({
      ...day,
      event: "unclosed_reminder",
      locale,
      oldestDate: "2026-12-09",
      unclosedCount: 4,
    });
    assert.equal(content.body, bodies[locale]);
    assert.ok(!content.body.includes("Anna"));
  }
  const ru = createPushContent({
    ...day,
    event: "unclosed_reminder",
    locale: "ru",
    oldestDate: null,
    unclosedCount: 1,
  });
  assert.equal(ru.title, "Незакрытые визиты");
  assert.equal(ru.body, "1 визит с прошлых дней без отметки");
});
