/** Pure helpers for the crash reporting adapter. */

export function isCrashReportingEnabled(
  dsn: string | undefined,
): dsn is string {
  return typeof dsn === "string" && dsn.trim().length > 0;
}

type EnvironmentInput = {
  readonly buildProfile?: unknown;
  readonly isDevelopment: boolean;
};

/** Environment label: EAS build profile when known, otherwise dev/production. */
export function resolveCrashEnvironment({
  buildProfile,
  isDevelopment,
}: EnvironmentInput): string {
  if (typeof buildProfile === "string" && buildProfile.trim().length > 0) {
    return buildProfile.trim();
  }
  return isDevelopment ? "development" : "production";
}

/** Error boundaries can receive any thrown value; reporting needs an Error. */
export function toError(value: unknown): Error {
  if (value instanceof Error) return value;
  return new Error(
    typeof value === "string" ? value : "Non-error value thrown",
  );
}
