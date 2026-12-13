import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";
import type { ComponentType } from "react";

import { mobileEnv } from "../config/env";
import {
  isCrashReportingEnabled,
  resolveCrashEnvironment,
  toError,
} from "../utils/crashReportingConfig";
import { scrubBreadcrumb, scrubCrashEvent } from "../utils/scrubCrashEvent";

declare const __DEV__: boolean;

/**
 * Thin adapter around Sentry. App code imports this module, never Sentry.
 * Without EXPO_PUBLIC_SENTRY_DSN (dev, CI, demo, web E2E) every function is a
 * safe no-op. Privacy: no default PII, no request bodies, no session replay,
 * and every event/breadcrumb is scrubbed before it leaves the device.
 */

const tracesSampleRate = 0.2;

let enabled = false;

export function initCrashReporting(): void {
  const dsn = mobileEnv.sentryDsn;
  if (enabled || !isCrashReportingEnabled(dsn)) return;

  try {
    Sentry.init({
      attachScreenshot: false,
      beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
      beforeSend: (event) => scrubCrashEvent(event),
      beforeSendTransaction: (event) => scrubCrashEvent(event),
      dsn: dsn.trim(),
      enableAutoSessionTracking: true,
      environment: resolveCrashEnvironment({
        buildProfile: Constants.expoConfig?.extra?.buildProfile,
        isDevelopment: __DEV__,
      }),
      maxBreadcrumbs: 50,
      sendDefaultPii: false,
      tracesSampleRate,
    });
    enabled = true;
  } catch {
    // Crash reporting must never take the app down.
    enabled = false;
  }
}

/** Reports a caught error (error boundaries, handled failures). Never throws. */
export function captureException(
  error: unknown,
  context?: Readonly<Record<string, string>>,
): void {
  if (!enabled) return;
  try {
    Sentry.captureException(
      toError(error),
      context ? { tags: context } : undefined,
    );
  } catch {
    // Reporting is best effort.
  }
}

/** Wraps the root component for touch breadcrumbs and native crash context. */
export function wrapRootComponent<P extends Record<string, unknown>>(
  component: ComponentType<P>,
): ComponentType<P> {
  return enabled ? Sentry.wrap(component) : component;
}
