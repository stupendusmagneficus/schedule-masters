export type Workspace = {
  readonly availabilityRules: readonly WorkspaceAvailabilityRule[];
  readonly bookingIntervalMinutes: number;
  readonly publicBookingAutoConfirm: boolean;
  readonly publicBookingMinNoticeMinutes: number;
  /** Optional details shown on the public booking page. */
  readonly publicAbout: string | null;
  readonly publicAddress: string | null;
  readonly publicCancellationPolicy: string | null;
  readonly publicInstagram: string | null;
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly timezone: string;
};

export type WorkspaceAvailabilityRule = {
  readonly dayOfWeek: number;
  readonly endLocalTime: string;
  readonly startLocalTime: string;
};

export type Service = {
  readonly archived_at: string | null;
  /** Online booking step for this service; null uses the workspace step. */
  readonly booking_interval_minutes?: number | null;
  readonly buffer_after_minutes: number;
  readonly buffer_before_minutes: number;
  readonly category?: string | null;
  readonly description: string | null;
  readonly id: string;
  readonly is_active: boolean;
  readonly name: string;
  readonly duration_minutes: number;
  readonly price_amount: number;
  readonly currency: string;
  readonly sort_order: number;
  readonly source_locale?: "en" | "cz" | "sk" | "ru" | "uk";
  readonly translations?: import("@schedule-app/api").ServiceTranslations;
};
