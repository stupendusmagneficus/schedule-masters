import {
  type PublicBookingContext,
  parsePublicBookingContext,
} from "@schedule-app/api";

export type PublicBookingContextResult =
  | { readonly context: PublicBookingContext; readonly kind: "found" }
  /** The backend answered and there is no active booking page for the slug. */
  | { readonly kind: "missing" }
  /** The backend could not be reached; the browser may still succeed. */
  | { readonly kind: "unavailable" };

type ContextEnvironment = {
  readonly publishableKey?: string;
  readonly url?: string;
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const requestTimeoutMs = 5_000;

/**
 * Loads a master's public booking context on the server with the anon key,
 * through the same `get_public_booking_context` RPC the browser used before.
 */
export async function fetchPublicBookingContext(
  rawSlug: string,
  environment: ContextEnvironment,
  fetcher: typeof fetch = fetch,
): Promise<PublicBookingContextResult> {
  const slug = decodeSlug(rawSlug);
  if (!slug || !slugPattern.test(slug) || slug.length > 100) {
    return { kind: "missing" };
  }
  const { publishableKey, url } = environment;
  if (!url || !publishableKey || url.includes("your-project")) {
    return { kind: "unavailable" };
  }

  try {
    const response = await fetcher(
      `${url}/rest/v1/rpc/get_public_booking_context`,
      {
        body: JSON.stringify({ p_slug: slug }),
        cache: "no-store",
        headers: {
          apikey: publishableKey,
          authorization: `Bearer ${publishableKey}`,
          "content-type": "application/json",
        },
        method: "POST",
        signal: AbortSignal.timeout(requestTimeoutMs),
      },
    );
    if (!response.ok) return { kind: "unavailable" };
    const body: unknown = await response.json();
    if (body === null) return { kind: "missing" };
    return { context: parsePublicBookingContext(body), kind: "found" };
  } catch {
    return { kind: "unavailable" };
  }
}

function decodeSlug(rawSlug: string): string | null {
  try {
    return decodeURIComponent(rawSlug).trim().toLowerCase();
  } catch {
    return null;
  }
}
