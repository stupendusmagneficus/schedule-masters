import { createSupabaseClient } from "@schedule-app/api";

import { mobileEnv } from "../config/env";
import { platformStorage } from "./platformStorage";

export const supabase =
  mobileEnv.supabaseUrl && mobileEnv.supabasePublishableKey
    ? createSupabaseClient({
        url: mobileEnv.supabaseUrl,
        publishableKey: mobileEnv.supabasePublishableKey,
        flowType: "pkce",
        // A hung request shows an error with "Try again" instead of an
        // endless spinner (pilot feedback 13.12, item 9).
        requestTimeoutMs: 20_000,
        storage: platformStorage,
      })
    : null;
