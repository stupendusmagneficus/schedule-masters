import { describe, expect, it } from "vitest";
import { buildInstagramUrl, buildMapsUrl } from "./publicProfileLinks";

describe("buildMapsUrl", () => {
  it("encodes the address as a maps search query", () => {
    expect(buildMapsUrl("Vodičkova 12, Praha 1")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Vodi%C4%8Dkova+12%2C+Praha+1",
    );
  });

  it("cannot be used to inject extra parameters or paths", () => {
    const url = new URL(buildMapsUrl("a&b=c#x/../y"));
    expect(url.origin).toBe("https://www.google.com");
    expect(url.pathname).toBe("/maps/search/");
    expect(url.searchParams.get("query")).toBe("a&b=c#x/../y");
    expect([...url.searchParams.keys()]).toEqual(["api", "query"]);
  });
});

describe("buildInstagramUrl", () => {
  it("links a valid handle, with or without @", () => {
    expect(buildInstagramUrl("anna.nails_")).toBe(
      "https://www.instagram.com/anna.nails_/",
    );
    expect(buildInstagramUrl("@Anna")).toBe("https://www.instagram.com/anna/");
  });

  it("refuses anything that is not a plain handle", () => {
    for (const value of ["", "a b", "a/b", "javascript:alert(1)", ".x", "x."]) {
      expect(buildInstagramUrl(value), value).toBeNull();
    }
  });
});
