import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Places where a master works, such as a main salon and a second one
 * (owner feedback 21.12). A place is an optional label on a booking: a name
 * and one of five colours shown on the calendar card.
 */
export const locationColors = [
  "green",
  "blue",
  "raspberry",
  "orange",
  "teal",
] as const;
export type LocationColor = (typeof locationColors)[number];

export type WorkspaceLocation = {
  readonly color: LocationColor;
  readonly id: string;
  readonly name: string;
};

export type LocationDraft = {
  readonly color: LocationColor;
  readonly name: string;
};

export const MAX_WORKSPACE_LOCATIONS = 10;
export const MAX_LOCATION_NAME_LENGTH = 60;

type LocationClient = SupabaseClient<Database>;

export function isLocationColor(value: string): value is LocationColor {
  return (locationColors as readonly string[]).includes(value);
}

/** Trimmed name, or null when it is empty or too long. */
export function normalizeLocationName(name: string): string | null {
  const trimmed = name.trim().replace(/\s+/gu, " ");
  return trimmed.length >= 1 && trimmed.length <= MAX_LOCATION_NAME_LENGTH
    ? trimmed
    : null;
}

/** The first colour no other place uses yet, so two places differ by default. */
export function suggestLocationColor(
  locations: readonly Pick<WorkspaceLocation, "color">[],
): LocationColor {
  const used = new Set(locations.map((location) => location.color));
  return locationColors.find((color) => !used.has(color)) ?? locationColors[0];
}

/**
 * Short code of a place for narrow week cards: the first letters of its
 * first two words ("Beauty Vinohrady" -> "BV"), or its first two letters.
 */
export function getLocationCode(name: string): string {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  const [first = "", second = ""] = words;
  const code = second
    ? `${[...first][0] ?? ""}${[...second][0] ?? ""}`
    : [...first].slice(0, 2).join("");
  return code.toLocaleUpperCase();
}

export function findLocation(
  locations: readonly WorkspaceLocation[],
  id: string | null | undefined,
): WorkspaceLocation | null {
  if (!id) return null;
  return locations.find((location) => location.id === id) ?? null;
}

export async function listWorkspaceLocations(
  client: LocationClient,
  workspaceId: string,
): Promise<WorkspaceLocation[]> {
  const { data, error } = await client
    .from("workspace_locations")
    .select("id, name, color")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    color: isLocationColor(row.color) ? row.color : "green",
    id: row.id,
    name: row.name,
  }));
}

export async function createWorkspaceLocation(
  client: LocationClient,
  workspaceId: string,
  draft: LocationDraft,
): Promise<void> {
  const name = normalizeLocationName(draft.name);
  if (!name) throw new Error("Place name is invalid");
  const { error } = await client
    .from("workspace_locations")
    .insert({ color: draft.color, name, workspace_id: workspaceId });
  if (error) throw new Error(error.message);
}

export async function updateWorkspaceLocation(
  client: LocationClient,
  workspaceId: string,
  locationId: string,
  draft: LocationDraft,
): Promise<void> {
  const name = normalizeLocationName(draft.name);
  if (!name) throw new Error("Place name is invalid");
  const { error } = await client
    .from("workspace_locations")
    .update({ color: draft.color, name })
    .eq("workspace_id", workspaceId)
    .eq("id", locationId);
  if (error) throw new Error(error.message);
}

/** Bookings keep their data; only their place label is cleared. */
export async function deleteWorkspaceLocation(
  client: LocationClient,
  workspaceId: string,
  locationId: string,
): Promise<void> {
  const { error } = await client
    .from("workspace_locations")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("id", locationId);
  if (error) throw new Error(error.message);
}

/** Sets or clears (null) the place of one booking or a whole new series. */
export async function setAppointmentsLocation(
  client: LocationClient,
  workspaceId: string,
  appointmentIds: readonly string[],
  locationId: string | null,
): Promise<void> {
  if (appointmentIds.length === 0) return;
  const { error } = await client.rpc("set_master_appointments_location", {
    p_appointment_ids: [...appointmentIds],
    p_workspace_id: workspaceId,
    ...(locationId ? { p_location_id: locationId } : {}),
  });
  if (error) throw new Error(error.message);
}
