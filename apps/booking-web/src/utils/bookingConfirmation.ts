import type { MessageKey } from "@schedule-app/i18n";

export type BookingConfirmationCopy = {
  readonly headingKey: MessageKey;
  readonly noticeKey: MessageKey;
};

/**
 * Copy for the success screen: an automatically confirmed booking says it is
 * confirmed; anything else is a request the master still has to confirm.
 */
export function getBookingConfirmationCopy(
  status: string,
): BookingConfirmationCopy {
  return status === "confirmed"
    ? {
        headingKey: "booking.confirmed",
        noticeKey: "booking.autoConfirmedNotice",
      }
    : {
        headingKey: "booking.requestReceived",
        noticeKey: "booking.pendingConfirmation",
      };
}
