// Must stay the first import: it picks the light or dark palette.
import "./src/theme/applySystemColorScheme";

import { registerRootComponent } from "expo";

import App from "./App";

registerRootComponent(App);
