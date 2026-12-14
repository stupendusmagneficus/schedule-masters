import { cache } from "react";
import { fetchPublicBookingContext } from "./publicBookingContext";

/** One lookup per request, shared by `generateMetadata`, the page and the OG image. */
export const loadPublicBookingContext = cache((slug: string) =>
  fetchPublicBookingContext(slug, {
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  }),
);
