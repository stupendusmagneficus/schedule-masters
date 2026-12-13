/* global module, process */
const sentryPlugin = "@sentry/react-native/expo";

/**
 * The Sentry plugin adds Xcode build phases that upload source maps and fail
 * the build without credentials. Keep it only when SENTRY_AUTH_TOKEN exists;
 * the SDK itself (crash capture) works without the plugin.
 */
function pluginsForEnvironment(plugins, env) {
  if (env.SENTRY_AUTH_TOKEN) return plugins;
  return (plugins ?? []).filter(
    (plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) !== sentryPlugin,
  );
}

// Pilot builds on a borrowed Apple team use a temporary bundle ID so the final
// cz.chvilio.app stays free for the owner's own account (eas.json pilot-friend).
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    // Read at runtime by crash reporting to label the Sentry environment.
    buildProfile: process.env.EAS_BUILD_PROFILE,
  },
  ios: {
    ...config.ios,
    bundleIdentifier: process.env.IOS_BUNDLE_ID || config.ios.bundleIdentifier,
  },
  plugins: pluginsForEnvironment(config.plugins, process.env),
});

module.exports.pluginsForEnvironment = pluginsForEnvironment;
