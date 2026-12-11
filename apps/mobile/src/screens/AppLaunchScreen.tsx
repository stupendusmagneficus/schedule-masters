import { createTranslator, defaultLocale } from "@schedule-app/i18n";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Image, StyleSheet, View } from "react-native";

import wordmark from "../../assets/launch-wordmark.png";
import { colors } from "../theme/tokens";

const appName = createTranslator(defaultLocale)("common.appName");

/**
 * Continues the native splash (same colour, same wordmark at the same size and
 * place) while the session and workspace load, so launch is one green screen
 * with a spinner instead of green, then white "Loading…", then the app.
 */
export function AppLaunchScreen() {
  return (
    <View accessibilityLabel={appName} style={styles.screen}>
      <StatusBar style="light" />
      <Image
        accessibilityIgnoresInvertColors
        accessibilityRole="header"
        resizeMode="contain"
        source={wordmark}
        style={styles.wordmark}
      />
      <View style={styles.spinner}>
        <ActivityIndicator color={colors.actionText} size="small" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: "center",
    backgroundColor: colors.action,
    flex: 1,
    justifyContent: "center",
  },
  spinner: { bottom: "18%", position: "absolute" },
  // app.json expo-splash-screen: imageWidth 150 for the 600×240 wordmark.
  wordmark: { height: 60, width: 150 },
});
