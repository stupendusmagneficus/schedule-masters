import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

export const customerNoteMaxLength = 2000;

/** The stored note: trimmed, line breaks kept, null when empty. */
export function toCustomerNote(text: string): string | null {
  return text.trim() || null;
}

/** Saves the master's private note about a client; empty text clears it. */
export async function updateCustomerNote(
  client: SupabaseClient<Database>,
  workspaceId: string,
  customerId: string,
  text: string,
): Promise<void> {
  const notes = toCustomerNote(text);
  if (notes && notes.length > customerNoteMaxLength) {
    throw new Error(
      `Customer note must be ${customerNoteMaxLength} characters or fewer`,
    );
  }
  const { data, error } = await client
    .from("customers")
    .update({ notes })
    .eq("workspace_id", workspaceId)
    .eq("id", customerId)
    .is("anonymized_at", null)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("Customer not found");
}
