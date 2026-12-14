import type { SupportedLocale } from "@schedule-app/i18n";

type PushLocaleClient = {
  readonly auth: {
    readonly updateUser: (attributes: {
      data: { locale: SupportedLocale };
    }) => PromiseLike<{ error: unknown }>;
  };
};

type PushLocaleUser = {
  readonly user_metadata?: Record<string, unknown> | null;
};

/**
 * Master pushes are written in the language stored on the account
 * (user metadata `locale`, first set at sign-up). Keep it equal to the
 * language chosen in the app. Returns true when an update was sent.
 * Failures are ignored: the next app start or language change retries.
 */
export async function syncPushLocale(
  client: PushLocaleClient,
  user: PushLocaleUser,
  locale: SupportedLocale,
): Promise<boolean> {
  if (user.user_metadata?.locale === locale) return false;
  try {
    const { error } = await client.auth.updateUser({ data: { locale } });
    return !error;
  } catch {
    return false;
  }
}
