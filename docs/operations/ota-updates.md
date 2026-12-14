# Over-the-air updates (EAS Update)

JavaScript and asset changes can reach installed pilot builds without a new
TestFlight build. The app is configured in `apps/mobile/app.json`
(`updates.url`, `runtimeVersion`) and `apps/mobile/eas.json` (the `pilot`
build profile uses the `pilot` update channel; `pilot-friend` extends it).

## How the app behaves

- `checkAutomatically: ON_LOAD` and `fallbackToCacheTimeout: 0`: on launch the
  app starts immediately from the update it already has, checks for a newer one
  in the background and downloads it. The new version is used on the **next
  cold start**. There is no prompt and no forced reload.
- `runtimeVersion` uses the `appVersion` policy: the runtime version is the
  app `version` in `app.json` (for example `0.1.0`). An update is only
  delivered to builds with the same runtime version. **Bump `version` in
  `apps/mobile/app.json` whenever native code changes** (see below), so a
  JavaScript update never reaches a binary that cannot run it.
- Why not `fingerprint`: EAS compares the fingerprint computed on the owner's
  Mac with the one computed on the build server. They differed (the server
  sees the generated `ios/` folder and `EAS_BUILD_PROFILE`), and the build
  failed with "Runtime version calculated on local machine not equal to
  runtime version calculated during build" (13.12.2026).

## When an OTA update is allowed

OTA is fine when the change is JavaScript or assets only, for example screens,
copy and translations, styling, business logic, bug fixes and images bundled
through Metro. Keep `version` unchanged.

A **new build** (`eas build`, then TestFlight) is required for:

- adding, removing or upgrading a dependency that contains native code
  (for example `expo-*` modules, `react-native-*` libraries, `@sentry/react-native`);
- native configuration: `app.json` plugins, `ios.infoPlist`, permissions,
  entitlements, icon, splash screen, bundle identifier, URL scheme;
- an Expo SDK or React Native upgrade.

For any of these, bump `version` in `apps/mobile/app.json` (for example
`0.1.0` → `0.2.0`) in the same PR, then build. Old builds keep their runtime
version and will not receive updates made for the new one.

## One-time: the first OTA-capable build

Builds made before `expo-updates` was added cannot receive updates. Build and
install one new pilot build, then updates work for that build and every build
with the same `version`.

```sh
cd apps/mobile
npx eas-cli@latest build --platform ios --profile pilot-friend   # or: --profile pilot
npx eas-cli@latest submit --platform ios --latest
```

Install it from TestFlight. Testers on older builds must update once.

## Publishing an update (on the owner's Mac)

From `apps/mobile`, on an up-to-date checkout of the commit to ship:

```sh
cd apps/mobile
npx eas-cli@latest update --channel pilot --environment preview \
  --message "Short description of the change"
```

`--environment preview` makes the EAS `preview` environment variables
(`EXPO_PUBLIC_*`) available when the bundle is exported, exactly as in the
build. The update goes to every build on the `pilot` channel with a matching
runtime version.

Both `pilot` and `pilot-friend` builds share the `pilot` channel and the same
runtime version, so one `update` command reaches both.

## Verify

```sh
npx eas-cli@latest update:list
```

On the phone: open the app (it downloads in the background), force-quit it,
open it again; the new version is now running. The update ID and runtime
version are in Expo's dashboard under the project's Updates.

## Rollback

- Fastest: check out the last good commit and publish it with the same
  `update` command; the newest update on the channel wins.
- Or re-publish an earlier update: `npx eas-cli@latest update:republish`
  (pick the channel and the earlier update group when prompted).
- To fall back to the JavaScript embedded in the installed binary:
  `npx eas-cli@latest update:roll-back-to-embedded --channel pilot`.

Devices pick up the rollback the same way as any update: on the next launch
check, effective on the following cold start.

## Plan limits

Check current free-plan limits for updates (monthly active users, bandwidth)
on [expo.dev/pricing](https://expo.dev/pricing) before a larger rollout; they
are not restated here because they change.

## Reference

- [EAS Update](https://docs.expo.dev/eas-update/introduction/)
- [Runtime versions](https://docs.expo.dev/eas-update/runtime-versions/)
- [Rollbacks](https://docs.expo.dev/eas-update/rollbacks/)
