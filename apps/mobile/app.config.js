/* global module, process */
// Pilot builds on a borrowed Apple team use a temporary bundle ID so the final
// cz.chvilio.app stays free for the owner's own account (eas.json pilot-friend).
module.exports = ({ config }) => ({
  ...config,
  ios: {
    ...config.ios,
    bundleIdentifier: process.env.IOS_BUNDLE_ID || config.ios.bundleIdentifier,
  },
});
