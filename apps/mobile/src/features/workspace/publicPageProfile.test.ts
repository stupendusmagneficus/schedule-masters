import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import type { Workspace } from "../../types";
import {
  createPublicPageDraft,
  normalizeInstagramHandle,
  type PublicPageDraft,
  savePublicPage,
  summarizePublicPage,
  validatePublicPage,
} from "./publicPageProfile";

const draft: PublicPageDraft = {
  about: "Nails since 2015.",
  address: "Vodičkova 12, Praha 1",
  cancellationPolicy: "Free cancellation up to 24 hours before.",
  instagram: "@Anna.Nails",
};

const workspace: Workspace = {
  availabilityRules: [],
  bookingIntervalMinutes: 30,
  id: "workspace-1",
  name: "Anna Nails",
  publicAbout: null,
  publicAddress: null,
  publicBookingAutoConfirm: false,
  publicBookingMinNoticeMinutes: 0,
  publicCancellationPolicy: null,
  publicInstagram: null,
  slug: "anna-nails",
  timezone: "Europe/Prague",
};

describe("normalizeInstagramHandle", () => {
  it("accepts handles and pasted profile links", () => {
    expect(normalizeInstagramHandle(" @Anna.Nails ")).toBe("anna.nails");
    expect(
      normalizeInstagramHandle("https://www.instagram.com/Anna.Nails/?hl=en"),
    ).toBe("anna.nails");
    expect(normalizeInstagramHandle("instagram.com/@anna_nails#top")).toBe(
      "anna_nails",
    );
    expect(normalizeInstagramHandle("")).toBe("");
  });
});

describe("validatePublicPage", () => {
  it("accepts a complete and an empty profile", () => {
    expect(validatePublicPage(draft)).toBeNull();
    expect(
      validatePublicPage({
        about: "",
        address: "",
        cancellationPolicy: "",
        instagram: "",
      }),
    ).toBeNull();
  });

  it("rejects invalid handles", () => {
    for (const instagram of ["not a handle", ".dot", "dot.", "x".repeat(31)]) {
      expect(validatePublicPage({ ...draft, instagram })).toBe("instagram");
    }
  });

  it("rejects too long or multi-line values", () => {
    expect(validatePublicPage({ ...draft, address: "x".repeat(201) })).toBe(
      "tooLong",
    );
    expect(validatePublicPage({ ...draft, address: "a\nb" })).toBe("tooLong");
    expect(validatePublicPage({ ...draft, about: "x".repeat(301) })).toBe(
      "tooLong",
    );
    expect(
      validatePublicPage({ ...draft, cancellationPolicy: "x".repeat(301) }),
    ).toBe("tooLong");
    expect(validatePublicPage({ ...draft, about: "x".repeat(300) })).toBeNull();
  });
});

describe("public page draft and summary", () => {
  it("starts empty for an unset profile and mirrors a stored one", () => {
    expect(createPublicPageDraft(workspace)).toEqual({
      about: "",
      address: "",
      cancellationPolicy: "",
      instagram: "",
    });
    expect(
      createPublicPageDraft({ ...workspace, publicInstagram: "anna" })
        .instagram,
    ).toBe("anna");
  });

  it("summarizes with the address, then the handle", () => {
    expect(summarizePublicPage(workspace)).toBe("");
    expect(summarizePublicPage({ ...workspace, publicInstagram: "anna" })).toBe(
      "@anna",
    );
    expect(
      summarizePublicPage({
        ...workspace,
        publicAddress: "Praha",
        publicInstagram: "anna",
      }),
    ).toBe("Praha");
  });
});

describe("savePublicPage", () => {
  it("sends normalized values to the RPC", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await savePublicPage(client, "workspace-1", {
      ...draft,
      about: "  Hello  ",
      instagram: "https://instagram.com/Anna.Nails/",
    });

    expect(rpc).toHaveBeenCalledWith("update_master_public_profile", {
      p_about: "Hello",
      p_address: "Vodičkova 12, Praha 1",
      p_cancellation_policy: "Free cancellation up to 24 hours before.",
      p_instagram_handle: "anna.nails",
      p_workspace_id: "workspace-1",
    });
  });

  it("throws the server error", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ error: { message: "Workspace access denied" } });
    const client = { rpc } as unknown as SupabaseClient<Database>;
    await expect(savePublicPage(client, "w", draft)).rejects.toThrow(
      "Workspace access denied",
    );
  });
});
