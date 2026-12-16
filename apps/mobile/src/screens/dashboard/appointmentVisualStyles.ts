import { StyleSheet } from "react-native";

import type { AppointmentVisualState } from "../../features/calendar/appointmentVisualState";
import { colors } from "../../theme/tokens";

/**
 * Calendar card colours per visual state, shared by the day and week grids.
 * Ahead: tinted by source (green yours, purple online). Now: solid green.
 * Waiting for a decision: amber. Over but not closed: grey with an amber
 * edge (needs the master). Closed: grey; no-show: grey with a red edge.
 */
export const appointmentCardStyles = StyleSheet.create({
  cancelled: {
    backgroundColor: colors.subtleSurface,
    borderLeftColor: colors.border,
  },
  completed: {
    backgroundColor: colors.subtleSurface,
    borderLeftColor: colors.border,
  },
  inProgress: {
    backgroundColor: colors.action,
    borderLeftColor: colors.accentPressed,
  },
  noShow: {
    backgroundColor: colors.subtleSurface,
    borderLeftColor: colors.danger,
  },
  online: {
    backgroundColor: colors.scheduleOnlineSoft,
    borderLeftColor: colors.scheduleOnline,
  },
  pending: {
    backgroundColor: colors.pendingSoft,
    borderLeftColor: colors.pendingText,
  },
  unclosed: {
    backgroundColor: colors.subtleSurface,
    borderLeftColor: colors.pendingText,
  },
  upcoming: {
    backgroundColor: colors.accentSoft,
    borderLeftColor: colors.accent,
  },
} satisfies Record<AppointmentVisualState, object>);

/** Title colour on the card. */
export const appointmentTitleStyles = StyleSheet.create({
  cancelled: { color: colors.secondaryText },
  completed: { color: colors.secondaryText },
  inProgress: { color: colors.actionText },
  noShow: {
    color: colors.secondaryText,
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
  noShow: { color: colors.secondaryText },
  online: { color: colors.secondaryText },
  pending: { color: colors.secondaryText },
  // Amber time on a finished, unclosed visit: it still needs the master.
  unclosed: { color: colors.pendingText },
  upcoming: { color: colors.secondaryText },
} satisfies Record<AppointmentVisualState, object>);

/** Small dot in the corner of a week card. */
export function getAppointmentDotColor(state: AppointmentVisualState): string {
  switch (state) {
    case "inProgress":
      return colors.actionText;
    case "pending":
    case "unclosed":
      return colors.pendingText;
    case "noShow":
      return colors.danger;
    case "completed":
    case "cancelled":
      return colors.border;
    case "online":
      return colors.scheduleOnline;
    case "upcoming":
      return colors.accent;
  }
}
