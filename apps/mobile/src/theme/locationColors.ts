import type { LocationColor } from "../features/locations/workspaceLocations";
import { colors } from "./tokens";

/** Colour of a master's place: its bookings' top bar and its swatches. */
export function getLocationColorValue(color: LocationColor): string {
  switch (color) {
    case "green":
      return colors.accent;
    case "blue":
      return colors.placeBlue;
    case "raspberry":
      return colors.placeRaspberry;
    case "orange":
      return colors.placeOrange;
    case "teal":
      return colors.placeTeal;
  }
}
