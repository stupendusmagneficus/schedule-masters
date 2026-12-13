import { describe, expect, it } from "vitest";

import {
  scrubBreadcrumb,
  scrubCrashEvent,
  scrubString,
} from "./scrubCrashEvent";

describe("scrubString", () => {
  it("redacts email addresses", () => {
    expect(scrubString("failed for jana.novakova@example.cz today")).toBe(
      "failed for [email] today",
    );
  });

  it.each([
    "+420 777 123 456",
    "+420777123456",
    "777 123 456",
    "777-123-456",
    "777123456",
  ])("redacts the phone number %s", (phone) => {
    expect(scrubString(`call ${phone} now`)).toBe("call [phone] now");
  });

  it("keeps ordinary numbers, timestamps and versions", () => {
    const text =
      "line 120:15 at 2026-12-13T10:00:00Z build 57.0.24 ts 1765620000000";
    expect(scrubString(text)).toBe(text);
  });
});

describe("scrubCrashEvent", () => {
  it("drops identity and network payloads and scrubs nested strings", () => {
    const event = {
      contexts: { device: { name: "Jana's iPhone", model: "iPhone15,2" } },
      exception: {
        values: [{ value: "No slot for petr@example.com (+420 777 123 456)" }],
      },
      request: {
        cookies: { a: "b" },
        data: { name: "Jana" },
        headers: { authorization: "x" },
        query_string: "email=a@b.cz",
        url: "https://example.com/book",
      },
      server_name: "jana-phone",
      user: { email: "jana@example.cz", id: "u1" },
    };

    const result = scrubCrashEvent(event);

    expect(result.user).toBeUndefined();
    expect(result.server_name).toBeUndefined();
    expect(result.request).toEqual({ url: "https://example.com/book" });
    expect(result.contexts.device).toEqual({ model: "iPhone15,2" });
    expect(result.exception.values[0]?.value).toBe(
      "No slot for [email] ([phone])",
    );
  });

  it("handles events without optional sections", () => {
    expect(scrubCrashEvent({ message: "boom" })).toEqual({ message: "boom" });
  });
});

describe("scrubBreadcrumb", () => {
  it("drops console breadcrumbs", () => {
    expect(scrubBreadcrumb({ category: "console", message: "x" })).toBeNull();
  });

  it("scrubs other breadcrumbs", () => {
    expect(
      scrubBreadcrumb({ category: "ui.click", message: "tap a@b.cz" }),
    ).toEqual({ category: "ui.click", message: "tap [email]" });
  });

  it("drops touch breadcrumbs, whose labels can contain client names", () => {
    expect(
      scrubBreadcrumb({ category: "touch", message: "Anna Nováková, 10:00" }),
    ).toBeNull();
    expect(scrubBreadcrumb({ category: "ui.touch" })).toBeNull();
  });
});
