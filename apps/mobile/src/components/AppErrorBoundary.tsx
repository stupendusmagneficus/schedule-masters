import {
  createTranslator,
  defaultLocale,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import { loadLocalePreference } from "../features/locale/localePreference";
import { ErrorBoundary } from "./ErrorBoundary";
import { RecoverableErrorState } from "./StatusStates";

/** Last-resort boundary around the whole app; Try again remounts everything. */
export function AppErrorBoundary({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <ErrorBoundary
      area="app"
      renderFallback={(retry) => <AppCrashFallback onRetry={retry} />}
    >
      {children}
    </ErrorBoundary>
  );
}

function AppCrashFallback({ onRetry }: { readonly onRetry: () => void }) {
  // The app's locale state is gone with the crashed tree, so read the saved one.
  const [locale, setLocale] = useState<SupportedLocale>(defaultLocale);
  const t = useMemo(() => createTranslator(locale), [locale]);

  useEffect(() => {
    let active = true;
    void loadLocalePreference()
      .then((saved) => {
        if (active) setLocale(saved);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <RecoverableErrorState
      description={t("crash.appDescription")}
      onRetry={onRetry}
      retryLabel={t("common.retry")}
      title={t("crash.appTitle")}
    />
  );
}
