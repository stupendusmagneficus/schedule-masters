import type { Database } from "@schedule-app/api";
import { StyleSheet } from "react-native";

import {
  type AppointmentVisualState,
  isClosedVisualState,
} from "../../features/calendar/appointmentVisualState";
import { colors } from "../../theme/tokens";

/**
 * Calendar card fill per visual state, shared by the day and week grids.
 * Like Altegio (pilot feedback 16.12): the fill says where the visit stands,
 * a thick bar on top says who booked it while the visit is open and turns
 * grey once it is closed (see {@link getTopBarStyle}).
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

const topBarStyles = StyleSheet.create({
  closed: { borderTopColor: colors.scheduleClosed },
  manual: { borderTopColor: colors.accent },
  online: { borderTopColor: colors.scheduleOnline },
});

/**
 * Top bar colour: who booked it, green for the master and violet online
 * (owner decision 21.12). A closed visit has a grey bar whoever booked it, so
 * it cannot be mistaken for an open one (pilot feedback 24.12). The place is
 * written at the bottom of the card.
 */
export function getTopBarStyle(
  source: Database["public"]["Enums"]["appointment_source"] | null | undefined,
  state?: AppointmentVisualState | null,
) {
  if (state && isClosedVisualState(state)) return topBarStyles.closed;
  return source === "public_booking"
    ? topBarStyles.online
    : topBarStyles.manual;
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
