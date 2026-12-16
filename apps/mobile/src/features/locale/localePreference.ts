import {
  defaultLocale,
  type SupportedLocale,
  supportedLocales,
} from "@schedule-app/i18n";
import { platformStorage } from "../../lib/platformStorage";

export const localePreferenceStorageKey = "schedule-masters.locale";

type LocalePreferenceStorage = {
  readonly getItem: (key: string) => string | null | Promise<string | null>;
  readonly setItem: (key: string, value: string) => void | Promise<void>;
};

/**
 * The app language for a phone set to Czech, Slovak, Russian or Ukrainian.
 * Any other phone language keeps the Czech default of the Czech market.
 */
export function localeFromDeviceTag(tag: string | undefined): SupportedLocale {
  const language = tag?.toLowerCase().split(/[-_]/u)[0];
  if (language === "cs") return "cz";
  if (language === "sk" || language === "ru" || language === "uk") {
    return language;
  }
  return defaultLocale;
}

function getDeviceLocaleTag(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return undefined;
  }
}

export async function loadLocalePreference(
  storage: LocalePreferenceStorage = platformStorage,
  deviceLocaleTag: string | undefined = getDeviceLocaleTag(),
): Promise<SupportedLocale> {
  try {
    const value = await storage.getItem(localePreferenceStorageKey);
    if (value && supportedLocales.includes(value as SupportedLocale)) {
      return value as SupportedLocale;
    }
  } catch {
    // A storage failure should not prevent the app from opening.
  }

  return localeFromDeviceTag(deviceLocaleTag);
}

export async function saveLocalePreference(
  locale: SupportedLocale,
  storage: LocalePreferenceStorage = platformStorage,
): Promise<void> {
  try {
    await storage.setItem(localePreferenceStorageKey, locale);
  } catch {
    // Keep the in-memory selection even when persistence is unavailable.
  }
}
