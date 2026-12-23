import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  customerNoteMaxLength,
  toCustomerNote,
  updateCustomerNote,
} from "./customerNote";

function createClient(result: {
  data: { id: string }[] | null;
  error: { message: string } | null;
}) {
  const query = {
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    select: vi.fn().mockResolvedValue(result),
    update: vi.fn().mockReturnThis(),
  };
  const client = {
    from: vi.fn().mockReturnValue(query),
  } as unknown as SupabaseClient<Database>;
  return { client, query };
}

describe("toCustomerNote", () => {
  it("trims the edges, keeps line breaks and clears an empty note", () => {
    expect(toCustomerNote("  Allergy: latex\nLikes tea  ")).toBe(
      "Allergy: latex\nLikes tea",
    );
    expect(toCustomerNote(" \n ")).toBeNull();
  });
});

describe("updateCustomerNote", () => {
  it("writes only the note of this workspace's client", async () => {
    const { client, query } = createClient({
      data: [{ id: "customer" }],
      error: null,
    });
    await updateCustomerNote(client, "workspace", "customer", " Likes tea ");
    expect(client.from).toHaveBeenCalledWith("customers");
    expect(query.update).toHaveBeenCalledWith({ notes: "Likes tea" });
    expect(query.eq).toHaveBeenCalledWith("workspace_id", "workspace");
    expect(query.eq).toHaveBeenCalledWith("id", "customer");
    expect(query.is).toHaveBeenCalledWith("anonymized_at", null);
  });

  it("clears the note when the text is empty", async () => {
    const { client, query } = createClient({
      data: [{ id: "customer" }],
      error: null,
    });
    await updateCustomerNote(client, "workspace", "customer", "");
    expect(query.update).toHaveBeenCalledWith({ notes: null });
  });

  it("rejects a too long note, a failed save and a missing client", async () => {
    const tooLong = createClient({ data: [], error: null });
    await expect(
      updateCustomerNote(
        tooLong.client,
        "workspace",
        "customer",
        "a".repeat(customerNoteMaxLength + 1),
      ),
    ).rejects.toThrow("Customer note must be");
    expect(tooLong.client.from).not.toHaveBeenCalled();

    const failed = createClient({ data: null, error: { message: "offline" } });
    await expect(
      updateCustomerNote(failed.client, "workspace", "customer", "Tea"),
    ).rejects.toThrow("offline");

    const missing = createClient({ data: [], error: null });
    await expect(
      updateCustomerNote(missing.client, "workspace", "customer", "Tea"),
    ).rejects.toThrow("Customer not found");
  });
});
