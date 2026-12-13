import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Workspace } from "../../types";

export const publicAddressMaxLength = 200;
export const publicTextMaxLength = 300;

export type PublicPageDraft = {
  readonly about: string;
  readonly address: string;
  readonly cancellationPolicy: string;
  readonly instagram: string;
};

export type PublicPageError = "instagram" | "tooLong";

const instagramHandlePattern = /^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/;

export function createPublicPageDraft(workspace: Workspace): PublicPageDraft {
  return {
    about: workspace.publicAbout ?? "",
    address: workspace.publicAddress ?? "",
    cancellationPolicy: workspace.publicCancellationPolicy ?? "",
    instagram: workspace.publicInstagram ?? "",
  };
}

/**
 * Reduces "@Anna.Nails", "anna.nails" or a pasted profile link
 * ("https://www.instagram.com/anna.nails/?hl=en") to the bare lowercase handle.
 * The result may still be invalid; use `validatePublicPage`.
 */
export function normalizeInstagramHandle(value: string): string {
  return value
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "")
    .toLowerCase();
}

export function validatePublicPage(
  draft: PublicPageDraft,
): PublicPageError | null {
  const address = draft.address.trim();
  if (address.length > publicAddressMaxLength || /[\r\n]/.test(address)) {
    return "tooLong";
  }
  if (
    draft.about.trim().length > publicTextMaxLength ||
    draft.cancellationPolicy.trim().length > publicTextMaxLength
  ) {
    return "tooLong";
  }
  const instagram = normalizeInstagramHandle(draft.instagram);
  if (instagram && !instagramHandlePattern.test(instagram)) return "instagram";
  return null;
}

/** Short value for the Profile row: the first filled-in detail, or empty. */
export function summarizePublicPage(workspace: Workspace): string {
  return (
    workspace.publicAddress ??
    (workspace.publicInstagram ? `@${workspace.publicInstagram}` : "")
  );
}

export async function savePublicPage(
  client: SupabaseClient<Database>,
  workspaceId: string,
  draft: PublicPageDraft,
): Promise<void> {
  const { error } = await client.rpc("update_master_public_profile", {
    p_about: draft.about.trim(),
    p_address: draft.address.trim(),
    p_cancellation_policy: draft.cancellationPolicy.trim(),
    p_instagram_handle: normalizeInstagramHandle(draft.instagram),
    p_workspace_id: workspaceId,
  });
  if (error) throw new Error(error.message);
}
