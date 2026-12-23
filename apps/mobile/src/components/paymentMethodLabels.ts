import type { MessageKey } from "@schedule-app/i18n";

import type { PaymentMethod } from "../features/finance/appointmentPayments";

export const methodLabelKeys: Record<PaymentMethod, MessageKey> = {
  cash: "mobile.paymentMethodCash",
  card: "mobile.paymentMethodCard",
  qr: "mobile.paymentMethodQr",
  transfer: "mobile.paymentMethodTransfer",
  unspecified: "mobile.paymentMethodUnspecified",
};
