import { describe, expect, it } from "vitest";
import { buildCalendarFile, buildMapsUrl } from "./calendarFile";

const event = {
  id: "b7c1",
  startsAt: "2026-12-14T09:30:00.000Z",
  endsAt: "2026-12-14T10:30:00.000Z",
  title: "Manikúra, gel; Anna",
  location: "Vinohradská 12, Praha",
  description: "Line one\nLine two",
};

describe("buildCalendarFile", () => {
  it("builds one event with UTC times, escaped text and a reminder", () => {
    const file = buildCalendarFile(event, new Date("2026-12-13T20:00:00Z"));
    const lines = file.split("\r\n");
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("UID:b7c1@chvilio.app");
    expect(lines).toContain("DTSTAMP:20261213T200000Z");
    expect(lines).toContain("DTSTART:20261214T093000Z");
    expect(lines).toContain("DTEND:20261214T103000Z");
    expect(lines).toContain("SUMMARY:Manikúra\\, gel\\; Anna");
    expect(lines).toContain("LOCATION:Vinohradská 12\\, Praha");
    expect(lines).toContain("DESCRIPTION:Line one\\nLine two");
    expect(lines).toContain("TRIGGER:-PT2H");
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("leaves out an empty location and folds long lines", () => {
    const file = buildCalendarFile({
      ...event,
      location: null,
      title: "Ž".repeat(60),
    });
    expect(file).not.toContain("LOCATION:");
    const encoder = new TextEncoder();
    for (const line of file.split("\r\n")) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(file.replace(/\r\n /g, "")).toContain(`SUMMARY:${"Ž".repeat(60)}`);
  });
});

describe("buildMapsUrl", () => {
  it("encodes the address as a maps search", () => {
    expect(buildMapsUrl(" Vinohradská 12, Praha ")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Vinohradsk%C3%A1%2012%2C%20Praha",
    );
  });
});
