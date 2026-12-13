// Must stay the first import: it picks the light or dark palette.
import "./src/theme/applySystemColorScheme";

import { registerRootComponent } from "expo";

import App from "./App";
import {
  initCrashReporting,
  wrapRootComponent,
} from "./src/lib/crashReporting";

initCrashReporting();
registerRootComponent(wrapRootComponent(App));
