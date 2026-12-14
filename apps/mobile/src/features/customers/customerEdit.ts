import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

type CustomerEditClient = SupabaseClient<Database>;

export type CustomerEditDraft = {
  readonly email: string;
  readonly name: string;
  readonly phone: string;
};

export type CustomerEditError = "name" | "contact" | "email" | "phone";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[+0-9 ().\-/]+$/;

/**
 * Same rules as booking creation: a name, and a phone or an email to reach
 * the client by (6–15 digits for a phone).
 */
export function validateCustomerEdit(
  draft: CustomerEditDraft,
): CustomerEditError | null {
  const name = draft.name.trim();
  const email = draft.email.trim();
  const phone = draft.phone.trim();
  if (!name || name.length > 200) return "name";
  if (!email && !phone) return "contact";
  if (email && (email.length > 320 || !emailPattern.test(email))) {
    return "email";
  }
  if (phone) {
    const digits = phone.replace(/\D/g, "").length;
    if (phone.length > 50 || !phonePattern.test(phone)) return "phone";
    if (digits < 6 || digits > 15) return "phone";
  }
  return null;
}

/** The row values to save, normalized the way bookings store them. */
export function toCustomerUpdate(draft: CustomerEditDraft) {
  const email = draft.email.trim().toLowerCase() || null;
  const phone = draft.phone.trim() || null;
  return {
    email,
    name: draft.name.trim().replace(/\s+/g, " "),
    normalized_email: email,
    normalized_phone: phone,
    phone,
  };
}

export async function updateCustomerDetails(
  client: CustomerEditClient,
  workspaceId: string,
  customerId: string,
  draft: CustomerEditDraft,
): Promise<void> {
  const { data, error } = await client
    .from("customers")
    .update(toCustomerUpdate(draft))
    .eq("workspace_id", workspaceId)
    .eq("id", customerId)
    .is("anonymized_at", null)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("Customer not found");
}
