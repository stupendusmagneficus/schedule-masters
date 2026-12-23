import type { MessageKey } from "@schedule-app/i18n";
import type { AppointmentStatus } from "./manualBooking";

export type AppointmentActionVariant =
  | "primary"
  | "secondary"
  | "destructive"
  | "neutral";

export type AppointmentStatusAction = {
  readonly label: string;
  readonly status: AppointmentStatus;
  readonly variant: AppointmentActionVariant;
};

/**
 * A visit can be closed (done or no-show) only once it has started, so a
 * master cannot close tomorrow's visit by mistake: the status cannot go back.
 */
export function hasAppointmentStarted(startsAt: string, now: Date): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}

export function getAppointmentStatusActions(
  status: AppointmentStatus,
  t: (key: MessageKey) => string,
  hasStarted = true,
): readonly AppointmentStatusAction[] {
  switch (status) {
    case "pending":
      return [
        {
          label: t("mobile.confirmBooking"),
          status: "confirmed",
          variant: "primary",
        },
        {
          label: t("mobile.cancelBooking"),
          status: "cancelled_by_master",
          variant: "destructive",
        },
      ];
    case "confirmed":
      if (!hasStarted) {
        return [
          {
            label: t("mobile.cancelBooking"),
            status: "cancelled_by_master",
            variant: "destructive",
          },
        ];
      }
      return [
        {
          label: t("mobile.completeBooking"),
          status: "completed",
          variant: "primary",
        },
        {
          label: t("mobile.markNoShow"),
          status: "no_show",
          variant: "neutral",
        },
        {
          label: t("mobile.cancelBooking"),
          status: "cancelled_by_master",
          variant: "destructive",
        },
      ];
    case "completed":
    case "no_show":
      return [
        {
          label: t("mobile.cancelBooking"),
          status: "cancelled_by_master",
          variant: "destructive",
        },
      ];
    case "cancelled_by_customer":
    case "cancelled_by_master":
      return [];
  }
}
