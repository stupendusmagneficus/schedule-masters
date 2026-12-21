import { StyleSheet } from "react-native";

import type { AppointmentVisualState } from "../../features/calendar/appointmentVisualState";
import type { LocationColor } from "../../features/locations/workspaceLocations";
import { colors } from "../../theme/tokens";

/**
 * Calendar card fill per visual state, shared by the day and week grids.
 * Like Altegio (pilot feedback 16.12): the fill says where the visit stands,
 * a thick bar on top says where (see {@link getPlaceBarStyle}).
 * Ahead and confirmed: green, whoever booked it. Waiting for a
 * decision: amber. Now: solid green. Over but not closed: grey with amber
 * time (needs the master). Completed: grey. No-show: light red, struck out.
 */
export const appointmentCardStyles = StyleSheet.create({
  cancelled: { backgroundColor: colors.subtleSurface },
  completed: { backgroundColor: colors.subtleSurface },
  inProgress: { backgroundColor: colors.action },
  noShow: { backgroundColor: colors.dangerSoft },
  online: { backgroundColor: colors.scheduleConfirmed },
  pending: { backgroundColor: colors.pendingSoft },
  unclosed: { backgroundColor: colors.subtleSurface },
  upcoming: { backgroundColor: colors.scheduleConfirmed },
} satisfies Record<AppointmentVisualState, object>);

const locationBarStyles = StyleSheet.create({
  blue: { borderTopColor: colors.placeBlue },
  green: { borderTopColor: colors.accent },
  orange: { borderTopColor: colors.placeOrange },
  raspberry: { borderTopColor: colors.placeRaspberry },
  teal: { borderTopColor: colors.placeTeal },
} satisfies Record<LocationColor, object>);

/**
 * Top bar colour: the place colour when the booking has a place (owner
 * feedback 21.12), otherwise brand green. Online bookings carry a globe
 * icon instead of their own bar colour, so place and source never compete.
 */
export function getPlaceBarStyle(locationColor?: LocationColor | null) {
  return locationBarStyles[locationColor ?? "green"];
}

/** Title colour on the card. */
export const appointmentTitleStyles = StyleSheet.create({
  cancelled: { color: colors.secondaryText },
  completed: { color: colors.secondaryText },
  inProgress: { color: colors.actionText },
  // Dark text: secondary grey is just under AA on the light-red fill.
  noShow: {
    color: colors.primaryText,
    textDecorationLine: "line-through" as const,
  },
  online: { color: colors.primaryText },
  pending: { color: colors.primaryText },
  unclosed: { color: colors.primaryText },
  upcoming: { color: colors.primaryText },
} satisfies Record<AppointmentVisualState, object>);

/** Time and service line colour on the card. */
export const appointmentDetailStyles = StyleSheet.create({
  cancelled: { color: colors.secondaryText },
  completed: { color: colors.secondaryText },
  inProgress: { color: colors.actionText },
  noShow: { color: colors.primaryText },
  // Secondary grey is under AA on the confirmed green fill.
  online: { color: colors.primaryText },
  pending: { color: colors.secondaryText },
  // Amber time on a finished, unclosed visit: it still needs the master.
  unclosed: { color: colors.pendingText },
  upcoming: { color: colors.primaryText },
} satisfies Record<AppointmentVisualState, object>);
