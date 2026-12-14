import { describe, expect, it } from "vitest";

type AppConfig = {
  pluginsForEnvironment: (
    plugins: unknown[],
    env: Record<string, string | undefined>,
  ) => unknown[];
};

// app.config.js is plain CommonJS without type declarations.
const configPath = "../../app.config.js";
const loadAppConfig = async () =>
  ((await import(/* @vite-ignore */ configPath)) as { default: AppConfig })
    .default;

const plugins = ["expo-notifications", "@sentry/react-native/expo"];

describe("pluginsForEnvironment", () => {
  it("drops the Sentry plugin (and its upload build phases) without an auth token", async () => {
    const appConfig = await loadAppConfig();
    expect(appConfig.pluginsForEnvironment(plugins, {})).toEqual([
      "expo-notifications",
    ]);
  });

  it("keeps the Sentry plugin when an auth token exists", async () => {
    const appConfig = await loadAppConfig();
    expect(
      appConfig.pluginsForEnvironment(plugins, { SENTRY_AUTH_TOKEN: "t" }),
    ).toEqual(plugins);
  });

  it("also drops the plugin when configured with options", async () => {
    const appConfig = await loadAppConfig();
    expect(
      appConfig.pluginsForEnvironment([["@sentry/react-native/expo", {}]], {}),
    ).toEqual([]);
  });
});
