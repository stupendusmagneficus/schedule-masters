# Crash reporting (Sentry)

The mobile app reports crashes and unhandled errors to Sentry so a pilot
crash is visible without the user having to describe it. It is **off unless a
DSN is configured**: local development, CI, demo mode and the web Playwright
tests never send anything.

## Owner setup (once)

1. Create a Sentry account on the free **Developer** plan at sentry.io and
   create a project of type **React Native**.
2. Copy the project's DSN (Settings, Client Keys).
3. Add it to the EAS environment used by pilot builds. From `apps/mobile`:

   ```sh
   npx eas-cli@latest env:create --environment preview \
     --name EXPO_PUBLIC_SENTRY_DSN --value "<dsn>" --visibility plaintext
   ```

   (The DSN is not a secret; it only allows sending events.)
4. Build a new iOS binary (`eas build --platform ios --profile pilot`). The SDK
   contains native code, so crash reporting starts only in builds made after
   this change, not through an over-the-air update.

### Readable stack traces (optional)

Without source maps, JavaScript stack traces show minified bundle positions.
To upload source maps and iOS debug symbols during the EAS build, also create
these in the `preview` environment:

| Variable | Visibility | Value |
| --- | --- | --- |
| `SENTRY_AUTH_TOKEN` | secret | Sentry organization auth token with `project:releases` and `org:read` |
| `SENTRY_ORG` | plaintext | Sentry organization slug |
| `SENTRY_PROJECT` | plaintext | Sentry project slug |

Builds never fail because of Sentry. `app.config.js` removes the Sentry config
plugin (which adds the upload build phases) whenever `SENTRY_AUTH_TOKEN` is
absent, so with no token the build simply skips the upload.

## What is collected

- Crashes (native and JavaScript), unhandled promise rejections (the SDK's
  default handler), and errors caught by the app's error boundaries.
- Session health, and performance traces for 20% of sessions
  (`tracesSampleRate: 0.2`).
- `environment` is the EAS build profile (for example `pilot`), or
  `development` / `production` when unknown.

Privacy rules, enforced in `src/lib/crashReporting.ts` and
`src/utils/scrubCrashEvent.ts` (unit-tested):

- `sendDefaultPii` is off; no user object, server name or device name is sent.
- No request or response bodies, cookies or headers.
- Email addresses and phone numbers in any event string are replaced with
  `[email]` / `[phone]`; console breadcrumbs are dropped.
- No screenshots, view hierarchy or session replay.

Free-text names inside an error message cannot be detected automatically, so
code must not put customer names into thrown error messages.

## Error boundaries

- App level (`App.tsx`): a crash anywhere shows the standard recoverable error
  screen; **Try again** remounts the whole app.
- Per tab (`DashboardScreen`): a crash in one tab shows a compact message in
  that tab only. Bottom navigation keeps working and **Try again** remounts
  just that tab.

Both report through the adapter with an `area` tag (`app`, `tab:calendar`, ...).

## Verifying

Build a pilot binary with the DSN set and trigger a test error (for example
temporarily throw in a tab). The event should appear in Sentry within a
minute, tagged with the build profile as environment.
