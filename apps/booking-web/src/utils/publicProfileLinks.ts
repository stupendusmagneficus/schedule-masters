/** Map search link for a one-line address (opens the maps app on phones). */
export function buildMapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?${new URLSearchParams({
    api: "1",
    query: address,
  }).toString()}`;
}

/** Instagram profile link; null when the stored handle is not a valid handle. */
export function buildInstagramUrl(handle: string): string | null {
  const normalized = handle.trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(normalized)) {
    return null;
  }
  return `https://www.instagram.com/${normalized}/`;
}
