import { Appearance } from "react-native";

import { applyColorScheme } from "./tokens";

// Side-effect module: imported first by index.ts so the palette is chosen
// before any screen module runs StyleSheet.create. A system theme change
// takes effect on the next launch.
applyColorScheme(Appearance.getColorScheme() === "dark" ? "dark" : "light");
