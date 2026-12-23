import { slovakMessages } from "./locales/sk";
import { ukrainianMessages } from "./locales/uk";

export const supportedLocales = ["en", "cz", "sk", "ru", "uk"] as const;
export type SupportedLocale = (typeof supportedLocales)[number];

export const fallbackLocale: SupportedLocale = "en";
export const defaultLocale: SupportedLocale = "cz";

const intlLocales: Record<SupportedLocale, string> = {
  ru: "ru-RU",
  cz: "cs-CZ",
  en: "en-US",
  sk: "sk-SK",
  uk: "uk-UA",
};

export type MessageKey =
  | "common.appName"
  | "common.language"
  | "common.save"
  | "common.cancel"
  | "common.back"
  | "common.next"
  | "common.retry"
  | "common.loading"
  | "common.error"
  | "common.done"
  | "common.close"
  | "common.edit"
  | "common.delete"
  | "auth.emailLabel"
  | "auth.passwordLabel"
  | "auth.passwordHint"
  | "auth.requiredHint"
  | "auth.showPassword"
  | "auth.hidePassword"
  | "auth.signIn"
  | "auth.signInTitle"
  | "auth.signInPrompt"
  | "auth.signUp"
  | "auth.signUpTitle"
  | "auth.signUpPrompt"
  | "auth.emailInvalid"
  | "auth.passwordTooShort"
  | "auth.invalidCredentials"
  | "auth.accountExists"
  | "auth.networkError"
  | "auth.sessionRestoreFailed"
  | "auth.signOutFailed"
  | "auth.confirmationCallbackFailed"
  | "auth.confirmationTitle"
  | "auth.confirmationDescription"
  | "auth.confirmationEmailLabel"
  | "auth.confirmationBackToSignIn"
  | "auth.emailNotConfirmed"
  | "auth.forgotPassword"
  | "auth.recoveryTitle"
  | "auth.recoveryDescription"
  | "auth.sendRecovery"
  | "auth.resendConfirmation"
  | "auth.resendWait"
  | "auth.seconds"
  | "auth.emailRequestSent"
  | "auth.newPasswordTitle"
  | "auth.newPasswordDescription"
  | "auth.confirmPassword"
  | "auth.savePassword"
  | "auth.passwordMismatch"
  | "auth.samePassword"
  | "auth.passwordUpdateFailed"
  | "auth.passwordSaved"
  | "crash.appTitle"
  | "crash.appDescription"
  | "crash.tabTitle"
  | "crash.tabDescription"
  | "workspace.loadFailedTitle"
  | "workspace.loadFailedDescription"
  | "workspace.setupEyebrow"
  | "workspace.setupTitle"
  | "workspace.setupDescription"
  | "workspace.namePlaceholder"
  | "workspace.slugPlaceholder"
  | "workspace.servicePlaceholder"
  | "workspace.pricePlaceholder"
  | "workspace.durationPlaceholder"
  | "workspace.bookingIntervalLabel"
  | "workspace.bookingAutoConfirmLabel"
  | "workspace.bookingAutoConfirmHint"
  | "workspace.bookingIntervalHelp"
  | "workspace.bookingInterval15"
  | "workspace.bookingInterval30"
  | "workspace.bookingInterval45"
  | "workspace.bookingInterval60"
  | "workspace.bookingInterval90"
  | "workspace.bookingIntervalCustom"
  | "workspace.bookingIntervalCustomLabel"
  | "workspace.bookingIntervalCustomPlaceholder"
  | "workspace.bookingIntervalCustomHelp"
  | "workspace.bookingIntervalPreview"
  | "workspace.bookingNoticeLabel"
  | "workspace.bookingNoticeHelp"
  | "workspace.bookingNoticeNoLimit"
  | "workspace.bookingNotice1Hour"
  | "workspace.bookingNotice2Hours"
  | "workspace.bookingNotice4Hours"
  | "workspace.bookingNotice12Hours"
  | "workspace.bookingNotice24Hours"
  | "workspace.bookingNoticeCustom"
  | "workspace.bookingNoticeCustomLabel"
  | "workspace.bookingNoticeCustomPlaceholder"
  | "workspace.bookingNoticeCustomHelp"
  | "workspace.bookingNoticeInvalid"
  | "workspace.startTimeLabel"
  | "workspace.endTimeLabel"
  | "workspace.workingDaysLabel"
  | "workspace.dayMonday"
  | "workspace.dayTuesday"
  | "workspace.dayWednesday"
  | "workspace.dayThursday"
  | "workspace.dayFriday"
  | "workspace.daySaturday"
  | "workspace.daySunday"
  | "workspace.setupRequiredFields"
  | "workspace.slugPreviewLabel"
  | "workspace.slugHint"
  | "workspace.setupRequiredService"
  | "workspace.setupRequiredMaster"
  | "workspace.setupFailed"
  | "workspace.setupInvalidSlug"
  | "workspace.setupInvalidService"
  | "workspace.priceInvalid"
  | "workspace.durationInvalid"
  | "workspace.bookingIntervalInvalid"
  | "workspace.workingDaysInvalid"
  | "workspace.scheduleInvalid"
  | "workspace.setupSaving"
  | "workspace.setupSave"
  | "workspace.settingsTitle"
  | "workspace.settingsDescription"
  | "workspace.settingsEdit"
  | "workspace.settingsName"
  | "workspace.settingsSlugHint"
  | "workspace.settingsSlug"
  | "workspace.settingsSave"
  | "workspace.settingsSaving"
  | "workspace.settingsNameInvalid"
  | "workspace.settingsSlugTaken"
  | "workspace.settingsAdvancedSchedule"
  | "workspace.settingsSaveFailed"
  | "workspace.setupStepMaster"
  | "workspace.setupStepMasterDescription"
  | "workspace.setupStepService"
  | "workspace.setupStepServiceDescription"
  | "workspace.aiTranslationNotice"
  | "workspace.setupStepSchedule"
  | "workspace.setupStepScheduleDescription"
  | "workspace.setupCompleteTitle"
  | "workspace.setupCompleteDescription"
  | "workspace.setupOpenDashboard"
  | "workspace.setupOpenBooking"
  | "workspace.setupNext"
  | "workspace.setupBack"
  | "workspace.setupFinish"
  | "workspace.setupShareLink"
  | "workspace.serviceExamplePlaceholder"
  | "workspace.nameExamplePlaceholder"
  | "mobile.description"
  | "mobile.demoMode"
  | "mobile.pushPrimerLater"
  | "mobile.pushPrimerEnable"
  | "mobile.pushPrimerBody"
  | "mobile.pushPrimerTitle"
  | "mobile.firstStepNotifications"
  | "mobile.firstStepPublicPage"
  | "mobile.firstStepServices"
  | "mobile.firstStepShareLink"
  | "mobile.firstStepsHide"
  | "mobile.firstStepsProgress"
  | "mobile.firstStepsTitle"
  | "mobile.todaySchedule"
  | "mobile.freeSlots"
  | "mobile.freeSlotsDescription"
  | "mobile.freeSlotsChooseService"
  | "mobile.freeSlotsChooseDate"
  | "mobile.freeSlotsChooseTime"
  | "mobile.freeSlotsNoAvailability"
  | "mobile.freeSlotsNoSlots"
  | "mobile.freeSlotsLoadFailed"
  | "mobile.freeSlotsBook"
  | "mobile.freeSlotsShareTab"
  | "mobile.freeSlotsBookTab"
  | "mobile.freeSlotsShareDescription"
  | "mobile.freeSlotsShareAvailabilityNote"
  | "mobile.freeSlotsShareAction"
  | "mobile.freeSlotsShareNoAvailability"
  | "mobile.freeSlotsShareFailed"
  | "mobile.freeSlotsShareOpened"
  | "mobile.freeSlotsShareDownloaded"
  | "mobile.freeSlotsSharePeriod"
  | "mobile.freeSlotsShareStartDate"
  | "mobile.freeSlotsShareEndDate"
  | "mobile.freeSlotsShareRangeLimit"
  | "mobile.freeSlotsShareInvalidRange"
  | "mobile.freeSlotsShareRangeTooLong"
  | "mobile.freeSlotsShareFormat"
  | "mobile.freeSlotsShareTextFormat"
  | "mobile.freeSlotsShareGraphicFormat"
  | "mobile.freeSlotsSharePreview"
  | "mobile.freeSlotsShareGraphicTitle"
  | "mobile.freeSlotsShareBookingLink"
  | "mobile.bookingRequests"
  | "mobile.bookingRequestsHint"
  | "mobile.waitingList"
  | "mobile.waitingListAdd"
  | "mobile.waitingListAddExisting"
  | "mobile.waitingListAddNew"
  | "mobile.waitingListEdit"
  | "mobile.waitingListCustomer"
  | "mobile.waitingListSearchCustomerLabel"
  | "mobile.waitingListSearchCustomer"
  | "mobile.waitingListCustomerName"
  | "mobile.waitingListSelectedCustomer"
  | "mobile.waitingListEmail"
  | "mobile.waitingListPhone"
  | "mobile.waitingListContactRequired"
  | "mobile.waitingListBookingPartialFailure"
  | "mobile.waitingListService"
  | "mobile.waitingListDate"
  | "mobile.waitingListFrom"
  | "mobile.waitingListTo"
  | "mobile.waitingListNote"
  | "mobile.waitingListEmpty"
  | "mobile.waitingListLoadFailed"
  | "mobile.waitingListStale"
  | "mobile.waitingListSaveFailed"
  | "mobile.waitingListDuplicateCustomer"
  | "mobile.waitingListRemoveAll"
  | "mobile.waitingListRemoveAllPrompt"
  | "mobile.waitingListRemoveAllConfirm"
  | "mobile.waitingListRemovePrompt"
  | "mobile.waitingListStatusActive"
  | "mobile.waitingListStatusBooked"
  | "mobile.waitingListStatusRemoved"
  | "mobile.waitingListMatches"
  | "mobile.waitingListMatchesDescription"
  | "mobile.waitingListMatchesEmpty"
  | "mobile.waitingListBook"
  | "mobile.bookingRequestsEmpty"
  | "mobile.bookingRequestsLoadFailed"
  | "mobile.bookingRequestAccept"
  | "mobile.bookingRequestDecline"
  | "mobile.bookingRequestDeclinePrompt"
  | "mobile.bookingRequestMoveToWaitingList"
  | "mobile.bookingRequestMoveToWaitingListPrompt"
  | "mobile.bookingRequestMoveToWaitingListConfirm"
  | "mobile.bookingRequestMovedToWaitingList"
  | "mobile.bookingRequestActionFailed"
  | "mobile.bookingRequestUpdated"
  | "mobile.bookingRequestConfirmed"
  | "mobile.bookingRequestDeclined"
  | "mobile.emailState.pending"
  | "mobile.emailState.not_configured"
  | "mobile.emailState.processing"
  | "mobile.emailState.accepted_by_provider"
  | "mobile.emailState.superseded"
  | "mobile.emailState.failed"
  | "mobile.emailState.sent"
  | "mobile.emailState.delayed"
  | "mobile.emailState.delivered"
  | "mobile.emailState.bounced"
  | "mobile.emailState.complained"
  | "mobile.emailState.suppressed"
  | "mobile.emailDeliveryRefresh"
  | "mobile.emailDeliveryTitle"
  | "mobile.emailDeliveryLoadFailed"
  | "mobile.emailDeliveryRecovery"
  | "mobile.emailDeliveryHint"
  | "mobile.emailEventRequest"
  | "mobile.emailEventConfirmation"
  | "mobile.emailEventCancellation"
  | "mobile.emailEventDecline"
  | "mobile.bookingRequestEmailNotConfigured"
  | "mobile.minutes"
  | "mobile.available"
  | "mobile.pending"
  | "mobile.confirmed"
  | "mobile.statusCancelledByCustomer"
  | "mobile.statusCancelledByMaster"
  | "mobile.statusCompleted"
  | "mobile.statusNoShow"
  | "mobile.appointmentDetails"
  | "mobile.visitNote"
  | "mobile.visitNotePlaceholder"
  | "mobile.visitNoteSave"
  | "mobile.visitNoteSaved"
  | "mobile.visitNoteSaveFailed"
  | "mobile.recurringBooking"
  | "mobile.recurringBookingHint"
  | "mobile.recurringWeekly"
  | "mobile.recurringBiweekly"
  | "mobile.recurringOccurrenceCount"
  | "mobile.recurringCancelFuture"
  | "mobile.recurringCancelPrompt"
  | "mobile.recurringCancelAffectedTitle"
  | "mobile.recurringCancelNoFuture"
  | "mobile.recurringCancelPreviewFailed"
  | "mobile.recurringCancelRetry"
  | "mobile.recurringCancelConfirm"
  | "mobile.recurringCancelled"
  | "mobile.recurringCancelFailed"
  | "mobile.recurringByCount"
  | "mobile.recurringByDate"
  | "mobile.recurringEndDate"
  | "mobile.recurringInvalidEndDate"
  | "mobile.recurringPreviewFailed"
  | "mobile.recurringConflict"
  | "mobile.recurringSkipDate"
  | "mobile.recurringDateSkipped"
  | "mobile.appointmentStatus"
  | "mobile.appointmentStatusUpdated"
  | "mobile.appointmentDate"
  | "mobile.appointmentTime"
  | "mobile.appointmentService"
  | "mobile.appointmentPrice"
  | "mobile.appointmentOriginalPrice"
  | "mobile.appointmentDiscount"
  | "mobile.appointmentContact"
  | "mobile.customerContactLoading"
  | "mobile.customerContactLoadFailed"
  | "mobile.customerCall"
  | "mobile.customerSms"
  | "mobile.customerContactActionFailed"
  | "mobile.confirmBooking"
  | "mobile.cancelBooking"
  | "mobile.rescheduleBooking"
  | "mobile.editBooking"
  | "mobile.editBookingDescription"
  | "mobile.editBookingSave"
  | "mobile.editBookingSaved"
  | "mobile.editBookingFailed"
  | "mobile.editBookingLoadFailed"
  | "mobile.editBookingDiscountKept"
  | "mobile.editBookingConflictConfirm"
  | "mobile.editBookingConflictYes"
  | "mobile.rescheduleBookingDescription"
  | "mobile.moveConflictPrompt"
  | "mobile.moveAnyway"
  | "mobile.rescheduleCustomTime"
  | "mobile.rescheduleCustomTimeHint"
  | "mobile.rescheduleConflictConfirm"
  | "mobile.rescheduleConflictYes"
  | "mobile.calendarDragHint"
  | "mobile.rescheduleBookingSave"
  | "mobile.rescheduleBookingFailed"
  | "mobile.bookingRescheduled"
  | "mobile.cancelBookingConfirmDescription"
  | "mobile.deleteBooking"
  | "mobile.bookingDeleted"
  | "mobile.deleteBookingConfirmDescription"
  | "mobile.cancelFinishedConfirmDescription"
  | "mobile.paymentCancelledWithVisit"
  | "mobile.movePaidPrompt"
  | "mobile.rescheduleFinishedDescription"
  | "mobile.completeBooking"
  | "mobile.markNoShow"
  | "mobile.completeAfterStartHint"
  | "mobile.noStatusActions"
  | "mobile.statusUpdateFailed"
  | "mobile.shareAppointment"
  | "mobile.shareConsent"
  | "mobile.shareConsentRequired"
  | "mobile.shareManualDelivery"
  | "mobile.shareSheetOpened"
  | "mobile.shareSheetFailed"
  | "mobile.today"
  | "mobile.todayLoadFailed"
  | "mobile.todayRetry"
  | "mobile.calendar"
  | "mobile.calendarCurrentTime"
  | "mobile.calendarMoreBelow"
  | "mobile.calendarOpenDay"
  | "mobile.calendarMoreBookings"
  | "mobile.calendarCancelledRow"
  | "mobile.calendarCancelledTitle"
  | "mobile.calendarDayBookingsCount"
  | "mobile.calendarSelectDate"
  | "mobile.calendarSelectDays"
  | "mobile.calendarSelectionHint"
  | "mobile.calendarCancelSelection"
  | "mobile.calendarSelectedDatesCount"
  | "mobile.calendarSelectionPrompt"
  | "mobile.calendarSelectionActions"
  | "mobile.calendarOpenClosedDays"
  | "mobile.calendarCloseOpenDays"
  | "mobile.calendarWeeklyAction"
  | "mobile.calendarOpenAndSetSelectedDates"
  | "mobile.calendarChangeSelectedDateHours"
  | "mobile.calendarSetSelectedDatesHours"
  | "mobile.calendarConfigureDatesTitle"
  | "mobile.calendarConfigureDatesDescription"
  | "mobile.calendarConfigureMixedDatesDescription"
  | "mobile.calendarOpenAndSetSelectedDatesTitle"
  | "mobile.calendarOpenAndSetSelectedDatesDescription"
  | "mobile.calendarWeeklyTitle"
  | "mobile.calendarWeeklyDescription"
  | "mobile.calendarWeeklyOpen"
  | "mobile.calendarWeeklyClosed"
  | "mobile.calendarWeeklyApply"
  | "mobile.calendarWeeklySaveFailed"
  | "mobile.calendarBulkOpenTitle"
  | "mobile.calendarBulkCloseTitle"
  | "mobile.calendarBulkOpenDescription"
  | "mobile.calendarBulkCloseDescription"
  | "mobile.calendarBulkConflictSummary"
  | "mobile.calendarBulkSaveFailed"
  | "mobile.calendarBulkInvalidHours"
  | "mobile.calendarBulkApply"
  | "mobile.calendarBulkAppliedDates"
  | "mobile.customers"
  | "mobile.customerSearch"
  | "mobile.customerRecent"
  | "mobile.openCustomerDetails"
  | "mobile.customerEmpty"
  | "mobile.customerSearchEmpty"
  | "mobile.customerLoadFailed"
  | "mobile.customerRetry"
  | "mobile.customerNew"
  | "mobile.customerReturning"
  | "mobile.customerLongAbsent"
  | "mobile.customerLongAbsentRule"
  | "mobile.customerNewRule"
  | "mobile.customerReturningRule"
  | "mobile.customerContact"
  | "mobile.customerEdit"
  | "mobile.customerEditAction"
  | "mobile.customerEditName"
  | "mobile.customerEditPhone"
  | "mobile.customerEditEmail"
  | "mobile.customerEditHint"
  | "mobile.customerEditContactRequired"
  | "mobile.customerEditEmailInvalid"
  | "mobile.customerEditNameInvalid"
  | "mobile.customerEditPhoneInvalid"
  | "mobile.customerEditSaveFailed"
  | "mobile.customerHistory"
  | "mobile.customerHistoryEmpty"
  | "mobile.customerNoteShowMore"
  | "mobile.customerNoteShowLess"
  | "mobile.customerNote"
  | "mobile.customerNoteAdd"
  | "mobile.customerNoteHint"
  | "mobile.customerNotePlaceholder"
  | "mobile.customerRegularDiscount"
  | "mobile.customerRegularDiscountHint"
  | "mobile.customerRegularDiscountSave"
  | "mobile.customerRegularDiscountFailed"
  | "mobile.customerDelete"
  | "mobile.customerDeleteConfirm"
  | "mobile.customerDeleteConfirmAction"
  | "mobile.customerDeleteCancel"
  | "mobile.customerDeleteSaving"
  | "mobile.customerDeleteFailed"
  | "mobile.customerBooking"
  | "mobile.customerVisitCount"
  | "mobile.customerNoContact"
  | "mobile.customerLastVisit"
  | "mobile.customerNoVisitsYet"
  | "mobile.calendarClosed"
  | "mobile.calendarClosedDescription"
  | "mobile.calendarDaySettings"
  | "mobile.calendarLoadFailed"
  | "mobile.calendarLoadFailedDescription"
  | "mobile.calendarDaySettingsDescription"
  | "mobile.calendarDayOpen"
  | "mobile.calendarDayClose"
  | "mobile.calendarDayStart"
  | "mobile.calendarDayEnd"
  | "mobile.calendarDayConflictCount"
  | "mobile.calendarDayConflictDescription"
  | "mobile.calendarDaySaveFailed"
  | "mobile.calendarDayInvalidHours"
  | "mobile.calendarDaySave"
  | "mobile.calendarDayReset"
  | "mobile.calendarDayClosedStatus"
  | "mobile.calendarDayWorkingHours"
  | "mobile.calendarDayResetDone"
  | "mobile.calendarDayClosedSaved"
  | "mobile.calendarDayHoursSaved"
  | "mobile.calendarPrevious"
  | "mobile.calendarNext"
  | "mobile.calendarPreviousWeek"
  | "mobile.calendarNextWeek"
  | "mobile.calendarTapToBook"
  | "mobile.calendarChooseTime"
  | "mobile.calendarBookingTab"
  | "mobile.calendarBreakTab"
  | "mobile.calendarDayView"
  | "mobile.calendarWeekView"
  | "mobile.calendarMonthView"
  | "mobile.calendarPreviousMonth"
  | "mobile.calendarNextMonth"
  | "mobile.monthBookings"
  | "mobile.monthBlocks"
  | "mobile.monthNoBookings"
  | "mobile.weekBookings"
  | "mobile.weekNoBookings"
  | "mobile.calendarWorkload"
  | "mobile.calendarLoadLow"
  | "mobile.calendarLoadMedium"
  | "mobile.calendarLoadHigh"
  | "mobile.profile"
  | "mobile.newBooking"
  | "mobile.newBookingNoticeTitle"
  | "mobile.newBookingNoticeDescription"
  | "mobile.newBookingNoticeClose"
  | "mobile.bookingWithCustomer"
  | "mobile.bookingWithoutCustomer"
  | "mobile.customerlessDescription"
  | "mobile.customerlessTitle"
  | "mobile.customerlessTitlePlaceholder"
  | "mobile.customerlessTitleRequired"
  | "mobile.customerlessDurationInvalid"
  | "mobile.customerlessEndsNextDay"
  | "mobile.customerlessConflict"
  | "mobile.customerlessConflictYes"
  | "mobile.customerlessEditTitle"
  | "mobile.customerlessDeleteConfirm"
  | "mobile.customerlessDeleted"
  | "mobile.manualBookingTitle"
  | "mobile.manualBookingDescription"
  | "mobile.manualBookingTimeDescription"
  | "mobile.manualBookingCustomerDescription"
  | "mobile.manualBookingReviewDescription"
  | "mobile.manualBookingStepTime"
  | "mobile.manualBookingStepCustomer"
  | "mobile.manualBookingStepReview"
  | "mobile.manualBookingExistingCustomer"
  | "mobile.manualBookingNewCustomer"
  | "mobile.manualBookingSearchCustomer"
  | "mobile.manualBookingSearchHint"
  | "mobile.manualBookingNoCustomers"
  | "mobile.manualBookingCustomerName"
  | "mobile.manualBookingCustomerEmail"
  | "mobile.manualBookingCustomerPhone"
  | "mobile.manualBookingService"
  | "mobile.manualBookingServices"
  | "mobile.manualBookingAddService"
  | "mobile.manualBookingSummaryTime"
  | "mobile.manualBookingSummaryPhone"
  | "mobile.manualBookingSummaryClient"
  | "mobile.manualBookingChooseService"
  | "mobile.manualBookingMoveServiceUp"
  | "mobile.manualBookingMoveServiceDown"
  | "mobile.manualBookingRemoveService"
  | "mobile.manualBookingAddOneMore"
  | "mobile.manualBookingRemoveOne"
  | "mobile.manualBookingNoServicesSelected"
  | "mobile.manualBookingServicesRequired"
  | "mobile.manualBookingServiceLimitReached"
  | "mobile.manualBookingCurrencyMismatch"
  | "mobile.manualBookingTotal"
  | "mobile.manualBookingServicePrice"
  | "mobile.manualBookingEditPriceHint"
  | "mobile.linePrice"
  | "mobile.lineTotal"
  | "mobile.linePriceInvalid"
  | "mobile.manualBookingDiscount"
  | "mobile.manualBookingDiscountInvalid"
  | "mobile.manualBookingListTotal"
  | "mobile.manualBookingDiscountAmount"
  | "mobile.manualBookingFinalTotal"
  | "mobile.manualBookingDate"
  | "mobile.manualBookingTime"
  | "mobile.manualBookingNoSlots"
  | "mobile.closedDayTitle"
  | "mobile.closedDayDescription"
  | "mobile.closedDayOpen"
  | "mobile.slotsShowAllTimes"
  | "mobile.slotsShowGridTimes"
  | "mobile.slotsGridHint"
  | "mobile.slotsNoGridTimes"
  | "mobile.manualBookingDuration"
  | "mobile.manualBookingPrice"
  | "mobile.manualBookingNote"
  | "mobile.manualBookingNotePlaceholder"
  | "mobile.manualBookingCreate"
  | "mobile.manualBookingCreated"
  | "mobile.manualBookingNameRequired"
  | "mobile.manualBookingPopularCustomers"
  | "mobile.manualBookingChooseCustomer"
  | "mobile.manualBookingEditInCustomers"
  | "mobile.manualBookingEmailInvalid"
  | "mobile.manualBookingDateInvalid"
  | "mobile.manualBookingTimeRequired"
  | "mobile.manualBookingDurationInvalid"
  | "mobile.manualBookingPriceInvalid"
  | "mobile.manualBookingConflict"
  | "mobile.manualBookingLoadFailed"
  | "mobile.bookings"
  | "mobile.expectedRevenue"
  | "mobile.receivedRevenue"
  | "mobile.todayExpectedRevenue"
  | "mobile.finances"
  | "mobile.financeSummaryTitle"
  | "mobile.financeIncome"
  | "mobile.financeActual"
  | "mobile.financeActualDescription"
  | "mobile.financeProfitUnavailable"
  | "mobile.financeShowDetails"
  | "mobile.financeHideDetails"
  | "mobile.financeAppointments"
  | "mobile.financePreviousMonth"
  | "mobile.financeNextMonth"
  | "mobile.financeMonthlyRange"
  | "mobile.financeCustomRange"
  | "mobile.financeFromDate"
  | "mobile.financeToDate"
  | "mobile.financeExpected"
  | "mobile.financeExpectedDescription"
  | "mobile.financeCompletedAppointments"
  | "mobile.financeUpcomingAppointments"
  | "mobile.financeCanceledAppointments"
  | "mobile.financeNoShowAppointments"
  | "mobile.financeEmpty"
  | "mobile.financeLoadFailed"
  | "mobile.financeRetry"
  | "mobile.financeNewCustomers"
  | "mobile.financeReturningCustomers"
  | "mobile.financeBookedHours"
  | "mobile.financeWeeklyIncome"
  | "mobile.financeNoReceivedIncome"
  | "mobile.profileWorkingDays"
  | "mobile.profileShareBooking"
  | "mobile.profileShareFailed"
  | "mobile.profileWorkingHours"
  | "mobile.profileGroupBusiness"
  | "workspace.publicPageGroup"
  | "workspace.publicPageHint"
  | "workspace.publicAddress"
  | "workspace.publicAbout"
  | "workspace.publicInstagram"
  | "workspace.publicInstagramHint"
  | "workspace.publicCancellationPolicy"
  | "workspace.publicNotSet"
  | "workspace.publicInstagramInvalid"
  | "workspace.publicPageTooLong"
  | "mobile.profileGroupApp"
  | "mobile.profileBookingIntervalRow"
  | "booking.chooseServiceFirst"
  | "booking.otherDate"
  | "mobile.profileBookingInterval"
  | "mobile.profileOpenBooking"
  | "mobile.notificationsTitle"
  | "mobile.notificationsDescription"
  | "mobile.notificationsOn"
  | "mobile.notificationsOff"
  | "mobile.notificationsEnable"
  | "mobile.notificationsOpenSettings"
  | "mobile.notificationsDeniedHint"
  | "mobile.notificationsMorningSummary"
  | "mobile.notificationsMorningSummaryHint"
  | "mobile.notificationsCloseDay"
  | "mobile.notificationsCloseDayHint"
  | "mobile.paymentReceived"
  | "mobile.visitDiscount"
  | "mobile.tip"
  | "mobile.tipInvalid"
  | "mobile.checkoutToPay"
  | "mobile.checkoutWithoutDiscount"
  | "mobile.checkoutPaidEarlier"
  | "mobile.checkoutAutomaticTip"
  | "mobile.paymentAmountHint"
  | "mobile.paymentAmountInvalid"
  | "mobile.paymentSave"
  | "mobile.paymentSaved"
  | "mobile.paymentSaveFailed"
  | "mobile.paymentAmountLabel"
  | "mobile.paymentMethodCash"
  | "mobile.paymentMethodCard"
  | "mobile.paymentMethodQr"
  | "mobile.paymentMethodTransfer"
  | "mobile.paymentMethodUnspecified"
  | "mobile.paymentMethodRequired"
  | "mobile.paymentAccept"
  | "mobile.paymentPaidOf"
  | "mobile.paymentAddMore"
  | "mobile.paymentAutomaticDiscount"
  | "mobile.paymentFinishFree"
  | "mobile.visitCompletedTitle"
  | "mobile.visitCompletedReceived"
  | "mobile.visitCompletedBack"
  | "mobile.paymentVoid"
  | "mobile.paymentVoided"
  | "mobile.paymentVoidFailed"
  | "mobile.paymentsLoadFailed"
  | "mobile.eetRow"
  | "mobile.placesRow"
  | "mobile.placesNone"
  | "mobile.placesHint"
  | "mobile.placesAdd"
  | "mobile.placesEmpty"
  | "mobile.placeEdit"
  | "mobile.placeNew"
  | "mobile.placeName"
  | "mobile.placeNamePlaceholder"
  | "mobile.placeColor"
  | "mobile.placeDelete"
  | "mobile.placeDeleteConfirm"
  | "mobile.placeSaveFailed"
  | "mobile.placeNameInvalid"
  | "mobile.placeLimit"
  | "mobile.placeField"
  | "mobile.placeFieldHint"
  | "mobile.placeNoneOption"
  | "mobile.placeChangeFailed"
  | "mobile.placeColorGreen"
  | "mobile.placeColorBlue"
  | "mobile.placeColorRaspberry"
  | "mobile.placeColorOrange"
  | "mobile.placeColorTeal"
  | "mobile.eetOn"
  | "mobile.eetOff"
  | "mobile.eetTitle"
  | "mobile.eetDescription"
  | "mobile.eetEicLabel"
  | "mobile.eetEicInvalid"
  | "mobile.eetUnitLabel"
  | "mobile.eetUnitInvalid"
  | "mobile.eetEnvironmentLabel"
  | "mobile.eetEnvironmentProduction"
  | "mobile.eetEnvironmentPlayground"
  | "mobile.eetCertificateTitle"
  | "mobile.eetCertificateHint"
  | "mobile.eetCertificateNone"
  | "mobile.eetCertificateValid"
  | "mobile.eetCertificatePassword"
  | "mobile.eetCertificatePick"
  | "mobile.eetCertificateUploaded"
  | "mobile.eetCertificateWrong"
  | "mobile.eetCertificateExpired"
  | "mobile.eetCertificateFailed"
  | "mobile.eetEnabledLabel"
  | "mobile.eetEnabledHint"
  | "mobile.eetErrorCertificateMismatch"
  | "mobile.eetPaymentPending"
  | "mobile.eetPaymentConfirmed"
  | "mobile.eetPaymentRejected"
  | "mobile.nextBooking"
  | "mobile.calendarManualBooking"
  | "mobile.calendarOnlineBooking"
  | "mobile.calendarStateNow"
  | "mobile.calendarStateUnclosed"
  | "mobile.todayNowUntil"
  | "mobile.todayNextIn"
  | "mobile.todayUnclosed"
  | "mobile.todayCloseVisit"
  | "mobile.todayVisitDone"
  | "mobile.todayProgress"
  | "mobile.calendarBreak"
  | "mobile.noBookingsToday"
  | "mobile.noBookingsOnDay"
  | "mobile.daySchedule"
  | "mobile.firstService"
  | "mobile.manualBookingChooseServiceFirst"
  | "mobile.manualBookingLastServiceHint"
  | "mobile.noServices"
  | "mobile.workingHours"
  | "mobile.publicBookingLink"
  | "mobile.publicBookingDescription"
  | "mobile.settings"
  | "mobile.personalBlocks"
  | "mobile.personalBlockEmpty"
  | "mobile.personalBlockTitle"
  | "mobile.personalBlockEditTitle"
  | "mobile.personalBlockDescription"
  | "mobile.personalBlockDate"
  | "mobile.personalBlockDatePlaceholder"
  | "mobile.personalBlockDateInvalid"
  | "mobile.personalBlockStart"
  | "mobile.personalBlockEnd"
  | "mobile.personalBlockTimePlaceholder"
  | "mobile.personalBlockTimeInvalid"
  | "mobile.personalBlockEndBeforeStart"
  | "mobile.personalBlockReason"
  | "mobile.personalBlockReasonPlaceholder"
  | "mobile.personalBlockCreate"
  | "mobile.personalBlockSaveChanges"
  | "mobile.personalBlockAdd"
  | "mobile.personalBlockDelete"
  | "mobile.personalBlockDeleteConfirm"
  | "mobile.personalBlockOverlap"
  | "mobile.personalBlockCreated"
  | "mobile.personalBlockUpdated"
  | "mobile.personalBlockDeleted"
  | "mobile.datePickerChoose"
  | "mobile.datePickerToday"
  | "mobile.datePickerPreviousMonth"
  | "mobile.datePickerNextMonth"
  | "mobile.services"
  | "mobile.servicesDescription"
  | "mobile.serviceAdd"
  | "mobile.serviceEdit"
  | "mobile.serviceArchive"
  | "mobile.serviceRestore"
  | "mobile.serviceEmpty"
  | "mobile.serviceActive"
  | "mobile.serviceArchived"
  | "mobile.serviceName"
  | "mobile.serviceChoose"
  | "mobile.serviceSearch"
  | "mobile.serviceSearchClear"
  | "mobile.serviceSearchEmpty"
  | "mobile.serviceFiltersClear"
  | "mobile.serviceCategory"
  | "mobile.serviceCategoryHint"
  | "mobile.serviceCategoryPlaceholder"
  | "mobile.serviceAllCategories"
  | "mobile.serviceUncategorized"
  | "mobile.serviceActions"
  | "mobile.serviceCategoryOrder"
  | "mobile.serviceCategoryOrderHint"
  | "mobile.serviceCategoryMoveUp"
  | "mobile.serviceCategoryMoveDown"
  | "mobile.serviceCategoryOrderSave"
  | "mobile.serviceArchiveEmpty"
  | "mobile.serviceDescription"
  | "mobile.serviceDuration"
  | "mobile.servicePrice"
  | "mobile.serviceCurrency"
  | "mobile.serviceBufferBefore"
  | "mobile.serviceBufferAfter"
  | "mobile.serviceSortOrder"
  | "mobile.serviceSectionMain"
  | "mobile.serviceSectionTimePrice"
  | "mobile.serviceSectionMore"
  | "mobile.serviceSortOrderHint"
  | "mobile.serviceBufferHint"
  | "mobile.serviceBookingStep"
  | "mobile.serviceBookingStepDefault"
  | "mobile.serviceBookingStepHint"
  | "mobile.serviceBookingStepInvalid"
  | "mobile.serviceCategoryNewPlaceholder"
  | "mobile.serviceSourceLanguage"
  | "mobile.serviceTranslationReviewHint"
  | "mobile.serviceTranslationQuotaWarning"
  | "mobile.serviceTranslationQuotaExceeded"
  | "mobile.serviceTranslateWithAi"
  | "mobile.serviceTranslationLoading"
  | "mobile.serviceTranslationFailed"
  | "mobile.serviceTranslationNameRequired"
  | "mobile.serviceTranslationsShow"
  | "mobile.serviceTranslationsHide"
  | "mobile.serviceTranslationsTitle"
  | "mobile.serviceSave"
  | "mobile.serviceCreate"
  | "mobile.serviceArchiveConfirm"
  | "mobile.serviceLoadFailed"
  | "mobile.serviceNameInvalid"
  | "mobile.serviceDurationInvalid"
  | "mobile.durationNoTime"
  | "mobile.visitDuration"
  | "mobile.visitDurationHint"
  | "mobile.visitDurationRequired"
  | "mobile.visitDurationConflictConfirm"
  | "booking.addTimedService"
  | "mobile.servicePriceInvalid"
  | "mobile.serviceCurrencyInvalid"
  | "mobile.serviceBufferInvalid"
  | "mobile.serviceDescriptionInvalid"
  | "mobile.serviceSortOrderInvalid"
  | "mobile.signOut"
  | "mobile.deleteAccount"
  | "mobile.deleteAccountDescription"
  | "mobile.deleteAccountConfirm"
  | "mobile.deleteAccountConfirmDescription"
  | "mobile.deleteAccountFailed"
  | "booking.description"
  | "booking.loadingContext"
  | "booking.unavailableTitle"
  | "booking.unavailableDescription"
  | "booking.unavailable"
  | "booking.availabilityFailed"
  | "booking.submitFailed"
  | "booking.bookingWith"
  | "booking.chooseService"
  | "booking.searchServices"
  | "booking.selectedServices"
  | "booking.removeService"
  | "booking.remove"
  | "booking.totalDuration"
  | "booking.totalPrice"
  | "booking.categoryOther"
  | "booking.noMatchingServices"
  | "booking.noServices"
  | "booking.slotNoLongerAvailable"
  | "booking.tooManyPendingRequests"
  | "booking.chooseDate"
  | "booking.chooseTime"
  | "booking.yourDetails"
  | "booking.name"
  | "booking.email"
  | "booking.emailRequired"
  | "booking.emailInvalid"
  | "booking.emailNotificationNotice"
  | "booking.phone"
  | "booking.note"
  | "booking.confirm"
  | "booking.confirmed"
  | "booking.requestReceived"
  | "booking.autoConfirmedNotice"
  | "booking.pendingConfirmation"
  | "booking.close"
  | "booking.autoConfirmedNoticeNoEmail"
  | "booking.whatNext"
  | "booking.nextPending"
  | "booking.nextConfirmed"
  | "booking.nextChange"
  | "booking.addToCalendar"
  | "booking.openMap"
  | "booking.bookAnother"
  | "booking.timeZoneNotice"
  | "booking.privacyPolicy"
  | "booking.metaTitle"
  | "booking.metaDescription"
  | "booking.metaDescriptionGeneric"
  | "booking.ogBookOnline"
  | "booking.openInMaps"
  | "booking.openInstagram"
  | "booking.cancellationPolicy"
  | "booking.noSlots"
  | "booking.selectService"
  | "booking.selectTime"
  | "booking.required"
  | "booking.loadingSlots"
  | "booking.nameRequired"
  | "booking.chooseAnotherDate"
  | "booking.availableTimesForDate"
  | "booking.noSlotsForDate"
  | "booking.requiredHint"
  | "booking.optional"
  | "booking.nearestFree"
  | "booking.pick"
  | "booking.dayFull"
  | "booking.nextFreeDay"
  | "booking.noFreeTimeSoon"
  | "booking.chooseSlot"
  | "booking.stepOf"
  | "booking.back"
  | "booking.change"
  | "booking.continue"
  | "booking.toTime"
  | "booking.recommended"
  | "booking.allCategories"
  | "booking.priceFrom"
  | "booking.selectedCount"
  | "booking.showSelected"
  | "booking.morning"
  | "booking.afternoon"
  | "booking.evening"
  | "booking.addNote"
  | "booking.where"
  | "booking.searchResults"
  | "booking.descriptionNoEmail"
  | "booking.emailNoticeNoEmail"
  | "booking.phoneRequired"
  | "booking.phoneInvalid"
  | "booking.manageUnavailableTitle"
  | "booking.manageUnavailable"
  | "booking.manageDescription"
  | "booking.manageConfirm"
  | "booking.manageCancel"
  | "booking.manageCancelPrompt"
  | "booking.manageCancelConfirm"
  | "booking.manageKeepBooking"
  | "booking.managePending"
  | "booking.manageConfirmed"
  | "booking.manageCancelled"
  | "booking.manageCompleted"
  | "booking.manageActionFailed"
  | "booking.manageStarted";

export type Messages = Record<MessageKey, string>;

const messages: Record<SupportedLocale, Messages> = {
  ru: {
    "common.appName": "Chvilio",
    "common.language": "Язык",
    "common.save": "Сохранить",
    "common.cancel": "Отмена",
    "common.back": "Назад",
    "common.next": "Продолжить",
    "common.retry": "Повторить",
    "common.loading": "Загрузка…",
    "common.done": "Готово",
    "common.close": "Закрыть",
    "common.edit": "Изменить",
    "common.delete": "Удалить",
    "common.error":
      "Не удалось завершить действие. Повторите попытку через несколько секунд.",
    "auth.emailLabel": "Email",
    "auth.passwordLabel": "Пароль",
    "auth.passwordHint": "Не менее 8 символов",
    "auth.requiredHint": "Поля со знаком * обязательны.",
    "auth.showPassword": "Показать пароль",
    "auth.hidePassword": "Скрыть пароль",
    "auth.signIn": "Войти",
    "auth.signInTitle": "С возвращением",
    "auth.signInPrompt": "Уже есть аккаунт? Войти",
    "auth.signUp": "Создать аккаунт",
    "auth.signUpTitle": "Создайте аккаунт мастера",
    "auth.signUpPrompt": "Нет аккаунта? Зарегистрироваться",
    "auth.emailInvalid": "Введите корректный email.",
    "auth.passwordTooShort": "Пароль должен содержать не менее 8 символов.",
    "auth.invalidCredentials":
      "Не удалось войти. Проверьте email и пароль, затем попробуйте ещё раз.",
    "auth.accountExists": "Этот email уже зарегистрирован. Попробуйте войти.",
    "auth.networkError":
      "Не удалось подключиться. Проверьте интернет и повторите попытку.",
    "auth.sessionRestoreFailed":
      "Не удалось восстановить сессию. Войдите ещё раз.",
    "auth.signOutFailed": "Не удалось выйти из аккаунта. Повторите попытку.",
    "auth.confirmationTitle": "Подтвердите ваш email",
    "auth.confirmationCallbackFailed":
      "Не удалось открыть ссылку. Она могла устареть, уже быть использована или открыта на другом устройстве. Запросите новое письмо в приложении, которым пользуетесь сейчас.",
    "auth.confirmationDescription":
      "Мы отправили ссылку для подтверждения. Откройте письмо, подтвердите аккаунт и вернитесь в приложение.",
    "auth.confirmationEmailLabel": "Письмо отправлено на",
    "auth.confirmationBackToSignIn": "Перейти ко входу",
    "auth.forgotPassword": "Забыли пароль?",
    "auth.recoveryTitle": "Восстановление пароля",
    "auth.recoveryDescription":
      "Введите email. Если аккаунт может получить это письмо, мы отправим ссылку. Откройте её на том же устройстве и в том же браузере, где запросили восстановление.",
    "auth.sendRecovery": "Отправить ссылку",
    "auth.resendConfirmation": "Отправить подтверждение повторно",
    "auth.resendWait": "Повторить через",
    "auth.seconds": "с",
    "auth.emailRequestSent":
      "Если на этот адрес можно отправить письмо, ссылка уже в пути. Проверьте почту и папку «Спам».",
    "auth.newPasswordTitle": "Новый пароль",
    "auth.newPasswordDescription":
      "Задайте новый пароль, чтобы восстановить доступ к аккаунту.",
    "auth.confirmPassword": "Повторите новый пароль",
    "auth.savePassword": "Сохранить пароль",
    "auth.passwordMismatch": "Пароли не совпадают.",
    "auth.samePassword": "Новый пароль должен отличаться от текущего.",
    "auth.passwordUpdateFailed":
      "Не удалось сохранить пароль. Попробуйте ещё раз или запросите новую ссылку.",
    "auth.passwordSaved":
      "Пароль сохранён. Можно продолжить работу в приложении.",
    "auth.emailNotConfirmed":
      "Email ещё не подтверждён. Откройте ссылку из письма и попробуйте войти снова.",
    "crash.appTitle": "Что-то пошло не так",
    "crash.appDescription":
      "Приложение неожиданно остановилось. Нажмите «Повторить», чтобы перезапустить его. Ваши данные в безопасности.",
    "crash.tabTitle": "Этот раздел не удалось показать",
    "crash.tabDescription":
      "Остальные разделы работают. Повторите попытку или перейдите в другой раздел.",
    "workspace.loadFailedTitle": "Не удалось загрузить рабочее пространство",
    "workspace.loadFailedDescription":
      "Проверьте подключение к интернету и повторите попытку.",
    "workspace.setupEyebrow": "ПЕРВОНАЧАЛЬНАЯ НАСТРОЙКА",
    "workspace.setupTitle": "Настроим онлайн-запись",
    "workspace.setupDescription":
      "Три коротких шага: как вас зовут, первая услуга и рабочие часы. Всё можно изменить позже.",
    "workspace.namePlaceholder": "Имя или название салона",
    "workspace.slugPlaceholder": "Ссылка на запись",
    "workspace.servicePlaceholder": "Первая услуга",
    "workspace.pricePlaceholder": "Цена в Kč",
    "workspace.durationPlaceholder": "Длительность, минут",
    "workspace.bookingIntervalLabel": "Интервал начала онлайн-записи",
    "workspace.bookingAutoConfirmLabel":
      "Подтверждать онлайн-записи автоматически",
    "workspace.bookingAutoConfirmHint":
      "Клиент сразу получает подтверждённую запись. Если выключено, каждая заявка ждёт вашего подтверждения.",
    "workspace.bookingIntervalHelp":
      "Шаг задаёт время начала онлайн-записи. При создании записи вы сначала видите те же времена, а любое время с шагом 15 минут доступно по кнопке «Другое время». Длительность задаётся отдельно у каждой услуги.",
    "workspace.bookingInterval15": "Каждые 15 мин",
    "workspace.bookingInterval30": "Каждые 30 мин",
    "workspace.bookingInterval45": "Каждые 45 мин",
    "workspace.bookingInterval60": "Каждый час",
    "workspace.bookingInterval90": "Каждые 1 ч 30 мин",
    "workspace.bookingIntervalCustom": "Другой шаг",
    "workspace.bookingIntervalCustomLabel": "Шаг записи в минутах",
    "workspace.bookingIntervalCustomPlaceholder": "От 5 до 420 минут",
    "workspace.bookingIntervalCustomHelp":
      "Укажите значение, кратное 5 минутам (от 5 до 420).",
    "workspace.bookingIntervalPreview":
      "Варианты для онлайн-записи будут появляться каждые {duration}.",
    "workspace.bookingNoticeLabel": "Когда закрывать запись для клиентов",
    "workspace.bookingNoticeHelp":
      "Укажите, за сколько до начала клиент уже не сможет записаться. Это правило влияет только на онлайн-запись.",
    "workspace.bookingNoticeNoLimit": "Без ограничений",
    "workspace.bookingNotice1Hour": "1 час",
    "workspace.bookingNotice2Hours": "2 часа",
    "workspace.bookingNotice4Hours": "4 часа",
    "workspace.bookingNotice12Hours": "12 часов",
    "workspace.bookingNotice24Hours": "24 часа",
    "workspace.bookingNoticeCustom": "Своё время",
    "workspace.bookingNoticeCustomLabel": "Минимум минут до начала",
    "workspace.bookingNoticeCustomPlaceholder": "От 15 до 10080 минут",
    "workspace.bookingNoticeCustomHelp":
      "Введите число, кратное 15 минутам. Максимум — 7 дней.",
    "workspace.bookingNoticeInvalid":
      "Укажите от 0 до 10080 минут с шагом 15 минут.",
    "workspace.startTimeLabel": "Начало рабочего дня",
    "workspace.endTimeLabel": "Конец рабочего дня",
    "workspace.workingDaysLabel": "Рабочие дни",
    "workspace.dayMonday": "Пн",
    "workspace.dayTuesday": "Вт",
    "workspace.dayWednesday": "Ср",
    "workspace.dayThursday": "Чт",
    "workspace.dayFriday": "Пт",
    "workspace.daySaturday": "Сб",
    "workspace.daySunday": "Вс",
    "workspace.setupRequiredFields":
      "Заполните название, ссылку на запись и услугу.",
    "workspace.slugPreviewLabel": "Ссылка для клиентов",
    "workspace.slugHint":
      "Мы предложим ссылку по имени. Её можно изменить: латиница, цифры и дефис.",
    "workspace.setupRequiredService": "Укажите название услуги.",
    "workspace.setupRequiredMaster": "Укажите имя и ссылку на запись.",
    "workspace.setupFailed":
      "Не удалось сохранить настройки. Проверьте данные и повторите попытку.",
    "workspace.setupInvalidSlug":
      "Ссылка должна содержать только латинские буквы, цифры и дефисы.",
    "workspace.setupInvalidService": "Проверьте название услуги и цену.",
    "workspace.priceInvalid": "Введите корректную цену не меньше 0 Kč.",
    "workspace.durationInvalid":
      "Введите целую длительность услуги от 1 до 1440 минут.",
    "workspace.bookingIntervalInvalid":
      "Укажите шаг от 5 до 420 минут, кратный 5.",
    "workspace.workingDaysInvalid": "Выберите хотя бы один рабочий день.",
    "workspace.scheduleInvalid":
      "Введите время в формате ЧЧ:ММ. Конец дня должен быть позже начала.",
    "workspace.setupSaving": "Сохранение…",
    "workspace.setupSave": "Сохранить и продолжить",
    "workspace.settingsTitle": "Рабочее пространство",
    "workspace.settingsDescription":
      "Измените название, ссылку, шаг и срок закрытия онлайн-записи. Рабочие дни и паузы настраиваются в календаре.",
    "workspace.settingsSlugHint":
      "Смена ссылки отключит старую ссылку для записи. Ссылки управления существующими записями продолжат работать.",
    "workspace.settingsEdit": "Изменить настройки",
    "workspace.settingsName": "Имя или название салона",
    "workspace.settingsSlug": "Ссылка для записи",
    "workspace.settingsSave": "Сохранить настройки",
    "workspace.settingsSaving": "Сохранение…",
    "workspace.settingsNameInvalid":
      "Название должно содержать от 1 до 120 символов.",
    "workspace.settingsSlugTaken":
      "Эта ссылка уже используется. Выберите другую.",
    "workspace.settingsAdvancedSchedule":
      "Расписание содержит особые часы или перерывы. Пока его нельзя изменить здесь.",
    "workspace.settingsSaveFailed":
      "Не удалось сохранить настройки. Попробуйте ещё раз.",
    "workspace.setupStepMaster": "Имя и ссылка",
    "workspace.setupStepMasterDescription":
      "Так вас увидят клиенты на странице записи.",
    "workspace.setupStepService": "Первая услуга",
    "workspace.setupStepServiceDescription":
      "Добавьте услугу, которую клиенты смогут выбрать при записи.",
    "workspace.aiTranslationNotice":
      "Позже приложение сможет предложить переводы услуги с помощью ИИ. Это только черновики: ИИ может ошибиться, поэтому проверьте и при необходимости измените перевод перед сохранением.",
    "workspace.setupStepSchedule": "Рабочие дни и часы",
    "workspace.setupStepScheduleDescription":
      "Выберите дни и общий интервал, когда вы принимаете клиентов.",
    "workspace.setupCompleteTitle": "Онлайн-запись готова",
    "workspace.setupCompleteDescription":
      "Отправьте ссылку клиентам, например в Instagram или WhatsApp: они сами выберут услугу и время.",
    "workspace.setupOpenDashboard": "Перейти к записям",
    "workspace.setupOpenBooking": "Открыть страницу записи",
    "workspace.setupNext": "Продолжить",
    "workspace.setupBack": "Назад",
    "workspace.setupFinish": "Готово",
    "workspace.setupShareLink": "Отправить ссылку клиентам",
    "workspace.serviceExamplePlaceholder": "Например, маникюр с покрытием",
    "workspace.nameExamplePlaceholder": "Например, Анна Новак или Studio Anna",
    "mobile.description": "Записи, клиенты и онлайн-запись в одном приложении.",
    "mobile.demoMode": "Демо-режим",
    "mobile.pushPrimerLater": "Не сейчас",
    "mobile.pushPrimerEnable": "Включить уведомления",
    "mobile.pushPrimerBody":
      "Сообщим, когда клиент запишется или отменит визит, утром покажем план дня, а вечером напомним отметить визиты. Без рекламы.",
    "mobile.pushPrimerTitle": "Уведомления",
    "mobile.firstStepNotifications": "Включите уведомления о новых записях",
    "mobile.firstStepPublicPage": "Укажите адрес для клиентов",
    "mobile.firstStepServices": "Добавьте все свои услуги",
    "mobile.firstStepShareLink": "Отправьте ссылку на запись клиентам",
    "mobile.firstStepsHide": "Скрыть первые шаги",
    "mobile.firstStepsProgress": "Готово {done} из {total}",
    "mobile.firstStepsTitle": "Первые шаги",
    "mobile.todaySchedule": "Расписание на сегодня",
    "mobile.freeSlots": "Свободные окна",
    "mobile.freeSlotsDescription": "Выберите услугу, дату и свободное время.",
    "mobile.freeSlotsChooseService": "Выберите услугу",
    "mobile.freeSlotsChooseDate": "Доступные дни",
    "mobile.freeSlotsChooseTime": "Свободное время",
    "mobile.freeSlotsNoAvailability":
      "В этом месяце нет доступных окон для выбранной услуги.",
    "mobile.freeSlotsNoSlots":
      "На выбранную дату нет свободных окон. Выберите другой день.",
    "mobile.freeSlotsLoadFailed":
      "Не удалось загрузить свободные окна. Попробуйте ещё раз.",
    "mobile.freeSlotsBook": "Записать клиента",
    "mobile.freeSlotsShareTab": "Поделиться",
    "mobile.freeSlotsBookTab": "Найти и записать",
    "mobile.freeSlotsShareDescription": "Свободное время на ближайшие 14 дней.",
    "mobile.freeSlotsShareAvailabilityNote":
      "Время начала зависит от выбранной услуги.",
    "mobile.freeSlotsShareAction": "Поделиться расписанием",
    "mobile.freeSlotsShareNoAvailability":
      "В ближайшие 14 дней нет свободных окон.",
    "mobile.freeSlotsShareFailed": "Не удалось открыть меню отправки.",
    "mobile.freeSlotsShareOpened":
      "Выберите приложение, чтобы отправить расписание.",
    "mobile.freeSlotsShareDownloaded":
      "Изображение скачано. Теперь его можно отправить через приложение для сообщений.",
    "mobile.freeSlotsSharePeriod": "Период публикации",
    "mobile.freeSlotsShareStartDate": "С даты",
    "mobile.freeSlotsShareEndDate": "По дату",
    "mobile.freeSlotsShareRangeLimit": "Можно выбрать период до 90 дней.",
    "mobile.freeSlotsShareInvalidRange":
      "Дата окончания не может быть раньше даты начала.",
    "mobile.freeSlotsShareRangeTooLong":
      "Период не может быть длиннее 90 дней.",
    "mobile.freeSlotsShareFormat": "Формат",
    "mobile.freeSlotsShareTextFormat": "Текст",
    "mobile.freeSlotsShareGraphicFormat": "Изображение",
    "mobile.freeSlotsSharePreview": "Предпросмотр",
    "mobile.freeSlotsShareGraphicTitle": "Свободное время для записи",
    "mobile.freeSlotsShareBookingLink": "Запись онлайн",
    "mobile.bookingRequests": "Заявки",
    "mobile.bookingRequestsHint": "Ожидают подтверждения",
    "mobile.waitingList": "Лист ожидания",
    "mobile.waitingListAdd": "Добавить в лист ожидания",
    "mobile.waitingListAddExisting": "Добавить существующего клиента",
    "mobile.waitingListAddNew": "Создать нового клиента",
    "mobile.waitingListEdit": "Запись в листе ожидания",
    "mobile.waitingListCustomer": "Клиент или новый контакт",
    "mobile.waitingListSearchCustomerLabel": "Поиск клиента",
    "mobile.waitingListSearchCustomer":
      "Введите имя, телефон или email для поиска клиента",
    "mobile.waitingListCustomerName": "Имя клиента",
    "mobile.waitingListSelectedCustomer": "Выбран клиент: {name}",
    "mobile.waitingListEmail": "Email клиента",
    "mobile.waitingListPhone": "Телефон клиента",
    "mobile.waitingListContactRequired":
      "Для нового контакта укажите email или телефон.",
    "mobile.waitingListBookingPartialFailure":
      "Запись создана, но статус в листе ожидания не обновлён. Проверьте список.",
    "mobile.waitingListService": "Услуга",
    "mobile.waitingListDate": "Желаемая дата",
    "mobile.waitingListFrom": "Время с",
    "mobile.waitingListTo": "Время до",
    "mobile.waitingListNote": "Заметка",
    "mobile.waitingListEmpty": "Лист ожидания пока пуст.",
    "mobile.waitingListLoadFailed": "Не удалось загрузить лист ожидания.",
    "mobile.waitingListStale":
      "Не удалось обновить. Показаны последние загруженные данные.",
    "mobile.waitingListSaveFailed": "Не удалось сохранить изменения.",
    "mobile.waitingListDuplicateCustomer":
      "Клиент с таким email или телефоном уже существует. Найдите и выберите его в списке.",
    "mobile.waitingListRemoveAll": "Удалить все",
    "mobile.waitingListRemoveAllPrompt":
      "Удалить все активные записи ({count})? Их история сохранится.",
    "mobile.waitingListRemoveAllConfirm": "Удалить все записи",
    "mobile.waitingListRemovePrompt": "Удалить {name} из листа ожидания?",
    "mobile.waitingListStatusActive": "Ожидает",
    "mobile.waitingListStatusBooked": "Записан",
    "mobile.waitingListStatusRemoved": "Удалён",
    "mobile.waitingListMatches": "Клиенты из листа ожидания",
    "mobile.waitingListMatchesDescription":
      "Эти клиенты выбрали ту же услугу и подходят по времени. Выберите клиента и подтвердите свободный слот.",
    "mobile.waitingListMatchesEmpty":
      "Подходящих клиентов для этого времени нет.",
    "mobile.waitingListBook": "Записать клиента",
    "mobile.bookingRequestsEmpty": "Новых заявок пока нет.",
    "mobile.bookingRequestsLoadFailed":
      "Не удалось загрузить заявки. Попробуйте ещё раз.",
    "mobile.bookingRequestAccept": "Подтвердить",
    "mobile.bookingRequestDecline": "Отклонить",
    "mobile.bookingRequestDeclinePrompt": "Отклонить эту заявку?",
    "mobile.bookingRequestMoveToWaitingList": "В лист ожидания",
    "mobile.bookingRequestMoveToWaitingListPrompt":
      "Заявка будет отклонена, а клиент и услуга добавлены в лист ожидания.",
    "mobile.bookingRequestMoveToWaitingListConfirm": "Перенести",
    "mobile.bookingRequestMovedToWaitingList":
      "Заявка отклонена, клиент добавлен в лист ожидания.",
    "mobile.bookingRequestActionFailed":
      "Не удалось обновить заявку. Возможно, её статус уже изменился. Обновите список.",
    "mobile.bookingRequestUpdated": "Решение по заявке сохранено.",
    "mobile.bookingRequestConfirmed": "Запись подтверждена.",
    "mobile.bookingRequestDeclined": "Заявка отклонена.",
    "mobile.emailState.pending": "В очереди",
    "mobile.emailState.not_configured": "Отправка не настроена",
    "mobile.emailState.processing": "Отправляется",
    "mobile.emailState.accepted_by_provider": "Принято почтовым сервисом",
    "mobile.emailState.superseded": "Уведомление устарело",
    "mobile.emailState.failed": "Не удалось отправить",
    "mobile.emailState.sent": "Доставляется",
    "mobile.emailState.delayed": "Доставка задерживается",
    "mobile.emailState.delivered": "Доставлено на почтовый сервер",
    "mobile.emailState.bounced": "Отклонено почтовым сервером",
    "mobile.emailState.complained": "Помечено как спам",
    "mobile.emailState.suppressed": "Доставка заблокирована",
    "mobile.emailDeliveryRefresh": "Обновить статус",
    "mobile.emailDeliveryTitle": "Письмо клиенту",
    "mobile.emailDeliveryLoadFailed":
      "Не удалось обновить статус письма. Повторите попытку.",
    "mobile.emailDeliveryRecovery":
      "Свяжитесь с клиентом напрямую. Число повторных отправок ограничено.",
    "mobile.emailDeliveryHint":
      "Доставлено означает приём почтовым сервером, а не прочтение письма клиентом.",
    "mobile.emailEventRequest": "Заявка на запись",
    "mobile.emailEventConfirmation": "Подтверждение",
    "mobile.emailEventCancellation": "Отмена",
    "mobile.emailEventDecline": "Заявка отклонена",
    "mobile.bookingRequestEmailNotConfigured":
      "Решение сохранено, но email-доставка пока не настроена. Клиент не получит уведомление, пока ее не включат.",
    "mobile.minutes": "мин",
    "mobile.available": "Свободно",
    "mobile.pending": "Ожидает подтверждения",
    "mobile.confirmed": "Подтверждено",
    "mobile.statusCancelledByCustomer": "Отменено клиентом",
    "mobile.statusCancelledByMaster": "Отменено мастером",
    "mobile.statusCompleted": "Завершено",
    "mobile.statusNoShow": "Клиент не пришёл",
    "mobile.appointmentDetails": "Детали записи",
    "mobile.visitNote": "Заметка к визиту",
    "mobile.visitNotePlaceholder": "Добавьте заметку для следующего визита",
    "mobile.visitNoteSave": "Сохранить заметку",
    "mobile.visitNoteSaved": "Заметка сохранена",
    "mobile.visitNoteSaveFailed": "Не удалось сохранить заметку.",
    "mobile.recurringBooking": "Повторять запись",
    "mobile.recurringBookingHint":
      "Создадим отдельные записи. Максимум — 24 посещения; каждое время проверяется на доступность.",
    "mobile.recurringWeekly": "Каждую неделю",
    "mobile.recurringBiweekly": "Раз в 2 недели",
    "mobile.recurringOccurrenceCount": "Всего посещений (2–24)",
    "mobile.recurringCancelFuture": "Отменить будущие записи серии",
    "mobile.recurringCancelPrompt":
      "Будут отменены только будущие ожидающие подтверждения и подтверждённые записи серии. Завершённые визиты останутся в истории.",
    "mobile.recurringCancelAffectedTitle": "Будут отменены:",
    "mobile.recurringCancelNoFuture": "Будущих записей для отмены нет.",
    "mobile.recurringCancelPreviewFailed":
      "Не удалось загрузить список записей. Повторите попытку перед отменой.",
    "mobile.recurringCancelRetry": "Загрузить ещё раз",
    "mobile.recurringCancelConfirm": "Отменить будущие записи",
    "mobile.recurringCancelled": "Будущие записи серии отменены",
    "mobile.recurringCancelFailed": "Не удалось отменить серию записей.",
    "mobile.recurringByCount": "По числу посещений",
    "mobile.recurringByDate": "До даты",
    "mobile.recurringEndDate": "Последняя дата серии",
    "mobile.recurringInvalidEndDate":
      "Дата окончания должна включать минимум два посещения.",
    "mobile.recurringPreviewFailed":
      "Не удалось проверить доступность повторов. Попробуйте изменить время или повторить загрузку.",
    "mobile.recurringConflict": "Это время занято или день закрыт.",
    "mobile.recurringSkipDate": "Пропустить дату",
    "mobile.recurringDateSkipped": "Дата пропущена",
    "mobile.appointmentStatus": "Статус",
    "mobile.appointmentStatusUpdated": "Статус записи обновлён",
    "mobile.appointmentDate": "Дата",
    "mobile.appointmentTime": "Время",
    "mobile.appointmentService": "Услуга",
    "mobile.appointmentPrice": "Стоимость",
    "mobile.appointmentOriginalPrice": "Цена до скидки",
    "mobile.appointmentDiscount": "Скидка",
    "mobile.appointmentContact": "Связь с клиентом",
    "mobile.customerContactLoading": "Загружаем номер телефона…",
    "mobile.customerContactLoadFailed": "Не удалось загрузить контакт клиента.",
    "mobile.customerCall": "Позвонить",
    "mobile.customerSms": "Написать SMS",
    "mobile.customerContactActionFailed":
      "Не удалось открыть приложение для связи.",
    "mobile.confirmBooking": "Подтвердить запись",
    "mobile.cancelBooking": "Отменить запись",
    "mobile.rescheduleBooking": "Перенести",
    "mobile.editBooking": "Изменить запись",
    "mobile.editBookingDescription":
      "Поменяйте услуги, их длительность, цены и скидки. Время начала и клиент останутся прежними.",
    "mobile.editBookingSave": "Сохранить изменения",
    "mobile.editBookingSaved": "Запись изменена",
    "mobile.editBookingFailed":
      "Не удалось изменить запись. Попробуйте ещё раз.",
    "mobile.editBookingLoadFailed": "Не удалось загрузить услуги записи.",
    "mobile.editBookingDiscountKept": "Скидка записи применится к новой сумме.",
    "mobile.editBookingConflictConfirm":
      "С новыми услугами запись пересечётся с другой записью или выйдет за рабочие часы. Всё равно сохранить?",
    "mobile.editBookingConflictYes": "Да, сохранить",
    "mobile.moveConflictPrompt":
      "Это время занято или вне рабочих часов. Всё равно перенести на {time}?",
    "mobile.moveAnyway": "Перенести",
    "mobile.rescheduleCustomTime": "Любое время",
    "mobile.rescheduleCustomTimeHint":
      "Можно выбрать и занятое время: записи наложатся друг на друга.",
    "mobile.rescheduleConflictConfirm":
      "Время {time} занято или вне рабочих часов. Всё равно перенести?",
    "mobile.rescheduleConflictYes": "Да, перенести",
    "mobile.calendarDragHint":
      "Удерживайте запись, чтобы перетащить её на другой день или время.",
    "mobile.rescheduleBookingDescription":
      "Выберите новое время. Старая ссылка клиента перестанет работать — отправьте ему обновлённую запись.",
    "mobile.rescheduleBookingSave": "Перенести запись",
    "mobile.rescheduleBookingFailed":
      "Не удалось перенести запись. Выберите другое время и попробуйте снова.",
    "mobile.bookingRescheduled": "Запись перенесена",
    "mobile.deleteBooking": "Удалить запись",
    "mobile.bookingDeleted": "Запись удалена",
    "mobile.deleteBookingConfirmDescription":
      "Запись исчезнет из календаря и истории клиента. Вернуть её будет нельзя.",
    "mobile.cancelFinishedConfirmDescription":
      "Визит останется в истории клиента как отменённый. Сообщение клиенту не отправится.",
    "mobile.paymentCancelledWithVisit":
      "Оплата {amount} отменится и уйдёт из финансов. Если она отправлена в EET, туда уйдёт и отмена.",
    "mobile.movePaidPrompt":
      "Визит уже оплачен. При переносе на {time} он снова станет предстоящим, а оплата отменится. Перенести?",
    "mobile.rescheduleFinishedDescription":
      "Выберите правильное время визита. Если перенести его на будущее, он снова станет предстоящим.",
    "mobile.cancelBookingConfirmDescription":
      "Вы уверены, что хотите отменить эту запись?",
    "mobile.completeBooking": "Визит состоялся",
    "mobile.markNoShow": "Отметить неявку",
    "mobile.completeAfterStartHint":
      "Отметить, что визит состоялся или клиент не пришёл, можно после начала визита.",
    "mobile.noStatusActions": "Для этого статуса нет доступных действий.",
    "mobile.statusUpdateFailed": "Не удалось изменить статус записи.",
    "mobile.shareAppointment": "Поделиться ссылкой для клиента",
    "mobile.shareConsent":
      "Клиент согласился получать сообщения об этой записи.",
    "mobile.shareConsentRequired": "Подтвердите согласие клиента.",
    "mobile.shareManualDelivery":
      "Отправьте ссылку через меню устройства и проверьте, что клиент её получил.",
    "mobile.shareSheetOpened":
      "Окно отправки открыто. Доставка не подтверждена — проверьте приложение обмена.",
    "mobile.shareSheetFailed":
      "Не удалось подготовить ссылку или открыть отправку. Она не отмечена как отправленная; попробуйте ещё раз.",
    "mobile.today": "Сегодня",
    "mobile.todayLoadFailed": "Не удалось загрузить расписание.",
    "mobile.todayRetry": "Повторить",
    "mobile.calendar": "Календарь",
    "mobile.calendarCurrentTime": "Текущее время",
    "mobile.calendarMoreBelow": "Ещё ниже: {count}",
    "mobile.calendarOpenDay": "Открыть день",
    "mobile.calendarMoreBookings": "Ещё записей: {count}",
    "mobile.calendarCancelledRow": "Отменённые · {count}",
    "mobile.calendarCancelledTitle": "Отменённые записи",
    "mobile.calendarDayBookingsCount": "Записей: {count}",
    "mobile.calendarSelectDate": "Выберите дату",
    "mobile.calendarSelectDays": "Настроить несколько дней",
    "mobile.calendarSelectionHint":
      "Выберите даты, затем решите: изменить только их или повторять график для этих дней недели.",
    "mobile.calendarCancelSelection": "Отменить выбор",
    "mobile.calendarSelectedDatesCount": "Выбрано дат: {count}",
    "mobile.calendarSelectionPrompt": "Отметьте дни в календаре",
    "mobile.calendarSelectionActions": "Действия",
    "mobile.calendarOpenClosedDays": "Открыть выходные: {count}",
    "mobile.calendarCloseOpenDays": "Закрыть рабочие: {count}",
    "mobile.calendarWeeklyAction": "Повторять для этих дней недели",
    "mobile.calendarOpenAndSetSelectedDates": "Открыть и задать часы: {count}",
    "mobile.calendarChangeSelectedDateHours": "Изменить часы: {count}",
    "mobile.calendarSetSelectedDatesHours": "Задать часы для дат: {count}",
    "mobile.calendarConfigureDatesTitle": "Настроить выбранные даты",
    "mobile.calendarConfigureDatesDescription":
      "Одинаковые часы будут применены только к выбранным датам. Недельное расписание не изменится.",
    "mobile.calendarConfigureMixedDatesDescription":
      "Одинаковые часы применятся ко всем выбранным датам: закрытые даты откроются, у рабочих изменятся часы. Недельное расписание не изменится.",
    "mobile.calendarOpenAndSetSelectedDatesTitle": "Открыть даты и задать часы",
    "mobile.calendarOpenAndSetSelectedDatesDescription":
      "Выбранные даты сейчас закрыты. Укажите часы, чтобы сделать их рабочими. Изменятся только эти даты; недельное расписание останется прежним.",
    "mobile.calendarWeeklyTitle": "Расписание по дням недели",
    "mobile.calendarWeeklyDescription":
      "Для выбранных дней недели расписание будет повторяться каждую неделю начиная с сегодняшнего дня. Разовые настройки отдельных дат останутся без изменений.",
    "mobile.calendarWeeklyOpen": "Рабочие часы",
    "mobile.calendarWeeklyClosed": "Выходной",
    "mobile.calendarWeeklyApply": "Сохранить расписание",
    "mobile.calendarWeeklySaveFailed":
      "Будущая запись выходит за новые рабочие часы. Измените часы или уберите конфликтующий день недели и попробуйте снова.",
    "mobile.calendarBulkOpenTitle": "Открыть выбранные дни",
    "mobile.calendarBulkCloseTitle": "Закрыть выбранные дни",
    "mobile.calendarBulkOpenDescription":
      "Задайте одинаковые рабочие часы для всех выбранных выходных.",
    "mobile.calendarBulkCloseDescription":
      "Будут закрыты только выбранные даты. Недельный график не изменится.",
    "mobile.calendarBulkConflictSummary":
      "Даты: {dates}. Записей, которые сохранятся без изменений: {count}.",
    "mobile.calendarBulkSaveFailed": "Не удалось изменить выбранные дни.",
    "mobile.calendarBulkInvalidHours":
      "Укажите конец рабочего времени позже начала.",
    "mobile.calendarBulkApply": "Применить изменения",
    "mobile.calendarBulkAppliedDates": "Обработаны даты: {dates}",
    "mobile.customers": "Клиенты",
    "mobile.customerSearch": "Имя, телефон или email",
    "mobile.customerRecent": "Недавние визиты",
    "mobile.openCustomerDetails": "Открыть профиль клиента",
    "mobile.customerEmpty": "Клиентов пока нет. Они появятся после записей.",
    "mobile.customerSearchEmpty": "По этому запросу клиентов не найдено.",
    "mobile.customerLoadFailed": "Не удалось загрузить клиентов или историю.",
    "mobile.customerRetry": "Повторить",
    "mobile.customerNew": "Новые",
    "mobile.customerReturning": "Возвращались",
    "mobile.customerLongAbsent": "Давно не были",
    "mobile.customerLongAbsentRule":
      "Последний завершённый визит был более 90 дней назад.",
    "mobile.customerNewRule": "Ноль или один завершённый визит.",
    "mobile.customerReturningRule":
      "Два или больше завершённых визита; последний был не более 90 дней назад.",
    "mobile.customerContact": "Контакты",
    "mobile.customerEdit": "Данные клиента",
    "mobile.customerEditAction": "Изменить",
    "mobile.customerEditName": "Имя и фамилия",
    "mobile.customerEditPhone": "Телефон",
    "mobile.customerEditEmail": "Email",
    "mobile.customerEditHint":
      "Новое имя и контакты сразу появятся в календаре и истории визитов.",
    "mobile.customerEditContactRequired": "Укажите телефон или email.",
    "mobile.customerEditEmailInvalid": "Проверьте email.",
    "mobile.customerEditNameInvalid": "Укажите имя.",
    "mobile.customerEditPhoneInvalid": "Проверьте номер телефона.",
    "mobile.customerEditSaveFailed":
      "Не удалось сохранить. Попробуйте ещё раз.",
    "mobile.customerHistory": "История записей",
    "mobile.customerHistoryEmpty": "Записей пока нет.",
    "mobile.customerNoteShowMore": "Показать полностью",
    "mobile.customerNoteShowLess": "Свернуть заметку",
    "mobile.customerNote": "Заметка о клиенте",
    "mobile.customerNoteAdd": "Добавить",
    "mobile.customerNotePlaceholder": "Аллергии, предпочтения, важные детали",
    "mobile.customerNoteHint": "Заметку видите только вы. Клиент её не увидит.",
    "mobile.customerRegularDiscount": "Постоянная скидка, %",
    "mobile.customerRegularDiscountHint":
      "Подставляется как скидка при записи этого клиента. В записи её можно изменить.",
    "mobile.customerRegularDiscountSave": "Сохранить скидку",
    "mobile.customerRegularDiscountFailed":
      "Не удалось сохранить скидку. Попробуйте ещё раз.",
    "mobile.customerDelete": "Удалить клиента",
    "mobile.customerDeleteConfirm":
      "Контактные данные и заметки клиента будут удалены. История записей и финансовые суммы останутся в обезличенном виде.",
    "mobile.customerDeleteConfirmAction": "Удалить данные",
    "mobile.customerDeleteCancel": "Оставить клиента",
    "mobile.customerDeleteSaving": "Удаляем данные…",
    "mobile.customerDeleteFailed":
      "Не удалось удалить данные клиента. Попробуйте ещё раз.",
    "mobile.customerBooking": "Создать запись",
    "mobile.customerVisitCount": "Завершённых визитов",
    "mobile.customerNoContact": "Нет контакта",
    "mobile.customerLastVisit": "Последний визит: {date}",
    "mobile.customerNoVisitsYet": "Завершённых визитов пока нет",
    "mobile.calendarClosed": "Нерабочий день",
    "mobile.calendarClosedDescription":
      "На этот день рабочие часы не настроены.",
    "mobile.calendarDaySettings": "Настроить день",
    "mobile.calendarLoadFailed": "Не удалось загрузить календарь",
    "mobile.calendarLoadFailedDescription":
      "Записи за этот период не показаны. Проверьте подключение и попробуйте снова.",
    "mobile.calendarDaySettingsDescription":
      "Изменение действует только на выбранную дату и не меняет недельный график.",
    "mobile.calendarDayOpen": "Рабочие часы",
    "mobile.calendarDayClose": "Выходной",
    "mobile.calendarDayStart": "Начало работы",
    "mobile.calendarDayEnd": "Конец работы",
    "mobile.calendarDayConflictCount": "Конфликтующих записей: {count}",
    "mobile.calendarDayConflictDescription":
      "Эти записи сохранятся без изменений. Доступность новых записей будет соответствовать выбранному графику.",
    "mobile.calendarDaySaveFailed": "Не удалось сохранить график дня.",
    "mobile.calendarDayInvalidHours":
      "Укажите конец рабочего времени позже начала.",
    "mobile.calendarDaySave": "Сохранить",
    "mobile.calendarDayReset": "Вернуть недельный график",
    "mobile.calendarDayClosedStatus": "Выходной",
    "mobile.calendarDayWorkingHours": "Рабочее время",
    "mobile.calendarDayResetDone": "Недельный график восстановлен",
    "mobile.calendarDayClosedSaved": "День закрыт для бронирования",
    "mobile.calendarDayHoursSaved": "Рабочее время обновлено",
    "mobile.calendarPrevious": "Предыдущая дата",
    "mobile.calendarNext": "Следующая дата",
    "mobile.calendarPreviousWeek": "Предыдущая неделя",
    "mobile.calendarNextWeek": "Следующая неделя",
    "mobile.calendarTapToBook": "Нажмите, чтобы создать запись",
    "mobile.calendarChooseTime": "Выберите время начала",
    "mobile.calendarBookingTab": "Запись",
    "mobile.calendarBreakTab": "Перерыв",
    "mobile.calendarDayView": "День",
    "mobile.calendarWeekView": "Неделя",
    "mobile.calendarMonthView": "Месяц",
    "mobile.calendarPreviousMonth": "Предыдущий месяц",
    "mobile.calendarNextMonth": "Следующий месяц",
    "mobile.monthBookings": "записей",
    "mobile.monthBlocks": "блоков",
    "mobile.monthNoBookings": "Нет записей",
    "mobile.weekBookings": "записей",
    "mobile.weekNoBookings": "Нет записей",
    "mobile.calendarWorkload": "загрузка",
    "mobile.calendarLoadLow": "низкая <30%",
    "mobile.calendarLoadMedium": "средняя 30–69%",
    "mobile.calendarLoadHigh": "высокая ≥70%",
    "mobile.profile": "Профиль",
    "mobile.newBooking": "Новая запись",
    "mobile.newBookingNoticeTitle": "Новая запись",
    "mobile.newBookingNoticeDescription":
      "Форма создания записи появится в следующем шаге MVP.",
    "mobile.newBookingNoticeClose": "Закрыть",
    "mobile.bookingWithCustomer": "С клиентом",
    "mobile.bookingWithoutCustomer": "Без клиента",
    "mobile.customerlessDescription":
      "Для дел без клиента, например бокс или маникюр друг другу. Это время будет занято, но в отчёты запись не попадёт.",
    "mobile.customerlessTitle": "Название *",
    "mobile.customerlessTitlePlaceholder": "Например, бокс",
    "mobile.customerlessTitleRequired": "Укажите название записи.",
    "mobile.customerlessDurationInvalid":
      "Укажите длительность не меньше 5 минут.",
    "mobile.customerlessEndsNextDay":
      "Запись должна закончиться в тот же день.",
    "mobile.customerlessConflict":
      "Это время занято другой записью или перерывом. Всё равно сохранить?",
    "mobile.customerlessConflictYes": "Да, сохранить",
    "mobile.customerlessEditTitle": "Запись без клиента",
    "mobile.customerlessDeleteConfirm":
      "Запись будет удалена, и это время снова станет доступно для записи.",
    "mobile.customerlessDeleted": "Запись удалена",
    "mobile.manualBookingTitle": "Новая запись",
    "mobile.manualBookingDescription":
      "Создайте подтверждённую запись для клиента из календаря или мессенджера.",
    "mobile.manualBookingTimeDescription":
      "Сначала выберите услугу, дату и свободное время.",
    "mobile.manualBookingCustomerDescription":
      "Выберите постоянного клиента или добавьте нового.",
    "mobile.manualBookingReviewDescription":
      "Проверьте детали записи перед созданием.",
    "mobile.manualBookingStepTime": "Время",
    "mobile.manualBookingStepCustomer": "Клиент",
    "mobile.manualBookingStepReview": "Проверка",
    "mobile.manualBookingExistingCustomer": "Существующий клиент",
    "mobile.manualBookingNewCustomer": "Новый клиент",
    "mobile.manualBookingSearchCustomer": "Поиск клиента",
    "mobile.manualBookingSearchHint":
      "Введите имя, телефон или e-mail клиента — покажем только совпадения.",
    "mobile.manualBookingNoCustomers": "Клиенты пока не добавлены.",
    "mobile.manualBookingCustomerName": "Имя клиента *",
    "mobile.manualBookingCustomerEmail": "Email клиента",
    "mobile.manualBookingCustomerPhone": "Телефон клиента",
    "mobile.manualBookingService": "Услуги",
    "mobile.manualBookingServices": "Услуги *",
    "mobile.manualBookingAddService": "Добавить услугу",
    "mobile.manualBookingSummaryTime": "Время",
    "mobile.manualBookingSummaryPhone": "Телефон",
    "mobile.manualBookingSummaryClient": "Клиент",
    "mobile.manualBookingChooseService": "Выбрать услугу",
    "mobile.manualBookingMoveServiceUp": "Переместить услугу выше",
    "mobile.manualBookingMoveServiceDown": "Переместить услугу ниже",
    "mobile.manualBookingRemoveService": "Убрать услугу",
    "mobile.manualBookingAddOneMore":
      "Нажмите ещё раз, чтобы добавить услугу повторно",
    "mobile.manualBookingRemoveOne": "Убрать одну",
    "mobile.manualBookingNoServicesSelected":
      "Выберите одну или несколько услуг.",
    "mobile.manualBookingServicesRequired": "Выберите хотя бы одну услугу.",
    "mobile.manualBookingServiceLimitReached":
      "В одной записи можно выбрать не более 20 услуг.",
    "mobile.manualBookingCurrencyMismatch":
      "В одной записи можно объединить услуги только в одной валюте.",
    "mobile.manualBookingTotal": "итого",
    "mobile.manualBookingServicePrice": "Цена для этой записи",
    "mobile.manualBookingEditPriceHint":
      "Изменить цену или скидку только для этой записи",
    "mobile.linePrice": "Цена",
    "mobile.lineTotal": "Итог",
    "mobile.linePriceInvalid":
      "Цена и итог — от 0, скидка — от 0 до 100 %. Итог не больше цены.",
    "mobile.manualBookingDiscount": "Скидка, %",
    "mobile.manualBookingDiscountInvalid":
      "Скидка должна быть целым числом от 0 до 100.",
    "mobile.manualBookingListTotal": "Цена до скидки",
    "mobile.manualBookingDiscountAmount": "Скидка",
    "mobile.manualBookingFinalTotal": "Итоговая цена",
    "mobile.manualBookingDate": "Дата *",
    "mobile.manualBookingTime": "Свободное время *",
    "mobile.manualBookingNoSlots": "На эту дату нет свободных окон.",
    "mobile.closedDayTitle": "День закрыт",
    "mobile.closedDayDescription":
      "{date} — нерабочий день. Откроется только эта дата, в том числе для онлайн-записи.",
    "mobile.closedDayOpen": "Открыть день",
    "mobile.slotsShowAllTimes": "Другое время · каждые 15 мин",
    "mobile.slotsShowGridTimes": "Только время онлайн-записи",
    "mobile.slotsGridHint":
      "Выделены времена с шагом онлайн-записи. Запись вне этого шага может закрыть онлайн-окна рядом.",
    "mobile.slotsNoGridTimes":
      "По шагу онлайн-записи свободного времени нет. Показаны все варианты с шагом 15 минут.",
    "mobile.manualBookingDuration": "Длительность записи",
    "mobile.manualBookingPrice": "Цена, Kč *",
    "mobile.manualBookingNote": "Заметка мастера",
    "mobile.manualBookingNotePlaceholder": "Например, клиент из Instagram",
    "mobile.manualBookingCreate": "Создать запись",
    "mobile.manualBookingCreated": "Запись создана",
    "mobile.manualBookingNameRequired": "Укажите имя клиента.",
    "mobile.manualBookingPopularCustomers": "Частые клиенты",
    "mobile.manualBookingChooseCustomer":
      "Выберите клиента: найдите его через поиск.",
    "mobile.manualBookingEditInCustomers":
      "Изменить контакты клиента можно в разделе «Клиенты».",
    "mobile.manualBookingEmailInvalid": "Введите корректный email.",
    "mobile.manualBookingDateInvalid": "Выберите корректную дату.",
    "mobile.manualBookingTimeRequired": "Выберите свободное время.",
    "mobile.manualBookingDurationInvalid":
      "Длительность должна быть от 1 до 1440 минут.",
    "mobile.manualBookingPriceInvalid":
      "Цена должна быть неотрицательным числом.",
    "mobile.manualBookingConflict":
      "Это время уже занято. Обновите свободные окна и выберите другое.",
    "mobile.manualBookingLoadFailed":
      "Не удалось загрузить клиентов или свободные окна.",
    "mobile.bookings": "Записи",
    "mobile.expectedRevenue": "Ожидаемая выручка",
    "mobile.receivedRevenue": "Получено",
    "mobile.todayExpectedRevenue": "Ожидается {amount}",
    "mobile.finances": "Финансы",
    "mobile.financeSummaryTitle": "Финансовая сводка",
    "mobile.financeMonthlyRange": "Месяц",
    "mobile.financeCustomRange": "Период",
    "mobile.financeFromDate": "С",
    "mobile.financeToDate": "По",
    "mobile.financeIncome": "Сумма по записям",
    "mobile.financeActual": "Получено",
    "mobile.financeActualDescription":
      "Оплата завершённых визитов по дате визита; расходы не учтены.",
    "mobile.financeProfitUnavailable":
      "Это не прибыль: расходы здесь не учитываются.",
    "mobile.financeShowDetails": "Показать подробности",
    "mobile.financeHideDetails": "Скрыть подробности",
    "mobile.financeAppointments": "Записи",
    "mobile.financePreviousMonth": "Предыдущий месяц",
    "mobile.financeNextMonth": "Следующий месяц",
    "mobile.financeExpected": "Ожидается",
    "mobile.financeExpectedDescription":
      "Будущие записи по цене услуг; оплата не подтверждена.",
    "mobile.financeCompletedAppointments": "Состоявшиеся записи",
    "mobile.financeUpcomingAppointments": "Предстоящие записи",
    "mobile.financeCanceledAppointments": "Отменённые записи",
    "mobile.financeNoShowAppointments": "Неявки",
    "mobile.financeEmpty": "За этот период записей нет.",
    "mobile.financeLoadFailed": "Не удалось загрузить финансовую сводку.",
    "mobile.financeRetry": "Повторить",
    "mobile.financeNewCustomers": "Новые клиенты",
    "mobile.financeReturningCustomers": "Повторные клиенты",
    "mobile.financeBookedHours": "Занято часов",
    "mobile.financeWeeklyIncome": "Доход по неделям",
    "mobile.financeNoReceivedIncome": "Полученных оплат пока нет.",
    "mobile.profileWorkingDays": "Рабочих дней в неделю: {count}",
    "mobile.profileShareBooking": "Поделиться ссылкой",
    "mobile.profileShareFailed":
      "Не удалось открыть меню «Поделиться». Скопируйте ссылку выше.",
    "mobile.profileWorkingHours": "Часы работы: {hours}",
    "mobile.profileGroupBusiness": "Мой бизнес",
    "workspace.publicPageGroup": "Публичная страница",
    "workspace.publicPageHint":
      "Показывается на вашей странице записи. Все поля необязательные.",
    "workspace.publicAddress": "Адрес",
    "workspace.publicAbout": "О мастере",
    "workspace.publicInstagram": "Instagram",
    "workspace.publicInstagramHint": "Ваш ник, например anna.nails",
    "workspace.publicCancellationPolicy": "Условия отмены",
    "workspace.publicNotSet": "Не указано",
    "workspace.publicInstagramInvalid":
      "Введите корректный ник Instagram: буквы, цифры, точки и подчёркивания.",
    "workspace.publicPageTooLong":
      "Адрес: до 200 символов в одну строку. О мастере и условия отмены: до 300.",
    "mobile.profileGroupApp": "Приложение",
    "mobile.profileBookingIntervalRow": "Интервал онлайн-записи",
    "booking.chooseServiceFirst":
      "Сначала выберите услугу — тогда покажем свободное время.",
    "booking.otherDate": "Другая дата",
    "mobile.profileBookingInterval": "Интервал онлайн-записи: {duration}",
    "mobile.profileOpenBooking": "Открыть страницу записи",
    "mobile.notificationsTitle": "Уведомления",
    "mobile.notificationsDescription":
      "Получайте уведомление, когда клиент отправляет новую заявку на запись.",
    "mobile.notificationsOn": "Включены",
    "mobile.notificationsOff": "Выключены",
    "mobile.notificationsEnable": "Включить",
    "mobile.notificationsOpenSettings": "Открыть настройки",
    "mobile.notificationsDeniedHint":
      "Уведомления выключены. Включите их в настройках iOS, чтобы не пропускать новые заявки.",
    "mobile.notificationsMorningSummary": "Утренняя сводка",
    "mobile.notificationsMorningSummaryHint":
      "Число записей на сегодня и время первой, в 7:30",
    "mobile.notificationsCloseDay": "Закройте день",
    "mobile.notificationsCloseDayHint":
      "Вечернее напоминание о визитах без отметки",
    "mobile.paymentReceived": "Получено за запись",
    "mobile.visitDiscount": "Скидка",
    "mobile.tip": "Чаевые",
    "mobile.tipInvalid": "Чаевые: сумма не меньше 0",
    "mobile.checkoutToPay": "К оплате",
    "mobile.checkoutWithoutDiscount": "Без скидки",
    "mobile.checkoutPaidEarlier": "Получено раньше",
    "mobile.checkoutAutomaticTip":
      "Больше итога на {amount}: разница станет чаевыми.",
    "mobile.paymentAmountHint": "Цена услуги",
    "mobile.paymentAmountInvalid":
      "Введите сумму от 0 до 99 999 999,99 (до 2 знаков после запятой).",
    "mobile.paymentSave": "Сохранить оплату",
    "mobile.paymentSaved": "Оплата сохранена",
    "mobile.paymentSaveFailed": "Не удалось сохранить оплату.",
    "mobile.paymentAmountLabel": "Сумма",
    "mobile.paymentMethodCash": "Наличные",
    "mobile.paymentMethodCard": "Карта",
    "mobile.paymentMethodQr": "QR на месте",
    "mobile.paymentMethodTransfer": "Перевод позже",
    "mobile.paymentMethodUnspecified": "Без способа",
    "mobile.paymentMethodRequired": "Выберите способ оплаты.",
    "mobile.paymentAccept": "Принять оплату",
    "mobile.paymentPaidOf": "Получено {paid} из {price}",
    "mobile.paymentAddMore": "Добавить оплату",
    "mobile.paymentAutomaticDiscount":
      "Меньше цены: {amount} станет скидкой, долга не будет.",
    "mobile.paymentFinishFree": "Завершить без оплаты",
    "mobile.visitCompletedTitle": "Визит завершён",
    "mobile.visitCompletedReceived": "Получено",
    "mobile.visitCompletedBack": "Вернуться к записи",
    "mobile.paymentVoid": "Отменить",
    "mobile.paymentVoided": "Отменено",
    "mobile.paymentVoidFailed": "Не удалось отменить оплату.",
    "mobile.paymentsLoadFailed": "Не удалось загрузить оплаты.",
    "mobile.eetRow": "EET",
    "mobile.placesRow": "Места работы",
    "mobile.placesNone": "Не заданы",
    "mobile.placesHint":
      "Работаете в нескольких салонах? Добавьте их здесь. При записи можно выбрать салон, и в календаре полоска сверху карточки будет его цвета. Это необязательно.",
    "mobile.placesAdd": "Добавить место",
    "mobile.placesEmpty": "Пока ни одного места.",
    "mobile.placeEdit": "Изменить место",
    "mobile.placeNew": "Новое место",
    "mobile.placeName": "Название",
    "mobile.placeNamePlaceholder": "Например, Салон «Лотос»",
    "mobile.placeColor": "Цвет",
    "mobile.placeDelete": "Удалить место",
    "mobile.placeDeleteConfirm":
      "Удалить место? Записи останутся, у них только пропадёт отметка места.",
    "mobile.placeSaveFailed": "Не удалось сохранить место. Попробуйте ещё раз.",
    "mobile.placeNameInvalid": "Введите название до 60 символов.",
    "mobile.placeLimit": "Можно добавить до 10 мест.",
    "mobile.placeField": "Место",
    "mobile.placeFieldHint": "Необязательно. Запись будет в цвете места.",
    "mobile.placeNoneOption": "Не указано",
    "mobile.placeChangeFailed": "Не удалось изменить место записи.",
    "mobile.placeColorGreen": "Зелёный",
    "mobile.placeColorBlue": "Синий",
    "mobile.placeColorRaspberry": "Малиновый",
    "mobile.placeColorOrange": "Оранжевый",
    "mobile.placeColorTeal": "Бирюзовый",
    "mobile.eetOn": "Включено",
    "mobile.eetOff": "Выключено",
    "mobile.eetTitle": "Электронная регистрация продаж",
    "mobile.eetDescription":
      "С 1 января 2027 оплаты наличными, картой и по QR на месте нужно отправлять в EET. Chvilio делает это сам при каждой принятой оплате. Переводы позже не отправляются.",
    "mobile.eetEicLabel": "DIČ",
    "mobile.eetEicInvalid": "Введите DIČ в формате CZ12345678.",
    "mobile.eetUnitLabel": "Номер провозовны (из DIS+)",
    "mobile.eetUnitInvalid": "Введите номер провозовны цифрами.",
    "mobile.eetEnvironmentLabel": "Куда отправлять",
    "mobile.eetEnvironmentProduction": "Боевой EET",
    "mobile.eetEnvironmentPlayground": "Тестовый (Playground)",
    "mobile.eetCertificateTitle": "Сертификат кассы",
    "mobile.eetCertificateHint":
      "Файл .p12 из приложения «Správa pokladních certifikátů» на daneelektronicky.cz и его пароль. Мы храним его зашифрованным.",
    "mobile.eetCertificateNone": "Сертификат не загружен",
    "mobile.eetCertificateValid": "{eic}, действует до {date}",
    "mobile.eetCertificatePassword": "Пароль сертификата",
    "mobile.eetCertificatePick": "Выбрать файл .p12",
    "mobile.eetCertificateUploaded": "Сертификат сохранён",
    "mobile.eetCertificateWrong": "Не тот файл или неверный пароль.",
    "mobile.eetCertificateExpired": "Срок действия сертификата истёк.",
    "mobile.eetCertificateFailed": "Не удалось сохранить сертификат.",
    "mobile.eetEnabledLabel": "Отправлять оплаты в EET",
    "mobile.eetEnabledHint": "Нужен сертификат с тем же DIČ.",
    "mobile.eetErrorCertificateMismatch": "Сертификат выдан на другой DIČ.",
    "mobile.eetPaymentPending": "EET: отправляется",
    "mobile.eetPaymentConfirmed": "EET: принято",
    "mobile.eetPaymentRejected": "EET: ошибка {code}",
    "mobile.nextBooking": "Следующая запись",
    "mobile.calendarManualBooking": "Запись мастера",
    "mobile.calendarOnlineBooking": "Онлайн-запись",
    "mobile.calendarStateNow": "Идёт сейчас",
    "mobile.calendarStateUnclosed": "Не закрыта",
    "mobile.todayNowUntil": "Идёт сейчас · до {time}",
    "mobile.todayNextIn": "Следующая · через {duration}",
    "mobile.todayUnclosed": "Закончилась · не закрыта",
    "mobile.todayCloseVisit": "Закрыть визит",
    "mobile.todayVisitDone": "Состоялся",
    "mobile.todayProgress": "Прошло {done} из {total} · впереди {left}",
    "mobile.calendarBreak": "Перерыв",
    "mobile.noBookingsToday": "На сегодня записей нет.",
    "mobile.noBookingsOnDay": "На эту дату записей нет.",
    "mobile.daySchedule": "Расписание дня",
    "mobile.firstService": "Первая услуга",
    "mobile.manualBookingChooseServiceFirst":
      "Сначала выберите услугу — покажем свободное время.",
    "mobile.manualBookingLastServiceHint":
      "Подставили услугу, на которую клиент записывался в прошлый раз.",
    "mobile.noServices": "Активных услуг пока нет.",
    "mobile.workingHours": "Рабочие часы",
    "mobile.publicBookingLink": "Публичная ссылка на запись",
    "mobile.publicBookingDescription":
      "Клиенты могут выбрать услугу и свободное время.",
    "mobile.settings": "Настройки",
    "mobile.personalBlocks": "Личные блоки",
    "mobile.personalBlockEmpty": "Личных блоков на ближайшие дни нет.",
    "mobile.personalBlockTitle": "Закрыть время",
    "mobile.personalBlockEditTitle": "Изменить паузу",
    "mobile.personalBlockDescription":
      "Добавьте перерыв или личное дело. Это время исчезнет из доступных окон.",
    "mobile.personalBlockDate": "Дата",
    "mobile.personalBlockDatePlaceholder": "ГГГГ-ММ-ДД",
    "mobile.personalBlockDateInvalid": "Укажите дату в формате ГГГГ-ММ-ДД.",
    "mobile.personalBlockStart": "Начало",
    "mobile.personalBlockEnd": "Конец",
    "mobile.personalBlockTimePlaceholder": "ЧЧ:ММ",
    "mobile.personalBlockTimeInvalid": "Укажите время в формате ЧЧ:ММ.",
    "mobile.personalBlockEndBeforeStart":
      "Время окончания должно быть позже начала.",
    "mobile.personalBlockReason": "Название или причина",
    "mobile.personalBlockReasonPlaceholder": "Например, обед",
    "mobile.personalBlockCreate": "Закрыть время",
    "mobile.personalBlockSaveChanges": "Сохранить изменения",
    "mobile.personalBlockAdd": "Добавить перерыв",
    "mobile.personalBlockDelete": "Удалить",
    "mobile.personalBlockDeleteConfirm":
      "Пауза будет удалена, и это время снова станет доступно для записи.",
    "mobile.personalBlockOverlap":
      "Это время пересекается с существующей записью или блоком.",
    "mobile.personalBlockCreated": "Личный блок добавлен",
    "mobile.personalBlockUpdated": "Пауза обновлена",
    "mobile.personalBlockDeleted": "Личный блок удалён",
    "mobile.datePickerChoose": "Выберите дату",
    "mobile.datePickerToday": "Сегодня",
    "mobile.datePickerPreviousMonth": "Предыдущий месяц",
    "mobile.datePickerNextMonth": "Следующий месяц",
    "mobile.services": "Услуги",
    "mobile.servicesDescription":
      "Управляйте услугами, ценами и длительностью записей.",
    "mobile.serviceAdd": "Добавить услугу",
    "mobile.serviceEdit": "Изменить",
    "mobile.serviceArchive": "Архивировать",
    "mobile.serviceRestore": "Восстановить",
    "mobile.serviceEmpty": "Услуг пока нет.",
    "mobile.serviceArchiveEmpty": "Архив услуг пуст.",
    "mobile.serviceActive": "Активные",
    "mobile.serviceArchived": "Архив",
    "mobile.serviceName": "Название услуги *",
    "mobile.serviceChoose": "Выберите услугу",
    "mobile.serviceSearch": "Поиск по названию, описанию или категории",
    "mobile.serviceSearchClear": "Очистить поиск",
    "mobile.serviceSearchEmpty": "Услуги не найдены.",
    "mobile.serviceFiltersClear": "Сбросить фильтры",
    "mobile.serviceCategory": "Категория",
    "mobile.serviceCategoryHint":
      "Выберите существующую или введите новую категорию.",
    "mobile.serviceCategoryPlaceholder": "Например, Маникюр",
    "mobile.serviceAllCategories": "Все",
    "mobile.serviceActions": "Действия с услугой",
    "mobile.serviceCategoryOrder": "Порядок категорий",
    "mobile.serviceCategoryOrderHint":
      "В таком порядке категории идут в приложении и на странице записи.",
    "mobile.serviceCategoryMoveUp": "Выше",
    "mobile.serviceCategoryMoveDown": "Ниже",
    "mobile.serviceCategoryOrderSave": "Сохранить порядок",
    "mobile.serviceUncategorized": "Без категории",
    "mobile.serviceDescription": "Описание",
    "mobile.serviceDuration": "Длительность *",
    "mobile.servicePrice": "Цена *",
    "mobile.serviceCurrency": "Валюта *",
    "mobile.serviceBufferBefore": "Перерыв до, минут",
    "mobile.serviceBufferAfter": "Перерыв после, минут",
    "mobile.serviceSortOrder": "Порядок в списке",
    "mobile.serviceSectionMain": "Основное",
    "mobile.serviceSectionTimePrice": "Время и цена",
    "mobile.serviceSectionMore": "Дополнительно",
    "mobile.serviceSortOrderHint":
      "Чем меньше число, тем выше услуга в списке у клиента.",
    "mobile.serviceBufferHint":
      "Перерыв до и после занимает время в календаре, но клиент его не видит и за него не платит.",
    "mobile.serviceBookingStep": "Шаг онлайн-записи",
    "mobile.serviceBookingStepDefault": "Общий · {duration}",
    "mobile.serviceBookingStepHint":
      "Как часто показывать клиенту свободное время для этой услуги. Например, для услуги на 1 час подойдёт шаг 1 час. «Общий» берёт шаг из настроек записи.",
    "mobile.serviceBookingStepInvalid":
      "Шаг записи должен быть от 5 минут до 7 часов, кратно 5 минутам.",
    "mobile.serviceCategoryNewPlaceholder": "Или введите новую категорию",
    "mobile.serviceSourceLanguage": "Язык исходного названия",
    "mobile.serviceTranslationReviewHint":
      "ИИ может ошибиться или неверно передать смысл. Проверьте каждый перевод и при необходимости исправьте его перед сохранением. Название, описание и категория отправляются в OpenAI; использование API может оплачиваться отдельно.",
    "mobile.serviceTranslationQuotaWarning":
      "Осталось {remaining} из {limit} бесплатных генераций ИИ-перевода на этот месяц для рабочего пространства.",
    "mobile.serviceTranslationQuotaExceeded":
      "Месячный бесплатный лимит генераций ИИ-перевода исчерпан. Он обновится в начале следующего месяца.",
    "mobile.serviceTranslateWithAi": "Предложить перевод с помощью ИИ",
    "mobile.serviceTranslationLoading": "Готовим переводы…",
    "mobile.serviceTranslationFailed":
      "Не удалось подготовить перевод. Попробуйте ещё раз.",
    "mobile.serviceTranslationNameRequired": "Сначала введите название услуги.",
    "mobile.serviceTranslationsShow": "Добавить переводы вручную",
    "mobile.serviceTranslationsHide": "Скрыть переводы",
    "mobile.serviceTranslationsTitle": "Переводы",
    "mobile.serviceSave": "Сохранить услугу",
    "mobile.serviceCreate": "Создать услугу",
    "mobile.serviceArchiveConfirm":
      "Услуга исчезнет из новых записей, но старые записи сохранятся.",
    "mobile.serviceLoadFailed": "Не удалось загрузить услуги.",
    "mobile.serviceNameInvalid": "Введите название до 120 символов.",
    "mobile.durationNoTime": "Не занимает времени · 0 мин",
    "mobile.visitDuration": "Длительность",
    "mobile.visitDurationHint": "Изменить длительность только для этой записи",
    "mobile.visitDurationRequired":
      "Выбранные услуги не занимают времени. Укажите длительность хотя бы одной из них.",
    "mobile.visitDurationConflictConfirm":
      "С новой длительностью запись пересечётся с другой или выйдет за рабочие часы. Всё равно сохранить?",
    "booking.addTimedService": "Добавьте основную услугу, чтобы выбрать время",
    "mobile.serviceDurationInvalid":
      "Длительность должна быть от 0 до 1440 минут.",
    "mobile.servicePriceInvalid": "Цена должна быть числом от 0 до 1 000 000.",
    "mobile.serviceCurrencyInvalid": "Используйте код валюты из 3 букв.",
    "mobile.serviceBufferInvalid":
      "Перерыв должен быть целым числом от 0 до 240 минут.",
    "mobile.serviceDescriptionInvalid":
      "Описание не должно быть длиннее 1000 символов.",
    "mobile.serviceSortOrderInvalid":
      "Порядок должен быть целым числом от 0 до 100 000.",
    "mobile.signOut": "Выйти",
    "mobile.deleteAccount": "Удалить аккаунт",
    "mobile.deleteAccountDescription":
      "Навсегда удаляет аккаунт, студию, услуги, клиентов и все записи. Клиенты не получат уведомлений.",
    "mobile.deleteAccountConfirm": "Удалить навсегда",
    "mobile.deleteAccountConfirmDescription":
      "Это действие нельзя отменить. Заранее сохраните всё, что понадобится, и предупредите клиентов о будущих записях.",
    "mobile.deleteAccountFailed":
      "Не удалось удалить аккаунт. Проверьте подключение и попробуйте снова.",
    "booking.description":
      "Выберите услугу и свободное время, затем оставьте контакты — подтверждение придёт на email.",
    "booking.loadingContext": "Загружаем страницу записи…",
    "booking.unavailableTitle": "Страница записи недоступна",
    "booking.unavailableDescription":
      "Возможно, ссылка неполная или страница временно отключена. Попросите мастера прислать актуальную ссылку.",
    "booking.unavailable": "Не удалось загрузить страницу записи.",
    "booking.availabilityFailed": "Не удалось проверить свободное время.",
    "booking.submitFailed":
      "Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.",
    "booking.bookingWith": "Вы записываетесь к",
    "booking.chooseService": "Выберите услугу",
    "booking.searchServices": "Поиск по названию или категории",
    "booking.selectedServices": "Выбранные услуги",
    "booking.removeService": "Убрать {name}",
    "booking.remove": "Убрать",
    "booking.totalDuration": "Общее время",
    "booking.totalPrice": "Итого",
    "booking.categoryOther": "Без категории",
    "booking.noMatchingServices": "Ничего не найдено. Измените запрос.",
    "booking.noServices": "Пока нет доступных услуг для записи.",
    "booking.slotNoLongerAvailable":
      "Это время уже заняли. Выберите другой свободный интервал.",
    "booking.tooManyPendingRequests":
      "У вас уже есть несколько неподтверждённых заявок у этого мастера. Дождитесь ответа или свяжитесь с мастером напрямую.",
    "booking.chooseDate": "Выберите дату",
    "booking.chooseTime": "Выберите время",
    "booking.yourDetails": "Ваши данные",
    "booking.name": "Имя",
    "booking.email": "Email",
    "booking.emailRequired": "Укажите email, чтобы отправить заявку.",
    "booking.emailInvalid": "Введите корректный email.",
    "booking.emailNotificationNotice":
      "На этот адрес придет письмо, когда мастер примет решение по заявке. Рекламных писем не будет.",
    "booking.phone": "Телефон",
    "booking.note": "Комментарий",
    "booking.confirm": "Подтвердить запись",
    "booking.confirmed": "Запись подтверждена",
    "booking.requestReceived": "Заявка на запись отправлена",
    "booking.autoConfirmedNotice":
      "Ваша запись подтверждена. Мы отправили детали на вашу почту.",
    "booking.pendingConfirmation":
      "Мастер подтвердит время и свяжется с вами. С вопросами обращайтесь напрямую к мастеру.",
    "booking.close": "Закрыть",
    "booking.autoConfirmedNoticeNoEmail": "Ваша запись подтверждена. Ждём вас!",
    "booking.whatNext": "Что дальше",
    "booking.nextPending":
      "Мастер посмотрит заявку и подтвердит время, при необходимости позвонит вам.",
    "booking.nextConfirmed":
      "Время закреплено за вами. Добавьте визит в календарь, чтобы не забыть.",
    "booking.nextChange":
      "Чтобы перенести или отменить визит, свяжитесь с мастером.",
    "booking.addToCalendar": "Добавить в календарь",
    "booking.openMap": "Открыть на карте",
    "booking.bookAnother": "Записаться ещё",
    "booking.timeZoneNotice":
      "Время указано по часовому поясу мастера: {zone}.",
    "booking.privacyPolicy": "Политика конфиденциальности",
    "booking.metaTitle": "{name} — онлайн-запись",
    "booking.metaDescription": "Онлайн-запись: {services}.",
    "booking.metaDescriptionGeneric": "Запишитесь онлайн: {name}.",
    "booking.ogBookOnline": "Онлайн-запись",
    "booking.openInMaps": "Открыть на карте",
    "booking.openInstagram": "Открыть профиль в Instagram",
    "booking.cancellationPolicy": "Условия отмены",
    "booking.noSlots": "На эту дату нет свободного времени.",
    "booking.selectService": "Выберите услугу, чтобы увидеть свободное время.",
    "booking.selectTime": "Выберите свободное время.",
    "booking.required": "Заполните обязательные поля.",
    "booking.loadingSlots": "Проверяем свободное время…",
    "booking.nameRequired": "Укажите ваше имя.",
    "booking.chooseAnotherDate": "Проверить следующий рабочий день",
    "booking.availableTimesForDate": "Свободное время на {date}",
    "booking.noSlotsForDate": "На {date} свободного времени нет.",
    "booking.requiredHint": "Поля со знаком * обязательны.",
    "booking.optional": "необязательно",
    "booking.nearestFree": "Ближайшее свободное время",
    "booking.pick": "Выбрать",
    "booking.dayFull": "нет свободного времени",
    "booking.nextFreeDay": "Следующий день со свободным временем",
    "booking.noFreeTimeSoon":
      "В ближайшие три недели свободного времени нет. Выберите другую дату.",
    "booking.chooseSlot": "Выберите дату и время",
    "booking.stepOf": "Шаг {current} из {total}",
    "booking.back": "Назад",
    "booking.change": "Изменить",
    "booking.continue": "Продолжить",
    "booking.toTime": "Выбрать время",
    "booking.recommended": "Рекомендуем",
    "booking.allCategories": "Все категории",
    "booking.priceFrom": "от {price}",
    "booking.selectedCount": "Выбрано: {count}",
    "booking.showSelected": "Показать выбранные услуги",
    "booking.morning": "Утро",
    "booking.afternoon": "День",
    "booking.evening": "Вечер",
    "booking.addNote": "Добавить комментарий",
    "booking.where": "Где",
    "booking.searchResults": "Найдено: {count}",
    "booking.descriptionNoEmail":
      "Мастер подтвердит запись и при необходимости позвонит.",
    "booking.emailNoticeNoEmail":
      "Используем только для этой записи. Рекламных писем не будет.",
    "booking.phoneRequired":
      "Укажите телефон, чтобы мастер мог с вами связаться.",
    "booking.phoneInvalid": "Введите корректный номер телефона.",
    "booking.manageUnavailableTitle": "Ссылка недействительна",
    "booking.manageUnavailable":
      "Срок ссылки истёк или запись больше недоступна. Попросите мастера прислать новую ссылку.",
    "booking.manageDescription": "Детали вашей записи",
    "booking.manageConfirm": "Подтвердить запись",
    "booking.manageCancel": "Отменить запись",
    "booking.manageCancelPrompt":
      "Вы уверены, что хотите отменить запись? Это действие нельзя будет отменить.",
    "booking.manageCancelConfirm": "Подтвердить отмену",
    "booking.manageKeepBooking": "Оставить запись",
    "booking.managePending": "Ожидает подтверждения",
    "booking.manageConfirmed": "Подтверждена",
    "booking.manageCancelled": "Отменена",
    "booking.manageCompleted": "Завершена",
    "booking.manageActionFailed":
      "Не удалось обновить запись. Попробуйте ещё раз.",
    "booking.manageStarted":
      "Визит уже начался, поэтому изменить его онлайн нельзя. Свяжитесь с мастером напрямую.",
  },
  cz: {
    "common.appName": "Chvilio",
    "common.language": "Jazyk",
    "common.save": "Uložit",
    "common.cancel": "Zrušit",
    "common.back": "Zpět",
    "common.next": "Pokračovat",
    "common.retry": "Zkusit znovu",
    "common.loading": "Načítání…",
    "common.done": "Hotovo",
    "common.close": "Zavřít",
    "common.edit": "Upravit",
    "common.delete": "Smazat",
    "common.error":
      "Akci se nepodařilo dokončit. Zkuste to prosím znovu za chvíli.",
    "auth.emailLabel": "E-mail",
    "auth.passwordLabel": "Heslo",
    "auth.passwordHint": "Alespoň 8 znaků",
    "auth.requiredHint": "Pole označená * jsou povinná.",
    "auth.showPassword": "Zobrazit heslo",
    "auth.hidePassword": "Skrýt heslo",
    "auth.signIn": "Přihlásit se",
    "auth.signInTitle": "Vítejte zpět",
    "auth.signInPrompt": "Už máte účet? Přihlaste se",
    "auth.signUp": "Vytvořit účet",
    "auth.signUpTitle": "Vytvořte si účet mistra",
    "auth.signUpPrompt": "Nemáte účet? Zaregistrujte se",
    "auth.emailInvalid": "Zadejte platný e-mail.",
    "auth.passwordTooShort": "Heslo musí mít alespoň 8 znaků.",
    "auth.invalidCredentials":
      "Přihlášení se nepodařilo. Zkontrolujte e-mail a heslo a zkuste to znovu.",
    "auth.accountExists":
      "Tento e-mail už je zaregistrovaný. Zkuste se přihlásit.",
    "auth.networkError":
      "Nepodařilo se připojit. Zkontrolujte internet a zkuste to znovu.",
    "auth.sessionRestoreFailed":
      "Relaci se nepodařilo obnovit. Přihlaste se znovu.",
    "auth.signOutFailed": "Z účtu se nepodařilo odhlásit. Zkuste to znovu.",
    "auth.confirmationTitle": "Potvrďte svůj e-mail",
    "auth.confirmationCallbackFailed":
      "Odkaz se nepodařilo otevřít. Mohl vypršet, být už použitý nebo otevřený na jiném zařízení. Vyžádejte si nový e-mail v aplikaci, kterou právě používáte.",
    "auth.confirmationDescription":
      "Odeslali jsme vám potvrzovací odkaz. Otevřete e-mail, potvrďte účet a vraťte se do aplikace.",
    "auth.confirmationEmailLabel": "E-mail byl odeslán na",
    "auth.confirmationBackToSignIn": "Přejít k přihlášení",
    "auth.forgotPassword": "Zapomněli jste heslo?",
    "auth.recoveryTitle": "Obnovit heslo",
    "auth.recoveryDescription":
      "Zadejte e-mail. Pokud na něj lze zprávu doručit, pošleme odkaz. Otevřete jej na stejném zařízení a ve stejném prohlížeči, kde jste o něj požádali.",
    "auth.sendRecovery": "Odeslat odkaz pro obnovu",
    "auth.resendConfirmation": "Znovu odeslat potvrzení",
    "auth.resendWait": "Zkusit znovu za",
    "auth.seconds": "s",
    "auth.emailRequestSent":
      "Pokud na tuto adresu lze zprávu odeslat, odkaz je na cestě. Zkontrolujte poštu i spam.",
    "auth.newPasswordTitle": "Nové heslo",
    "auth.newPasswordDescription":
      "Zvolte nové heslo pro obnovení přístupu k účtu.",
    "auth.confirmPassword": "Zopakujte nové heslo",
    "auth.savePassword": "Uložit heslo",
    "auth.passwordMismatch": "Hesla se neshodují.",
    "auth.samePassword": "Zvolte jiné heslo než to současné.",
    "auth.passwordUpdateFailed":
      "Heslo se nepodařilo uložit. Zkuste to znovu nebo požádejte o nový odkaz.",
    "auth.passwordSaved": "Heslo je uložené. Můžete pokračovat do aplikace.",
    "auth.emailNotConfirmed":
      "E-mail ještě není potvrzený. Otevřete odkaz z e-mailu a zkuste se přihlásit znovu.",
    "crash.appTitle": "Něco se pokazilo",
    "crash.appDescription":
      "Aplikace se neočekávaně zastavila. Klepnutím na „Zkusit znovu“ ji spustíte znovu. Vaše data jsou v bezpečí.",
    "crash.tabTitle": "Tuto sekci se nepodařilo zobrazit",
    "crash.tabDescription":
      "Ostatní sekce fungují. Zkuste to znovu nebo přejděte jinam.",
    "workspace.loadFailedTitle": "Pracovní prostor se nepodařilo načíst",
    "workspace.loadFailedDescription":
      "Zkontrolujte připojení k internetu a zkuste to znovu.",
    "workspace.setupEyebrow": "PRVNÍ NASTAVENÍ",
    "workspace.setupTitle": "Nastavíme online rezervace",
    "workspace.setupDescription":
      "Tři krátké kroky: jak se jmenujete, první služba a pracovní doba. Vše můžete později změnit.",
    "workspace.namePlaceholder": "Jméno nebo název salonu",
    "workspace.slugPlaceholder": "Odkaz pro rezervace",
    "workspace.servicePlaceholder": "První služba",
    "workspace.pricePlaceholder": "Cena v Kč",
    "workspace.durationPlaceholder": "Délka, minuty",
    "workspace.bookingIntervalLabel": "Rozestup začátků online rezervací",
    "workspace.bookingAutoConfirmLabel":
      "Potvrzovat online rezervace automaticky",
    "workspace.bookingAutoConfirmHint":
      "Klient dostane potvrzenou rezervaci hned. Když je vypnuto, každá žádost čeká na vaše potvrzení.",
    "workspace.bookingIntervalHelp":
      "Určuje časy začátku online rezervací. Při vytváření rezervace nejdřív uvidíte stejné časy, jakýkoli čas po 15 minutách najdete pod tlačítkem „Jiný čas“. Délka se nastavuje zvlášť u každé služby.",
    "workspace.bookingInterval15": "Každých 15 min",
    "workspace.bookingInterval30": "Každých 30 min",
    "workspace.bookingInterval45": "Každých 45 min",
    "workspace.bookingInterval60": "Každou hodinu",
    "workspace.bookingInterval90": "Každých 1 h 30 min",
    "workspace.bookingIntervalCustom": "Vlastní krok",
    "workspace.bookingIntervalCustomLabel": "Krok rezervace v minutách",
    "workspace.bookingIntervalCustomPlaceholder": "Od 5 do 420 minut",
    "workspace.bookingIntervalCustomHelp":
      "Zadejte hodnotu v násobcích 5 minut (od 5 do 420).",
    "workspace.bookingIntervalPreview":
      "Časy pro online rezervaci se zobrazí každých {duration}.",
    "workspace.bookingNoticeLabel": "Kdy uzavřít rezervace pro klienty",
    "workspace.bookingNoticeHelp":
      "Určete, jak dlouho před začátkem se už klient nebude moci objednat. Platí pouze pro online rezervace.",
    "workspace.bookingNoticeNoLimit": "Bez omezení",
    "workspace.bookingNotice1Hour": "1 hodina",
    "workspace.bookingNotice2Hours": "2 hodiny",
    "workspace.bookingNotice4Hours": "4 hodiny",
    "workspace.bookingNotice12Hours": "12 hodin",
    "workspace.bookingNotice24Hours": "24 hodin",
    "workspace.bookingNoticeCustom": "Vlastní čas",
    "workspace.bookingNoticeCustomLabel": "Minut před začátkem",
    "workspace.bookingNoticeCustomPlaceholder": "Od 15 do 10080 minut",
    "workspace.bookingNoticeCustomHelp":
      "Zadejte násobek 15 minut. Maximum je 7 dní.",
    "workspace.bookingNoticeInvalid":
      "Zadejte 0 až 10080 minut v krocích po 15 minutách.",
    "workspace.startTimeLabel": "Začátek pracovní doby",
    "workspace.endTimeLabel": "Konec pracovní doby",
    "workspace.workingDaysLabel": "Pracovní dny",
    "workspace.dayMonday": "Po",
    "workspace.dayTuesday": "Út",
    "workspace.dayWednesday": "St",
    "workspace.dayThursday": "Čt",
    "workspace.dayFriday": "Pá",
    "workspace.daySaturday": "So",
    "workspace.daySunday": "Ne",
    "workspace.setupRequiredFields":
      "Vyplňte název, odkaz pro rezervace a službu.",
    "workspace.slugPreviewLabel": "Odkaz pro klienty",
    "workspace.slugHint":
      "Odkaz navrhneme podle jména. Můžete ho upravit: písmena bez diakritiky, číslice a pomlčka.",
    "workspace.setupRequiredService": "Vyplňte název služby.",
    "workspace.setupRequiredMaster": "Vyplňte jméno a odkaz pro rezervace.",
    "workspace.setupFailed":
      "Nastavení se nepodařilo uložit. Zkontrolujte údaje a zkuste to znovu.",
    "workspace.setupInvalidSlug":
      "Odkaz může obsahovat pouze malá písmena bez diakritiky, číslice a pomlčky.",
    "workspace.setupInvalidService": "Zkontrolujte název služby a cenu.",
    "workspace.priceInvalid": "Zadejte platnou cenu od 0 Kč výše.",
    "workspace.durationInvalid": "Zadejte celé číslo od 1 do 1440 minut.",
    "workspace.bookingIntervalInvalid":
      "Zadejte krok od 5 do 420 minut, který je násobkem 5.",
    "workspace.workingDaysInvalid": "Vyberte alespoň jeden pracovní den.",
    "workspace.scheduleInvalid":
      "Zadejte čas ve formátu HH:MM. Konec musí být později než začátek.",
    "workspace.setupSaving": "Ukládání…",
    "workspace.setupSave": "Uložit a pokračovat",
    "workspace.settingsTitle": "Pracovní prostor",
    "workspace.settingsDescription":
      "Upravte název, odkaz, krok a dobu uzavření online rezervací. Pracovní dny a přestávky nastavíte v kalendáři.",
    "workspace.settingsSlugHint":
      "Po změně odkazu přestane původní odkaz pro rezervace fungovat. Odkazy pro správu existujících rezervací zůstanou platné.",
    "workspace.settingsEdit": "Upravit nastavení",
    "workspace.settingsName": "Jméno nebo název salonu",
    "workspace.settingsSlug": "Odkaz pro rezervace",
    "workspace.settingsSave": "Uložit nastavení",
    "workspace.settingsSaving": "Ukládání…",
    "workspace.settingsNameInvalid": "Název musí obsahovat 1 až 120 znaků.",
    "workspace.settingsSlugTaken": "Tento odkaz už někdo používá. Zvolte jiný.",
    "workspace.settingsAdvancedSchedule":
      "Rozvrh obsahuje zvláštní pracovní dobu nebo přestávky. Zde jej zatím nelze upravit.",
    "workspace.settingsSaveFailed":
      "Nastavení se nepodařilo uložit. Zkuste to znovu.",
    "workspace.setupStepMaster": "Jméno a odkaz",
    "workspace.setupStepMasterDescription":
      "Takto vás uvidí klienti na rezervační stránce.",
    "workspace.setupStepService": "První služba",
    "workspace.setupStepServiceDescription":
      "Přidejte službu, kterou si klienti vyberou při rezervaci.",
    "workspace.aiTranslationNotice":
      "Později vám aplikace může nabídnout překlady služeb pomocí AI. Jde pouze o návrhy: AI se může mýlit, proto překlad před uložením zkontrolujte a případně upravte.",
    "workspace.setupStepSchedule": "Pracovní dny a hodiny",
    "workspace.setupStepScheduleDescription":
      "Vyberte dny a časový interval, kdy přijímáte klienty.",
    "workspace.setupCompleteTitle": "Online rezervace jsou připravené",
    "workspace.setupCompleteDescription":
      "Pošlete odkaz klientům, třeba na Instagram nebo WhatsApp: sami si vyberou službu a čas.",
    "workspace.setupOpenDashboard": "Přejít na rezervace",
    "workspace.setupOpenBooking": "Otevřít rezervační stránku",
    "workspace.setupNext": "Pokračovat",
    "workspace.setupBack": "Zpět",
    "workspace.setupFinish": "Hotovo",
    "workspace.setupShareLink": "Poslat odkaz klientům",
    "workspace.serviceExamplePlaceholder": "Například manikúra s gel lakem",
    "workspace.nameExamplePlaceholder":
      "Například Anna Nováková nebo Studio Anna",
    "mobile.description":
      "Rezervace, klienti a online objednávky v jedné aplikaci.",
    "mobile.demoMode": "Demo režim",
    "mobile.pushPrimerLater": "Teď ne",
    "mobile.pushPrimerEnable": "Zapnout upozornění",
    "mobile.pushPrimerBody":
      "Dáme vědět, když se klient objedná nebo návštěvu zruší, ráno ukážeme plán dne a večer připomeneme označit návštěvy. Bez reklam.",
    "mobile.pushPrimerTitle": "Upozornění",
    "mobile.firstStepNotifications": "Zapněte upozornění na nové rezervace",
    "mobile.firstStepPublicPage": "Uveďte adresu pro klienty",
    "mobile.firstStepServices": "Přidejte všechny své služby",
    "mobile.firstStepShareLink": "Pošlete odkaz na rezervace klientům",
    "mobile.firstStepsHide": "Skrýt první kroky",
    "mobile.firstStepsProgress": "Hotovo {done} z {total}",
    "mobile.firstStepsTitle": "První kroky",
    "mobile.todaySchedule": "Dnešní rozvrh",
    "mobile.freeSlots": "Volné termíny",
    "mobile.freeSlotsDescription": "Vyberte službu, datum a volný termín.",
    "mobile.freeSlotsChooseService": "Vyberte službu",
    "mobile.freeSlotsChooseDate": "Dostupné dny",
    "mobile.freeSlotsChooseTime": "Volné termíny",
    "mobile.freeSlotsNoAvailability":
      "Tento měsíc nejsou pro vybranou službu volné termíny.",
    "mobile.freeSlotsNoSlots":
      "Ve vybraný den nejsou volné termíny. Zvolte jiný den.",
    "mobile.freeSlotsLoadFailed":
      "Volné termíny se nepodařilo načíst. Zkuste to znovu.",
    "mobile.freeSlotsBook": "Objednat klienta",
    "mobile.freeSlotsShareTab": "Sdílet",
    "mobile.freeSlotsBookTab": "Najít a objednat",
    "mobile.freeSlotsShareDescription": "Volné termíny na příštích 14 dní.",
    "mobile.freeSlotsShareAvailabilityNote":
      "Čas začátku závisí na vybrané službě.",
    "mobile.freeSlotsShareAction": "Sdílet rozvrh",
    "mobile.freeSlotsShareNoAvailability":
      "V příštích 14 dnech nejsou volné termíny.",
    "mobile.freeSlotsShareFailed": "Nabídku sdílení se nepodařilo otevřít.",
    "mobile.freeSlotsShareOpened": "Vyberte aplikaci pro odeslání rozvrhu.",
    "mobile.freeSlotsShareDownloaded":
      "Obrázek se stáhl. Nyní ho můžete poslat přes aplikaci pro zprávy.",
    "mobile.freeSlotsSharePeriod": "Období sdílení",
    "mobile.freeSlotsShareStartDate": "Od data",
    "mobile.freeSlotsShareEndDate": "Do data",
    "mobile.freeSlotsShareRangeLimit": "Lze vybrat období až 90 dnů.",
    "mobile.freeSlotsShareInvalidRange":
      "Datum konce nesmí být před datem začátku.",
    "mobile.freeSlotsShareRangeTooLong": "Období nesmí být delší než 90 dnů.",
    "mobile.freeSlotsShareFormat": "Formát",
    "mobile.freeSlotsShareTextFormat": "Text",
    "mobile.freeSlotsShareGraphicFormat": "Obrázek",
    "mobile.freeSlotsSharePreview": "Náhled",
    "mobile.freeSlotsShareGraphicTitle": "Volné časy k objednání",
    "mobile.freeSlotsShareBookingLink": "Online rezervace",
    "mobile.bookingRequests": "Žádosti",
    "mobile.bookingRequestsHint": "Čekají na potvrzení",
    "mobile.waitingList": "Seznam náhradníků",
    "mobile.waitingListAdd": "Přidat do seznamu náhradníků",
    "mobile.waitingListAddExisting": "Přidat stávajícího klienta",
    "mobile.waitingListAddNew": "Vytvořit nového klienta",
    "mobile.waitingListEdit": "Záznam v seznamu náhradníků",
    "mobile.waitingListCustomer": "Klient nebo nový kontakt",
    "mobile.waitingListSearchCustomerLabel": "Vyhledat klienta",
    "mobile.waitingListSearchCustomer":
      "Zadejte jméno, telefon nebo e-mail a vyhledejte klienta",
    "mobile.waitingListCustomerName": "Jméno klienta",
    "mobile.waitingListSelectedCustomer": "Vybraný klient: {name}",
    "mobile.waitingListEmail": "E-mail klienta",
    "mobile.waitingListPhone": "Telefon klienta",
    "mobile.waitingListContactRequired":
      "U nového kontaktu vyplňte e-mail nebo telefon.",
    "mobile.waitingListBookingPartialFailure":
      "Objednávka byla vytvořena, ale stav v seznamu náhradníků nebyl aktualizován. Zkontrolujte seznam.",
    "mobile.waitingListService": "Služba",
    "mobile.waitingListDate": "Požadované datum",
    "mobile.waitingListFrom": "Čas od",
    "mobile.waitingListTo": "Čas do",
    "mobile.waitingListNote": "Poznámka",
    "mobile.waitingListEmpty": "Seznam náhradníků je zatím prázdný.",
    "mobile.waitingListLoadFailed": "Seznam náhradníků se nepodařilo načíst.",
    "mobile.waitingListStale":
      "Aktualizace se nezdařila. Zobrazuji poslední načtené údaje.",
    "mobile.waitingListSaveFailed": "Změny se nepodařilo uložit.",
    "mobile.waitingListDuplicateCustomer":
      "Klient s tímto e-mailem nebo telefonem již existuje. Najděte ho a vyberte ze seznamu.",
    "mobile.waitingListRemoveAll": "Odebrat všechny",
    "mobile.waitingListRemoveAllPrompt":
      "Odebrat všechny aktivní záznamy ({count})? Historie zůstane zachována.",
    "mobile.waitingListRemoveAllConfirm": "Odebrat všechny záznamy",
    "mobile.waitingListRemovePrompt":
      "Odebrat klienta {name} ze seznamu náhradníků?",
    "mobile.waitingListStatusActive": "Čeká",
    "mobile.waitingListStatusBooked": "Objednán",
    "mobile.waitingListStatusRemoved": "Odebrán",
    "mobile.waitingListMatches": "Klienti ze seznamu náhradníků",
    "mobile.waitingListMatchesDescription":
      "Tito klienti zvolili stejnou službu a vyhovuje jim čas. Vyberte klienta a potvrďte volný termín.",
    "mobile.waitingListMatchesEmpty": "Pro tento termín nejsou vhodní klienti.",
    "mobile.waitingListBook": "Objednat klienta",
    "mobile.bookingRequestsEmpty": "Zatím tu nejsou žádné nové žádosti.",
    "mobile.bookingRequestsLoadFailed":
      "Žádosti se nepodařilo načíst. Zkuste to znovu.",
    "mobile.bookingRequestAccept": "Potvrdit",
    "mobile.bookingRequestDecline": "Odmítnout",
    "mobile.bookingRequestDeclinePrompt": "Odmítnout tuto žádost?",
    "mobile.bookingRequestMoveToWaitingList": "Do seznamu náhradníků",
    "mobile.bookingRequestMoveToWaitingListPrompt":
      "Žádost bude odmítnuta a klient se službou přidán do seznamu náhradníků.",
    "mobile.bookingRequestMoveToWaitingListConfirm": "Přesunout",
    "mobile.bookingRequestMovedToWaitingList":
      "Žádost byla odmítnuta a klient přidán do seznamu náhradníků.",
    "mobile.bookingRequestActionFailed":
      "Žádost se nepodařilo aktualizovat. Její stav se možná změnil. Obnovte seznam.",
    "mobile.bookingRequestUpdated": "Rozhodnutí o žádosti bylo uloženo.",
    "mobile.bookingRequestConfirmed": "Rezervace potvrzena.",
    "mobile.bookingRequestDeclined": "Žádost zamítnuta.",
    "mobile.emailState.pending": "Ve frontě",
    "mobile.emailState.not_configured": "Odesílání není nastaveno",
    "mobile.emailState.processing": "Odesílá se",
    "mobile.emailState.accepted_by_provider": "Přijato e-mailovou službou",
    "mobile.emailState.superseded": "Oznámení již není aktuální",
    "mobile.emailState.failed": "Odeslání selhalo",
    "mobile.emailState.sent": "Doručuje se",
    "mobile.emailState.delayed": "Doručení se zpozdilo",
    "mobile.emailState.delivered": "Doručeno na poštovní server",
    "mobile.emailState.bounced": "Poštovní server odmítl zprávu",
    "mobile.emailState.complained": "Označeno jako spam",
    "mobile.emailState.suppressed": "Doručení zablokováno",
    "mobile.emailDeliveryRefresh": "Obnovit stav",
    "mobile.emailDeliveryTitle": "E-mail klientovi",
    "mobile.emailDeliveryLoadFailed":
      "Stav e-mailu se nepodařilo obnovit. Zkuste to znovu.",
    "mobile.emailDeliveryRecovery":
      "Kontaktujte klienta přímo. Počet opakovaných odeslání je omezen.",
    "mobile.emailDeliveryHint":
      "Doručeno znamená přijetí poštovním serverem, nikoli přečtení klientem.",
    "mobile.emailEventRequest": "Žádost o rezervaci",
    "mobile.emailEventConfirmation": "Potvrzení",
    "mobile.emailEventCancellation": "Zrušení",
    "mobile.emailEventDecline": "Žádost odmítnuta",
    "mobile.bookingRequestEmailNotConfigured":
      "Rozhodnutí bylo uloženo, ale e-mailové doručování zatím není nastaveno. Klient oznámení nedostane, dokud nebude zapnuto.",
    "mobile.minutes": "min",
    "mobile.available": "Volno",
    "mobile.pending": "Čeká na potvrzení",
    "mobile.confirmed": "Potvrzeno",
    "mobile.statusCancelledByCustomer": "Zrušeno klientem",
    "mobile.statusCancelledByMaster": "Zrušeno mistrem",
    "mobile.statusCompleted": "Dokončeno",
    "mobile.statusNoShow": "Klient nepřišel",
    "mobile.appointmentDetails": "Detail rezervace",
    "mobile.visitNote": "Poznámka k návštěvě",
    "mobile.visitNotePlaceholder": "Přidejte poznámku pro další návštěvu",
    "mobile.visitNoteSave": "Uložit poznámku",
    "mobile.visitNoteSaved": "Poznámka byla uložena",
    "mobile.visitNoteSaveFailed": "Poznámku se nepodařilo uložit.",
    "mobile.recurringBooking": "Opakovat rezervaci",
    "mobile.recurringBookingHint":
      "Vytvoříme samostatné rezervace. Nejvýše 24 návštěv; dostupnost ověříme pro každý termín.",
    "mobile.recurringWeekly": "Každý týden",
    "mobile.recurringBiweekly": "Každé 2 týdny",
    "mobile.recurringOccurrenceCount": "Celkem návštěv (2–24)",
    "mobile.recurringCancelFuture": "Zrušit budoucí rezervace série",
    "mobile.recurringCancelPrompt":
      "Zruší se pouze budoucí čekající a potvrzené rezervace série. Dokončené návštěvy zůstanou v historii.",
    "mobile.recurringCancelAffectedTitle": "Budou zrušeny:",
    "mobile.recurringCancelNoFuture":
      "Nejsou žádné budoucí rezervace ke zrušení.",
    "mobile.recurringCancelPreviewFailed":
      "Seznam rezervací se nepodařilo načíst. Před zrušením to zkuste znovu.",
    "mobile.recurringCancelRetry": "Načíst znovu",
    "mobile.recurringCancelConfirm": "Zrušit budoucí rezervace",
    "mobile.recurringCancelled": "Budoucí rezervace série byly zrušeny",
    "mobile.recurringCancelFailed": "Sérii rezervací se nepodařilo zrušit.",
    "mobile.recurringByCount": "Podle počtu návštěv",
    "mobile.recurringByDate": "Do data",
    "mobile.recurringEndDate": "Poslední datum série",
    "mobile.recurringInvalidEndDate":
      "Datum ukončení musí zahrnovat alespoň dvě návštěvy.",
    "mobile.recurringPreviewFailed":
      "Dostupnost opakovaných termínů se nepodařilo ověřit. Zkuste změnit čas nebo načtení zopakovat.",
    "mobile.recurringConflict": "Tento čas je obsazený nebo je den zavřený.",
    "mobile.recurringSkipDate": "Přeskočit datum",
    "mobile.recurringDateSkipped": "Datum přeskočeno",
    "mobile.appointmentStatus": "Stav",
    "mobile.appointmentStatusUpdated": "Stav rezervace byl aktualizován",
    "mobile.appointmentDate": "Datum",
    "mobile.appointmentTime": "Čas",
    "mobile.appointmentService": "Služba",
    "mobile.appointmentPrice": "Cena",
    "mobile.appointmentOriginalPrice": "Cena před slevou",
    "mobile.appointmentDiscount": "Sleva",
    "mobile.appointmentContact": "Kontakt na klienta",
    "mobile.customerContactLoading": "Načítání telefonního čísla…",
    "mobile.customerContactLoadFailed": "Kontakt klienta se nepodařilo načíst.",
    "mobile.customerCall": "Zavolat",
    "mobile.customerSms": "Napsat SMS",
    "mobile.customerContactActionFailed":
      "Aplikaci pro kontakt se nepodařilo otevřít.",
    "mobile.confirmBooking": "Potvrdit rezervaci",
    "mobile.cancelBooking": "Zrušit rezervaci",
    "mobile.rescheduleBooking": "Přesunout",
    "mobile.editBooking": "Upravit rezervaci",
    "mobile.editBookingDescription":
      "Změňte služby, jejich délku, ceny a slevy. Začátek a klient zůstanou stejné.",
    "mobile.editBookingSave": "Uložit změny",
    "mobile.editBookingSaved": "Rezervace upravena",
    "mobile.editBookingFailed":
      "Rezervaci se nepodařilo upravit. Zkuste to znovu.",
    "mobile.editBookingLoadFailed": "Služby rezervace se nepodařilo načíst.",
    "mobile.editBookingDiscountKept":
      "Sleva rezervace se použije na novou částku.",
    "mobile.editBookingConflictConfirm":
      "S novými službami se rezervace překryje s jinou nebo přesáhne pracovní dobu. Přesto uložit?",
    "mobile.editBookingConflictYes": "Ano, uložit",
    "mobile.moveConflictPrompt":
      "Tento čas je obsazený nebo mimo pracovní dobu. Přesto přesunout na {time}?",
    "mobile.moveAnyway": "Přesunout",
    "mobile.rescheduleCustomTime": "Libovolný čas",
    "mobile.rescheduleCustomTimeHint":
      "Můžete zvolit i obsazený čas: rezervace se překryjí.",
    "mobile.rescheduleConflictConfirm":
      "Čas {time} je obsazený nebo mimo pracovní dobu. Přesto přesunout?",
    "mobile.rescheduleConflictYes": "Ano, přesunout",
    "mobile.calendarDragHint":
      "Podržte rezervaci a přetáhněte ji na jiný den nebo čas.",
    "mobile.rescheduleBookingDescription":
      "Vyberte nový čas. Původní odkaz klienta přestane fungovat, pošlete mu aktualizovanou rezervaci.",
    "mobile.rescheduleBookingSave": "Přesunout rezervaci",
    "mobile.rescheduleBookingFailed":
      "Rezervaci se nepodařilo přesunout. Vyberte jiný čas a zkuste to znovu.",
    "mobile.bookingRescheduled": "Rezervace byla přesunuta",
    "mobile.deleteBooking": "Smazat rezervaci",
    "mobile.bookingDeleted": "Rezervace byla smazána",
    "mobile.deleteBookingConfirmDescription":
      "Rezervace zmizí z kalendáře i z historie klienta. Nepůjde ji obnovit.",
    "mobile.cancelFinishedConfirmDescription":
      "Návštěva zůstane v historii klienta jako zrušená. Klientovi se nic neodešle.",
    "mobile.paymentCancelledWithVisit":
      "Platba {amount} se zruší a zmizí z financí. Pokud byla odeslána do EET, odešle se tam i storno.",
    "mobile.movePaidPrompt":
      "Návštěva je už zaplacená. Přesunem na {time} se znovu stane nadcházející a platba se zruší. Přesunout?",
    "mobile.rescheduleFinishedDescription":
      "Vyberte správný čas návštěvy. Když ji přesunete do budoucna, stane se znovu nadcházející.",
    "mobile.cancelBookingConfirmDescription":
      "Opravdu chcete tuto rezervaci zrušit?",
    "mobile.completeBooking": "Návštěva proběhla",
    "mobile.markNoShow": "Označit jako nedostavení",
    "mobile.completeAfterStartHint":
      "Označit návštěvu jako proběhlou nebo nedostavení lze až po jejím začátku.",
    "mobile.noStatusActions": "Pro tento stav nejsou dostupné žádné akce.",
    "mobile.statusUpdateFailed": "Stav rezervace se nepodařilo změnit.",
    "mobile.shareAppointment": "Sdílet odkaz s klientem",
    "mobile.shareConsent": "Klient souhlasil se zprávami o této rezervaci.",
    "mobile.shareConsentRequired": "Potvrďte souhlas klienta.",
    "mobile.shareManualDelivery":
      "Sdílejte odkaz přes nabídku zařízení a ověřte, že ho klient obdržel.",
    "mobile.shareSheetOpened":
      "Nabídka sdílení byla otevřena. Doručení není potvrzeno; zkontrolujte aplikaci.",
    "mobile.shareSheetFailed":
      "Odkaz se nepodařilo připravit nebo otevřít sdílení. Odeslání není potvrzeno; zkuste to znovu.",
    "mobile.today": "Dnes",
    "mobile.todayLoadFailed": "Nepodařilo se načíst rozvrh.",
    "mobile.todayRetry": "Zkusit znovu",
    "mobile.calendar": "Kalendář",
    "mobile.calendarCurrentTime": "Aktuální čas",
    "mobile.calendarMoreBelow": "Níže další: {count}",
    "mobile.calendarOpenDay": "Otevřít den",
    "mobile.calendarMoreBookings": "Další rezervace: {count}",
    "mobile.calendarCancelledRow": "Zrušené · {count}",
    "mobile.calendarCancelledTitle": "Zrušené rezervace",
    "mobile.calendarDayBookingsCount": "Rezervací: {count}",
    "mobile.calendarSelectDate": "Vyberte datum",
    "mobile.calendarSelectDays": "Nastavit více dní",
    "mobile.calendarSelectionHint":
      "Vyberte data a pak zvolte, zda změnit pouze tato data, nebo opakovat rozvrh pro tyto dny v týdnu.",
    "mobile.calendarCancelSelection": "Zrušit výběr",
    "mobile.calendarSelectedDatesCount": "Vybraná data: {count}",
    "mobile.calendarSelectionPrompt": "Označte dny v kalendáři",
    "mobile.calendarSelectionActions": "Akce",
    "mobile.calendarOpenClosedDays": "Otevřít volné dny: {count}",
    "mobile.calendarCloseOpenDays": "Uzavřít pracovní dny: {count}",
    "mobile.calendarWeeklyAction": "Opakovat pro tyto dny v týdnu",
    "mobile.calendarOpenAndSetSelectedDates":
      "Otevřít a nastavit dobu: {count}",
    "mobile.calendarChangeSelectedDateHours": "Změnit dobu: {count}",
    "mobile.calendarSetSelectedDatesHours": "Nastavit dobu pro dny: {count}",
    "mobile.calendarConfigureDatesTitle": "Nastavit vybraná data",
    "mobile.calendarConfigureDatesDescription":
      "Stejná pracovní doba se použije pouze pro vybraná data. Týdenní rozvrh se nezmění.",
    "mobile.calendarConfigureMixedDatesDescription":
      "Stejná pracovní doba se použije pro všechna vybraná data: zavřená data se otevřou a u pracovních se změní hodiny. Týdenní rozvrh se nezmění.",
    "mobile.calendarOpenAndSetSelectedDatesTitle":
      "Otevřít data a nastavit dobu",
    "mobile.calendarOpenAndSetSelectedDatesDescription":
      "Vybraná data jsou nyní zavřená. Nastavte pracovní dobu, aby byla otevřená. Změní se pouze tato data; týdenní rozvrh zůstane stejný.",
    "mobile.calendarWeeklyTitle": "Rozvrh podle dnů v týdnu",
    "mobile.calendarWeeklyDescription":
      "Rozvrh pro vybrané dny v týdnu se bude opakovat každý týden od dneška. Jednorázové změny jednotlivých dat zůstanou beze změny.",
    "mobile.calendarWeeklyOpen": "Pracovní doba",
    "mobile.calendarWeeklyClosed": "Volno",
    "mobile.calendarWeeklyApply": "Uložit rozvrh",
    "mobile.calendarWeeklySaveFailed":
      "Budoucí rezervace je mimo novou pracovní dobu. Upravte dobu nebo odeberte konfliktní den v týdnu a zkuste to znovu.",
    "mobile.calendarBulkOpenTitle": "Otevřít vybrané dny",
    "mobile.calendarBulkCloseTitle": "Uzavřít vybrané dny",
    "mobile.calendarBulkOpenDescription":
      "Nastavte stejnou pracovní dobu pro všechny vybrané volné dny.",
    "mobile.calendarBulkCloseDescription":
      "Uzavřou se pouze vybraná data. Týdenní rozvrh zůstane beze změny.",
    "mobile.calendarBulkConflictSummary":
      "Data: {dates}. Rezervace, které zůstanou beze změny: {count}.",
    "mobile.calendarBulkSaveFailed": "Vybrané dny se nepodařilo upravit.",
    "mobile.calendarBulkInvalidHours":
      "Konec pracovní doby musí být později než její začátek.",
    "mobile.calendarBulkApply": "Použít změny",
    "mobile.calendarBulkAppliedDates": "Zpracovaná data: {dates}",
    "mobile.customers": "Klienti",
    "mobile.customerSearch": "Jméno, telefon nebo e-mail",
    "mobile.customerRecent": "Nedávné návštěvy",
    "mobile.openCustomerDetails": "Otevřít profil klienta",
    "mobile.customerEmpty":
      "Zatím nemáte žádné klienty. Zobrazí se po vytvoření rezervace.",
    "mobile.customerSearchEmpty": "Tomuto hledání neodpovídají žádní klienti.",
    "mobile.customerLoadFailed": "Klienty nebo historii se nepodařilo načíst.",
    "mobile.customerRetry": "Zkusit znovu",
    "mobile.customerNew": "Noví",
    "mobile.customerReturning": "Vracejí se",
    "mobile.customerLongAbsent": "Dlouho nepřišli",
    "mobile.customerLongAbsentRule":
      "Poslední dokončená návštěva byla před více než 90 dny.",
    "mobile.customerNewRule": "Nula nebo jedna dokončená návštěva.",
    "mobile.customerReturningRule":
      "Alespoň dvě dokončené návštěvy; poslední proběhla před nejvýše 90 dny.",
    "mobile.customerContact": "Kontakty",
    "mobile.customerEdit": "Údaje klienta",
    "mobile.customerEditAction": "Upravit",
    "mobile.customerEditName": "Jméno a příjmení",
    "mobile.customerEditPhone": "Telefon",
    "mobile.customerEditEmail": "E-mail",
    "mobile.customerEditHint":
      "Nové jméno a kontakty se hned projeví v kalendáři i historii návštěv.",
    "mobile.customerEditContactRequired": "Zadejte telefon nebo e-mail.",
    "mobile.customerEditEmailInvalid": "Zkontrolujte e-mail.",
    "mobile.customerEditNameInvalid": "Zadejte jméno.",
    "mobile.customerEditPhoneInvalid": "Zkontrolujte telefonní číslo.",
    "mobile.customerEditSaveFailed": "Uložení se nepovedlo. Zkuste to znovu.",
    "mobile.customerHistory": "Historie rezervací",
    "mobile.customerHistoryEmpty": "Zatím nemá žádné rezervace.",
    "mobile.customerNoteShowMore": "Zobrazit celé",
    "mobile.customerNoteShowLess": "Skrýt poznámku",
    "mobile.customerNote": "Poznámka ke klientovi",
    "mobile.customerNoteAdd": "Přidat",
    "mobile.customerNotePlaceholder": "Alergie, preference, důležité detaily",
    "mobile.customerNoteHint": "Poznámku vidíte jen vy. Klient ji neuvidí.",
    "mobile.customerRegularDiscount": "Stálá sleva, %",
    "mobile.customerRegularDiscountHint":
      "Předvyplní se jako sleva při rezervaci tohoto klienta. U rezervace ji můžete změnit.",
    "mobile.customerRegularDiscountSave": "Uložit slevu",
    "mobile.customerRegularDiscountFailed":
      "Slevu se nepodařilo uložit. Zkuste to znovu.",
    "mobile.customerDelete": "Odstranit klienta",
    "mobile.customerDeleteConfirm":
      "Kontaktní údaje a poznámky klienta budou odstraněny. Historie rezervací a finanční součty zůstanou anonymizované.",
    "mobile.customerDeleteConfirmAction": "Odstranit údaje",
    "mobile.customerDeleteCancel": "Ponechat klienta",
    "mobile.customerDeleteSaving": "Odstraňuji údaje…",
    "mobile.customerDeleteFailed":
      "Údaje klienta se nepodařilo odstranit. Zkuste to znovu.",
    "mobile.customerBooking": "Vytvořit rezervaci",
    "mobile.customerVisitCount": "Dokončené návštěvy",
    "mobile.customerNoContact": "Bez kontaktu",
    "mobile.customerLastVisit": "Naposledy: {date}",
    "mobile.customerNoVisitsYet": "Zatím bez dokončené návštěvy",
    "mobile.calendarClosed": "Nepracovní den",
    "mobile.calendarClosedDescription":
      "Pro tento den nejsou nastavené pracovní hodiny.",
    "mobile.calendarDaySettings": "Nastavit den",
    "mobile.calendarLoadFailed": "Kalendář se nepodařilo načíst",
    "mobile.calendarLoadFailedDescription":
      "Rezervace za toto období se nezobrazují. Zkontrolujte připojení a zkuste to znovu.",
    "mobile.calendarDaySettingsDescription":
      "Změna platí pouze pro vybrané datum a nemění týdenní rozvrh.",
    "mobile.calendarDayOpen": "Pracovní doba",
    "mobile.calendarDayClose": "Volno",
    "mobile.calendarDayStart": "Začátek práce",
    "mobile.calendarDayEnd": "Konec práce",
    "mobile.calendarDayConflictCount": "Rezervace v konfliktu: {count}",
    "mobile.calendarDayConflictDescription":
      "Tyto rezervace zůstanou beze změny. Dostupnost nových rezervací bude odpovídat zvolenému rozvrhu.",
    "mobile.calendarDaySaveFailed": "Pracovní dobu se nepodařilo uložit.",
    "mobile.calendarDayInvalidHours":
      "Zadejte konec pracovní doby po jejím začátku.",
    "mobile.calendarDaySave": "Uložit",
    "mobile.calendarDayReset": "Obnovit týdenní rozvrh",
    "mobile.calendarDayClosedStatus": "Volno",
    "mobile.calendarDayWorkingHours": "Pracovní doba",
    "mobile.calendarDayResetDone": "Týdenní rozvrh byl obnoven",
    "mobile.calendarDayClosedSaved": "Den byl uzavřen pro rezervace",
    "mobile.calendarDayHoursSaved": "Pracovní doba byla aktualizována",
    "mobile.calendarPrevious": "Předchozí datum",
    "mobile.calendarNext": "Následující datum",
    "mobile.calendarPreviousWeek": "Předchozí týden",
    "mobile.calendarNextWeek": "Následující týden",
    "mobile.calendarTapToBook": "Klepnutím vytvoříte rezervaci",
    "mobile.calendarChooseTime": "Vyberte čas začátku",
    "mobile.calendarBookingTab": "Rezervace",
    "mobile.calendarBreakTab": "Přestávka",
    "mobile.calendarDayView": "Den",
    "mobile.calendarWeekView": "Týden",
    "mobile.calendarMonthView": "Měsíc",
    "mobile.calendarPreviousMonth": "Předchozí měsíc",
    "mobile.calendarNextMonth": "Následující měsíc",
    "mobile.monthBookings": "rezervací",
    "mobile.monthBlocks": "bloků",
    "mobile.monthNoBookings": "Žádné rezervace",
    "mobile.weekBookings": "rezervací",
    "mobile.weekNoBookings": "Žádné rezervace",
    "mobile.calendarWorkload": "vytížení",
    "mobile.calendarLoadLow": "nízké <30 %",
    "mobile.calendarLoadMedium": "střední 30–69 %",
    "mobile.calendarLoadHigh": "vysoké ≥70 %",
    "mobile.profile": "Profil",
    "mobile.newBooking": "Nová rezervace",
    "mobile.newBookingNoticeTitle": "Nová rezervace",
    "mobile.newBookingNoticeDescription":
      "Formulář pro vytvoření rezervace bude přidán v dalším kroku MVP.",
    "mobile.newBookingNoticeClose": "Zavřít",
    "mobile.bookingWithCustomer": "S klientem",
    "mobile.bookingWithoutCustomer": "Bez klienta",
    "mobile.customerlessDescription":
      "Pro věci bez klienta, například box nebo manikúru s kolegyní. Čas bude obsazený, ale do přehledů se rezervace nezapočítá.",
    "mobile.customerlessTitle": "Název *",
    "mobile.customerlessTitlePlaceholder": "Například box",
    "mobile.customerlessTitleRequired": "Zadejte název rezervace.",
    "mobile.customerlessDurationInvalid": "Zadejte délku alespoň 5 minut.",
    "mobile.customerlessEndsNextDay": "Rezervace musí skončit ve stejný den.",
    "mobile.customerlessConflict":
      "Tento čas je obsazený jinou rezervací nebo přestávkou. Přesto uložit?",
    "mobile.customerlessConflictYes": "Ano, uložit",
    "mobile.customerlessEditTitle": "Rezervace bez klienta",
    "mobile.customerlessDeleteConfirm":
      "Rezervace bude smazána a tento čas bude znovu dostupný.",
    "mobile.customerlessDeleted": "Rezervace smazána",
    "mobile.manualBookingTitle": "Nová rezervace",
    "mobile.manualBookingDescription":
      "Vytvořte potvrzenou rezervaci pro klienta z kalendáře nebo zpráv.",
    "mobile.manualBookingTimeDescription":
      "Nejprve vyberte službu, datum a volný čas.",
    "mobile.manualBookingCustomerDescription":
      "Vyberte stávajícího klienta nebo přidejte nového.",
    "mobile.manualBookingReviewDescription":
      "Před vytvořením zkontrolujte podrobnosti rezervace.",
    "mobile.manualBookingStepTime": "Čas",
    "mobile.manualBookingStepCustomer": "Klient",
    "mobile.manualBookingStepReview": "Kontrola",
    "mobile.manualBookingExistingCustomer": "Stávající klient",
    "mobile.manualBookingNewCustomer": "Nový klient",
    "mobile.manualBookingSearchCustomer": "Hledat klienta",
    "mobile.manualBookingSearchHint":
      "Zadejte jméno, telefon nebo e-mail klienta. Zobrazíme pouze shody.",
    "mobile.manualBookingNoCustomers": "Zatím nemáte žádné klienty.",
    "mobile.manualBookingCustomerName": "Jméno klienta *",
    "mobile.manualBookingCustomerEmail": "E-mail klienta",
    "mobile.manualBookingCustomerPhone": "Telefon klienta",
    "mobile.manualBookingService": "Služby",
    "mobile.manualBookingServices": "Služby *",
    "mobile.manualBookingAddService": "Přidat službu",
    "mobile.manualBookingSummaryTime": "Čas",
    "mobile.manualBookingSummaryPhone": "Telefon",
    "mobile.manualBookingSummaryClient": "Klient",
    "mobile.manualBookingChooseService": "Vybrat službu",
    "mobile.manualBookingMoveServiceUp": "Posunout službu výše",
    "mobile.manualBookingMoveServiceDown": "Posunout službu níže",
    "mobile.manualBookingRemoveService": "Odebrat službu",
    "mobile.manualBookingAddOneMore": "Dalším klepnutím přidáte službu znovu",
    "mobile.manualBookingRemoveOne": "Odebrat jednu",
    "mobile.manualBookingNoServicesSelected": "Vyberte jednu nebo více služeb.",
    "mobile.manualBookingServicesRequired": "Vyberte alespoň jednu službu.",
    "mobile.manualBookingServiceLimitReached":
      "V jedné rezervaci lze vybrat nejvýše 20 služeb.",
    "mobile.manualBookingCurrencyMismatch":
      "V jedné rezervaci lze kombinovat pouze služby ve stejné měně.",
    "mobile.manualBookingTotal": "celkem",
    "mobile.manualBookingServicePrice": "Cena pro tuto rezervaci",
    "mobile.manualBookingEditPriceHint":
      "Změnit cenu nebo slevu jen pro tuto rezervaci",
    "mobile.linePrice": "Cena",
    "mobile.lineTotal": "Celkem",
    "mobile.linePriceInvalid":
      "Cena a celkem od 0, sleva 0 až 100 %. Celkem nejvýše cena.",
    "mobile.manualBookingDiscount": "Sleva, %",
    "mobile.manualBookingDiscountInvalid":
      "Sleva musí být celé číslo od 0 do 100.",
    "mobile.manualBookingListTotal": "Cena před slevou",
    "mobile.manualBookingDiscountAmount": "Sleva",
    "mobile.manualBookingFinalTotal": "Konečná cena",
    "mobile.manualBookingDate": "Datum *",
    "mobile.manualBookingTime": "Volný termín *",
    "mobile.manualBookingNoSlots": "Pro toto datum nejsou volné termíny.",
    "mobile.closedDayTitle": "Den je zavřený",
    "mobile.closedDayDescription":
      "{date} nepracujete. Otevře se jen toto datum, a to i pro online rezervace.",
    "mobile.closedDayOpen": "Otevřít den",
    "mobile.slotsShowAllTimes": "Jiný čas · po 15 min",
    "mobile.slotsShowGridTimes": "Jen časy online rezervace",
    "mobile.slotsGridHint":
      "Zvýrazněné časy odpovídají intervalu online rezervace. Rezervace mimo něj může zablokovat okolní online termíny.",
    "mobile.slotsNoGridTimes":
      "V intervalu online rezervace není volný čas. Zobrazeny jsou všechny časy po 15 minutách.",
    "mobile.manualBookingDuration": "Délka rezervace",
    "mobile.manualBookingPrice": "Cena, Kč *",
    "mobile.manualBookingNote": "Poznámka mistra",
    "mobile.manualBookingNotePlaceholder": "Například klient z Instagramu",
    "mobile.manualBookingCreate": "Vytvořit rezervaci",
    "mobile.manualBookingCreated": "Rezervace vytvořena",
    "mobile.manualBookingNameRequired": "Zadejte jméno klienta.",
    "mobile.manualBookingPopularCustomers": "Častí klienti",
    "mobile.manualBookingChooseCustomer":
      "Vyberte klienta: najděte ho přes vyhledávání.",
    "mobile.manualBookingEditInCustomers":
      "Kontakty klienta upravíte v sekci Klienti.",
    "mobile.manualBookingEmailInvalid": "Zadejte platný e-mail.",
    "mobile.manualBookingDateInvalid": "Vyberte platné datum.",
    "mobile.manualBookingTimeRequired": "Vyberte volný termín.",
    "mobile.manualBookingDurationInvalid":
      "Délka musí být mezi 1 a 1440 minutami.",
    "mobile.manualBookingPriceInvalid": "Cena musí být nezáporné číslo.",
    "mobile.manualBookingConflict":
      "Tento termín je již obsazený. Obnovte termíny a vyberte jiný.",
    "mobile.manualBookingLoadFailed":
      "Nepodařilo se načíst klienty nebo volné termíny.",
    "mobile.bookings": "Rezervace",
    "mobile.expectedRevenue": "Očekávané tržby",
    "mobile.receivedRevenue": "Přijato",
    "mobile.todayExpectedRevenue": "Očekáváno {amount}",
    "mobile.finances": "Finance",
    "mobile.financeSummaryTitle": "Finanční přehled",
    "mobile.financeMonthlyRange": "Měsíc",
    "mobile.financeCustomRange": "Období",
    "mobile.financeFromDate": "Od",
    "mobile.financeToDate": "Do",
    "mobile.financeIncome": "Částky podle rezervací",
    "mobile.financeActual": "Přijato",
    "mobile.financeActualDescription":
      "Platby za dokončené návštěvy podle data návštěvy; bez výdajů.",
    "mobile.financeProfitUnavailable":
      "Nejde o zisk: výdaje se zde nezohledňují.",
    "mobile.financeShowDetails": "Zobrazit podrobnosti",
    "mobile.financeHideDetails": "Skrýt podrobnosti",
    "mobile.financeAppointments": "Rezervace",
    "mobile.financePreviousMonth": "Předchozí měsíc",
    "mobile.financeNextMonth": "Následující měsíc",
    "mobile.financeExpected": "Očekává se",
    "mobile.financeExpectedDescription":
      "Budoucí rezervace podle ceny služby; platba není potvrzena.",
    "mobile.financeCompletedAppointments": "Dokončené rezervace",
    "mobile.financeUpcomingAppointments": "Nadcházející rezervace",
    "mobile.financeCanceledAppointments": "Zrušené rezervace",
    "mobile.financeNoShowAppointments": "Nedostavení se",
    "mobile.financeEmpty": "V tomto období nejsou žádné rezervace.",
    "mobile.financeLoadFailed": "Finanční přehled se nepodařilo načíst.",
    "mobile.financeRetry": "Zkusit znovu",
    "mobile.financeNewCustomers": "Noví klienti",
    "mobile.financeReturningCustomers": "Vracející se klienti",
    "mobile.financeBookedHours": "Obsazené hodiny",
    "mobile.financeWeeklyIncome": "Příjem po týdnech",
    "mobile.financeNoReceivedIncome": "Zatím nebyly přijaty žádné platby.",
    "mobile.profileWorkingDays": "Pracovní dny v týdnu: {count}",
    "mobile.profileShareBooking": "Sdílet odkaz",
    "mobile.profileShareFailed":
      "Sdílení se nepodařilo otevřít. Zkopírujte odkaz výše.",
    "mobile.profileWorkingHours": "Pracovní doba: {hours}",
    "mobile.profileGroupBusiness": "Můj byznys",
    "workspace.publicPageGroup": "Veřejná stránka",
    "workspace.publicPageHint":
      "Zobrazí se na vaší rezervační stránce. Všechna pole jsou nepovinná.",
    "workspace.publicAddress": "Adresa",
    "workspace.publicAbout": "O mně",
    "workspace.publicInstagram": "Instagram",
    "workspace.publicInstagramHint":
      "Vaše jméno na Instagramu, například anna.nails",
    "workspace.publicCancellationPolicy": "Storno podmínky",
    "workspace.publicNotSet": "Nenastaveno",
    "workspace.publicInstagramInvalid":
      "Zadejte platné jméno na Instagramu: písmena, čísla, tečky a podtržítka.",
    "workspace.publicPageTooLong":
      "Adresa: nejvýše 200 znaků na jednom řádku. O mně a storno podmínky: nejvýše 300.",
    "mobile.profileGroupApp": "Aplikace",
    "mobile.profileBookingIntervalRow": "Interval online rezervací",
    "booking.chooseServiceFirst":
      "Nejdřív vyberte službu, pak ukážeme volné časy.",
    "booking.otherDate": "Jiné datum",
    "mobile.profileBookingInterval": "Interval online rezervací: {duration}",
    "mobile.profileOpenBooking": "Otevřít rezervační stránku",
    "mobile.notificationsTitle": "Oznámení",
    "mobile.notificationsDescription":
      "Dostanete upozornění, když zákazník pošle novou žádost o rezervaci.",
    "mobile.notificationsOn": "Zapnuto",
    "mobile.notificationsOff": "Vypnuto",
    "mobile.notificationsEnable": "Zapnout",
    "mobile.notificationsOpenSettings": "Otevřít Nastavení",
    "mobile.notificationsDeniedHint":
      "Oznámení jsou vypnutá. Zapněte je v Nastavení iOS, ať vám nové žádosti neujdou.",
    "mobile.notificationsMorningSummary": "Ranní přehled",
    "mobile.notificationsMorningSummaryHint":
      "Počet dnešních rezervací a první začátek, v 7:30",
    "mobile.notificationsCloseDay": "Uzavřete den",
    "mobile.notificationsCloseDayHint":
      "Večerní připomínka návštěv bez označení",
    "mobile.paymentReceived": "Přijato za rezervaci",
    "mobile.visitDiscount": "Sleva",
    "mobile.tip": "Spropitné",
    "mobile.tipInvalid": "Spropitné: částka od 0",
    "mobile.checkoutToPay": "K úhradě",
    "mobile.checkoutWithoutDiscount": "Bez slevy",
    "mobile.checkoutPaidEarlier": "Přijato dříve",
    "mobile.checkoutAutomaticTip":
      "O {amount} více než celkem: rozdíl bude spropitné.",
    "mobile.paymentAmountHint": "Cena služby",
    "mobile.paymentAmountInvalid":
      "Zadejte částku od 0 do 99 999 999,99 (max. 2 desetinná místa).",
    "mobile.paymentSave": "Uložit platbu",
    "mobile.paymentSaved": "Platba uložena",
    "mobile.paymentSaveFailed": "Platbu se nepodařilo uložit.",
    "mobile.paymentAmountLabel": "Částka",
    "mobile.paymentMethodCash": "Hotovost",
    "mobile.paymentMethodCard": "Karta",
    "mobile.paymentMethodQr": "QR na místě",
    "mobile.paymentMethodTransfer": "Převod později",
    "mobile.paymentMethodUnspecified": "Bez způsobu",
    "mobile.paymentMethodRequired": "Vyberte způsob platby.",
    "mobile.paymentAccept": "Přijmout platbu",
    "mobile.paymentPaidOf": "Přijato {paid} z {price}",
    "mobile.paymentAddMore": "Přidat platbu",
    "mobile.paymentAutomaticDiscount":
      "Méně než cena: {amount} bude sleva, dluh nevznikne.",
    "mobile.paymentFinishFree": "Dokončit bez platby",
    "mobile.visitCompletedTitle": "Návštěva dokončena",
    "mobile.visitCompletedReceived": "Přijato",
    "mobile.visitCompletedBack": "Zpět k rezervaci",
    "mobile.paymentVoid": "Zrušit",
    "mobile.paymentVoided": "Zrušeno",
    "mobile.paymentVoidFailed": "Platbu se nepodařilo zrušit.",
    "mobile.paymentsLoadFailed": "Platby se nepodařilo načíst.",
    "mobile.eetRow": "EET",
    "mobile.placesRow": "Místa práce",
    "mobile.placesNone": "Nenastaveno",
    "mobile.placesHint":
      "Pracujete ve více salonech? Přidejte je sem. U rezervace pak vyberete salon a pruh nahoře na kartě v kalendáři bude v jeho barvě. Je to nepovinné.",
    "mobile.placesAdd": "Přidat místo",
    "mobile.placesEmpty": "Zatím žádné místo.",
    "mobile.placeEdit": "Upravit místo",
    "mobile.placeNew": "Nové místo",
    "mobile.placeName": "Název",
    "mobile.placeNamePlaceholder": "Například Salon Lotos",
    "mobile.placeColor": "Barva",
    "mobile.placeDelete": "Smazat místo",
    "mobile.placeDeleteConfirm":
      "Smazat místo? Rezervace zůstanou, jen ztratí označení místa.",
    "mobile.placeSaveFailed": "Místo se nepodařilo uložit. Zkuste to znovu.",
    "mobile.placeNameInvalid": "Zadejte název do 60 znaků.",
    "mobile.placeLimit": "Můžete přidat až 10 míst.",
    "mobile.placeField": "Místo",
    "mobile.placeFieldHint": "Nepovinné. Rezervace bude v barvě místa.",
    "mobile.placeNoneOption": "Neuvedeno",
    "mobile.placeChangeFailed": "Místo rezervace se nepodařilo změnit.",
    "mobile.placeColorGreen": "Zelená",
    "mobile.placeColorBlue": "Modrá",
    "mobile.placeColorRaspberry": "Malinová",
    "mobile.placeColorOrange": "Oranžová",
    "mobile.placeColorTeal": "Tyrkysová",
    "mobile.eetOn": "Zapnuto",
    "mobile.eetOff": "Vypnuto",
    "mobile.eetTitle": "Elektronická evidence tržeb",
    "mobile.eetDescription":
      "Od 1. ledna 2027 se platby v hotovosti, kartou a QR na místě evidují v EET. Chvilio je odešle samo při každé přijaté platbě. Pozdější převody se neodesílají.",
    "mobile.eetEicLabel": "DIČ",
    "mobile.eetEicInvalid": "Zadejte DIČ ve tvaru CZ12345678.",
    "mobile.eetUnitLabel": "Číslo provozovny (z DIS+)",
    "mobile.eetUnitInvalid": "Zadejte číslo provozovny číslicemi.",
    "mobile.eetEnvironmentLabel": "Kam odesílat",
    "mobile.eetEnvironmentProduction": "Ostrá EET",
    "mobile.eetEnvironmentPlayground": "Testovací (Playground)",
    "mobile.eetCertificateTitle": "Certifikát pokladny",
    "mobile.eetCertificateHint":
      "Soubor .p12 z aplikace Správa pokladních certifikátů na daneelektronicky.cz a jeho heslo. Ukládáme ho šifrovaně.",
    "mobile.eetCertificateNone": "Certifikát není nahraný",
    "mobile.eetCertificateValid": "{eic}, platí do {date}",
    "mobile.eetCertificatePassword": "Heslo certifikátu",
    "mobile.eetCertificatePick": "Vybrat soubor .p12",
    "mobile.eetCertificateUploaded": "Certifikát uložen",
    "mobile.eetCertificateWrong": "Nesprávný soubor nebo heslo.",
    "mobile.eetCertificateExpired": "Platnost certifikátu vypršela.",
    "mobile.eetCertificateFailed": "Certifikát se nepodařilo uložit.",
    "mobile.eetEnabledLabel": "Odesílat platby do EET",
    "mobile.eetEnabledHint": "Je potřeba certifikát se stejným DIČ.",
    "mobile.eetErrorCertificateMismatch": "Certifikát patří jinému DIČ.",
    "mobile.eetPaymentPending": "EET: odesílá se",
    "mobile.eetPaymentConfirmed": "EET: přijato",
    "mobile.eetPaymentRejected": "EET: chyba {code}",
    "mobile.nextBooking": "Další rezervace",
    "mobile.calendarManualBooking": "Rezervace od vás",
    "mobile.calendarOnlineBooking": "Online rezervace",
    "mobile.calendarStateNow": "Právě probíhá",
    "mobile.calendarStateUnclosed": "Neuzavřená",
    "mobile.todayNowUntil": "Právě probíhá · do {time}",
    "mobile.todayNextIn": "Další · za {duration}",
    "mobile.todayUnclosed": "Skončila · neuzavřená",
    "mobile.todayCloseVisit": "Uzavřít návštěvu",
    "mobile.todayVisitDone": "Proběhla",
    "mobile.todayProgress": "Hotovo {done} z {total} · zbývá {left}",
    "mobile.calendarBreak": "Přestávka",
    "mobile.noBookingsToday": "Na dnešek nemáte žádné rezervace.",
    "mobile.noBookingsOnDay": "Na tento den nejsou žádné rezervace.",
    "mobile.daySchedule": "Denní rozvrh",
    "mobile.firstService": "První služba",
    "mobile.manualBookingChooseServiceFirst":
      "Nejdřív vyberte službu, pak ukážeme volné časy.",
    "mobile.manualBookingLastServiceHint":
      "Předvyplnili jsme službu z poslední návštěvy klienta.",
    "mobile.noServices": "Zatím nemáte žádné aktivní služby.",
    "mobile.workingHours": "Pracovní doba",
    "mobile.publicBookingLink": "Veřejný odkaz pro rezervace",
    "mobile.publicBookingDescription":
      "Klienti si mohou vybrat službu a volný termín.",
    "mobile.settings": "Nastavení",
    "mobile.personalBlocks": "Osobní bloky",
    "mobile.personalBlockEmpty": "Na nejbližší dny nemáte žádné osobní bloky.",
    "mobile.personalBlockTitle": "Uzavřít čas",
    "mobile.personalBlockEditTitle": "Upravit přestávku",
    "mobile.personalBlockDescription":
      "Přidejte pauzu nebo osobní záležitost. Čas zmizí z volných termínů.",
    "mobile.personalBlockDate": "Datum",
    "mobile.personalBlockDatePlaceholder": "RRRR-MM-DD",
    "mobile.personalBlockDateInvalid": "Zadejte datum ve formátu RRRR-MM-DD.",
    "mobile.personalBlockStart": "Začátek",
    "mobile.personalBlockEnd": "Konec",
    "mobile.personalBlockTimePlaceholder": "HH:MM",
    "mobile.personalBlockTimeInvalid": "Zadejte čas ve formátu HH:MM.",
    "mobile.personalBlockEndBeforeStart": "Konec musí být později než začátek.",
    "mobile.personalBlockReason": "Název nebo důvod",
    "mobile.personalBlockReasonPlaceholder": "Například oběd",
    "mobile.personalBlockCreate": "Uzavřít čas",
    "mobile.personalBlockSaveChanges": "Uložit změny",
    "mobile.personalBlockAdd": "Přidat pauzu",
    "mobile.personalBlockDelete": "Smazat",
    "mobile.personalBlockDeleteConfirm":
      "Přestávka bude odstraněna a tento čas bude znovu dostupný pro rezervace.",
    "mobile.personalBlockOverlap":
      "Čas se překrývá s existující rezervací nebo blokem.",
    "mobile.personalBlockCreated": "Osobní blok byl přidán",
    "mobile.personalBlockUpdated": "Přestávka byla upravena",
    "mobile.personalBlockDeleted": "Osobní blok byl smazán",
    "mobile.datePickerChoose": "Vyberte datum",
    "mobile.datePickerToday": "Dnes",
    "mobile.datePickerPreviousMonth": "Předchozí měsíc",
    "mobile.datePickerNextMonth": "Další měsíc",
    "mobile.services": "Služby",
    "mobile.servicesDescription": "Spravujte služby, ceny a délku rezervací.",
    "mobile.serviceAdd": "Přidat službu",
    "mobile.serviceEdit": "Upravit",
    "mobile.serviceArchive": "Archivovat",
    "mobile.serviceRestore": "Obnovit",
    "mobile.serviceEmpty": "Zatím nemáte žádné služby.",
    "mobile.serviceArchiveEmpty": "Archiv služeb je prázdný.",
    "mobile.serviceActive": "Aktivní",
    "mobile.serviceArchived": "Archiv",
    "mobile.serviceName": "Název služby *",
    "mobile.serviceChoose": "Vyberte službu",
    "mobile.serviceSearch": "Hledat podle názvu, popisu nebo kategorie",
    "mobile.serviceSearchClear": "Vymazat hledání",
    "mobile.serviceSearchEmpty": "Žádné služby nebyly nalezeny.",
    "mobile.serviceFiltersClear": "Zrušit filtry",
    "mobile.serviceCategory": "Kategorie",
    "mobile.serviceCategoryHint":
      "Vyberte existující kategorii nebo zadejte novou.",
    "mobile.serviceCategoryPlaceholder": "Například manikúra",
    "mobile.serviceAllCategories": "Vše",
    "mobile.serviceActions": "Akce se službou",
    "mobile.serviceCategoryOrder": "Pořadí kategorií",
    "mobile.serviceCategoryOrderHint":
      "V tomto pořadí se kategorie zobrazují v aplikaci i na rezervační stránce.",
    "mobile.serviceCategoryMoveUp": "Výš",
    "mobile.serviceCategoryMoveDown": "Níž",
    "mobile.serviceCategoryOrderSave": "Uložit pořadí",
    "mobile.serviceUncategorized": "Bez kategorie",
    "mobile.serviceDescription": "Popis",
    "mobile.serviceDuration": "Délka *",
    "mobile.servicePrice": "Cena *",
    "mobile.serviceCurrency": "Měna *",
    "mobile.serviceBufferBefore": "Pauza před, minuty",
    "mobile.serviceBufferAfter": "Pauza po, minuty",
    "mobile.serviceSortOrder": "Pořadí v seznamu",
    "mobile.serviceSectionMain": "Základní údaje",
    "mobile.serviceSectionTimePrice": "Čas a cena",
    "mobile.serviceSectionMore": "Další",
    "mobile.serviceSortOrderHint":
      "Čím menší číslo, tím výš je služba v seznamu pro klienty.",
    "mobile.serviceBufferHint":
      "Pauza před a po zabírá čas v kalendáři, ale klient ji nevidí a neplatí za ni.",
    "mobile.serviceBookingStep": "Krok online rezervace",
    "mobile.serviceBookingStepDefault": "Obecný · {duration}",
    "mobile.serviceBookingStepHint":
      "Jak často klientům nabízet volné časy pro tuto službu. Například pro službu na 1 hodinu se hodí krok 1 hodina. „Obecný“ použije krok z nastavení rezervací.",
    "mobile.serviceBookingStepInvalid":
      "Krok rezervace musí být 5 minut až 7 hodin, po 5 minutách.",
    "mobile.serviceCategoryNewPlaceholder": "Nebo zadejte novou kategorii",
    "mobile.serviceSourceLanguage": "Jazyk původního názvu",
    "mobile.serviceTranslationReviewHint":
      "AI se může mýlit nebo změnit význam. Každý překlad před uložením zkontrolujte a případně upravte. Název, popis a kategorie se odesílají službě OpenAI; používání API může být zpoplatněno zvlášť.",
    "mobile.serviceTranslationQuotaWarning":
      "Pro tento pracovní prostor zbývá na tento měsíc {remaining} z {limit} bezplatných generování AI překladů.",
    "mobile.serviceTranslationQuotaExceeded":
      "Měsíční bezplatný limit generování AI překladů byl vyčerpán. Obnoví se na začátku příštího měsíce.",
    "mobile.serviceTranslateWithAi": "Navrhnout překlad pomocí AI",
    "mobile.serviceTranslationLoading": "Připravují se překlady…",
    "mobile.serviceTranslationFailed":
      "Překlad se nepodařilo připravit. Zkuste to znovu.",
    "mobile.serviceTranslationNameRequired": "Nejprve zadejte název služby.",
    "mobile.serviceTranslationsShow": "Zadat překlady ručně",
    "mobile.serviceTranslationsHide": "Skrýt překlady",
    "mobile.serviceTranslationsTitle": "Překlady",
    "mobile.serviceSave": "Uložit službu",
    "mobile.serviceCreate": "Vytvořit službu",
    "mobile.serviceArchiveConfirm":
      "Služba zmizí z nových rezervací, ale staré rezervace zůstanou.",
    "mobile.serviceLoadFailed": "Nepodařilo se načíst služby.",
    "mobile.serviceNameInvalid": "Zadejte název do 120 znaků.",
    "mobile.durationNoTime": "Nezabere čas · 0 min",
    "mobile.visitDuration": "Délka",
    "mobile.visitDurationHint": "Změnit délku jen pro tuto rezervaci",
    "mobile.visitDurationRequired":
      "Vybrané služby nezaberou žádný čas. Nastavte délku alespoň jedné z nich.",
    "mobile.visitDurationConflictConfirm":
      "S novou délkou se rezervace překryje s jinou nebo přesáhne pracovní dobu. Přesto uložit?",
    "booking.addTimedService": "Pro výběr času přidejte hlavní službu",
    "mobile.serviceDurationInvalid": "Délka musí být mezi 0 a 1440 minutami.",
    "mobile.servicePriceInvalid": "Cena musí být číslo od 0 do 1 000 000.",
    "mobile.serviceCurrencyInvalid": "Použijte třípísmenný kód měny.",
    "mobile.serviceBufferInvalid":
      "Pauza musí být celé číslo od 0 do 240 minut.",
    "mobile.serviceDescriptionInvalid": "Popis nesmí být delší než 1000 znaků.",
    "mobile.serviceSortOrderInvalid":
      "Pořadí musí být celé číslo od 0 do 100 000.",
    "mobile.signOut": "Odhlásit se",
    "mobile.deleteAccount": "Smazat účet",
    "mobile.deleteAccountDescription":
      "Trvale smaže účet, studio, služby, klienty a všechny rezervace. Klienti nedostanou žádné upozornění.",
    "mobile.deleteAccountConfirm": "Smazat natrvalo",
    "mobile.deleteAccountConfirmDescription":
      "Tuto akci nelze vrátit. Předem si uložte vše potřebné a informujte klienty o budoucích rezervacích.",
    "mobile.deleteAccountFailed":
      "Účet se nepodařilo smazat. Zkontrolujte připojení a zkuste to znovu.",
    "booking.description":
      "Vyberte službu a volný čas, pak nechte kontakt — potvrzení přijde e-mailem.",
    "booking.loadingContext": "Načítáme stránku rezervace…",
    "booking.unavailableTitle": "Stránka rezervace není dostupná",
    "booking.unavailableDescription":
      "Odkaz může být neúplný nebo stránka dočasně vypnutá. Požádejte prosím o nový odkaz.",
    "booking.unavailable": "Stránku rezervace se nepodařilo načíst.",
    "booking.availabilityFailed": "Volné termíny se nepodařilo ověřit.",
    "booking.submitFailed":
      "Rezervaci se nepodařilo odeslat. Zkontrolujte připojení a zkuste to znovu.",
    "booking.bookingWith": "Objednáváte se k",
    "booking.chooseService": "Vyberte službu",
    "booking.searchServices": "Hledat podle názvu nebo kategorie",
    "booking.selectedServices": "Vybrané služby",
    "booking.removeService": "Odstranit: {name}",
    "booking.remove": "Odstranit",
    "booking.totalDuration": "Celkový čas",
    "booking.totalPrice": "Celkem",
    "booking.categoryOther": "Bez kategorie",
    "booking.noMatchingServices": "Nic nenalezeno. Upravte hledání.",
    "booking.noServices": "Momentálně nejsou dostupné žádné služby.",
    "booking.slotNoLongerAvailable":
      "Tento čas už není volný. Vyberte si jiný termín.",
    "booking.tooManyPendingRequests":
      "U tohoto mistra už máte několik nepotvrzených žádostí. Počkejte na odpověď nebo mistra kontaktujte přímo.",
    "booking.chooseDate": "Vyberte datum",
    "booking.chooseTime": "Vyberte čas",
    "booking.yourDetails": "Vaše údaje",
    "booking.name": "Jméno",
    "booking.email": "E-mail",
    "booking.emailRequired": "Zadejte e-mail pro odeslání žádosti.",
    "booking.emailInvalid": "Zadejte platný e-mail.",
    "booking.emailNotificationNotice":
      "Na tuto adresu vám pošleme zprávu, až mistr rozhodne o žádosti. Reklamní e-maily neposíláme.",
    "booking.phone": "Telefon",
    "booking.note": "Poznámka",
    "booking.confirm": "Potvrdit rezervaci",
    "booking.confirmed": "Rezervace potvrzena",
    "booking.requestReceived": "Žádost o rezervaci byla odeslána",
    "booking.autoConfirmedNotice":
      "Vaše rezervace je potvrzená. Podrobnosti jsme vám poslali e-mailem.",
    "booking.pendingConfirmation":
      "Mistr termín potvrdí a ozve se vám. S dotazy se obraťte přímo na mistra.",
    "booking.close": "Zavřít",
    "booking.autoConfirmedNoticeNoEmail":
      "Vaše rezervace je potvrzená. Těšíme se na vás!",
    "booking.whatNext": "Co bude dál",
    "booking.nextPending":
      "Mistr žádost zkontroluje a termín potvrdí, v případě potřeby vám zavolá.",
    "booking.nextConfirmed":
      "Termín je pro vás rezervovaný. Přidejte si návštěvu do kalendáře, ať nezapomenete.",
    "booking.nextChange":
      "Pokud potřebujete termín změnit nebo zrušit, kontaktujte mistra.",
    "booking.addToCalendar": "Přidat do kalendáře",
    "booking.openMap": "Otevřít v mapě",
    "booking.bookAnother": "Rezervovat další",
    "booking.timeZoneNotice":
      "Časy jsou uvedené v časovém pásmu mistra: {zone}.",
    "booking.privacyPolicy": "Zásady ochrany osobních údajů",
    "booking.metaTitle": "{name} — online rezervace",
    "booking.metaDescription": "Online rezervace: {services}.",
    "booking.metaDescriptionGeneric": "Objednejte se online u {name}.",
    "booking.ogBookOnline": "Rezervace online",
    "booking.openInMaps": "Otevřít v mapách",
    "booking.openInstagram": "Otevřít profil na Instagramu",
    "booking.cancellationPolicy": "Storno podmínky",
    "booking.noSlots": "Pro toto datum nejsou volné termíny.",
    "booking.selectService": "Vyberte službu a zobrazí se volné termíny.",
    "booking.selectTime": "Vyberte volný termín.",
    "booking.required": "Vyplňte povinná pole.",
    "booking.loadingSlots": "Kontrolujeme volné termíny…",
    "booking.nameRequired": "Zadejte své jméno.",
    "booking.chooseAnotherDate": "Zkontrolovat další pracovní den",
    "booking.availableTimesForDate": "Volné termíny pro {date}",
    "booking.noSlotsForDate": "Pro {date} nejsou volné termíny.",
    "booking.requiredHint": "Pole označená * jsou povinná.",
    "booking.optional": "nepovinné",
    "booking.nearestFree": "Nejbližší volný termín",
    "booking.pick": "Vybrat",
    "booking.dayFull": "bez volných termínů",
    "booking.nextFreeDay": "Další den s volným termínem",
    "booking.noFreeTimeSoon":
      "V příštích třech týdnech není volný termín. Zkuste jiné datum.",
    "booking.chooseSlot": "Vyberte termín",
    "booking.stepOf": "Krok {current} ze {total}",
    "booking.back": "Zpět",
    "booking.change": "Změnit",
    "booking.continue": "Pokračovat",
    "booking.toTime": "Vybrat termín",
    "booking.recommended": "Doporučené",
    "booking.allCategories": "Všechny kategorie",
    "booking.priceFrom": "od {price}",
    "booking.selectedCount": "Vybráno: {count}",
    "booking.showSelected": "Zobrazit vybrané služby",
    "booking.morning": "Dopoledne",
    "booking.afternoon": "Odpoledne",
    "booking.evening": "Večer",
    "booking.addNote": "Přidat poznámku",
    "booking.where": "Kde",
    "booking.searchResults": "Nalezeno: {count}",
    "booking.descriptionNoEmail":
      "Mistr rezervaci potvrdí a v případě potřeby vám zavolá.",
    "booking.emailNoticeNoEmail":
      "Použijeme ho jen k této rezervaci. Reklamní e-maily neposíláme.",
    "booking.phoneRequired": "Zadejte telefon, aby vás mistr mohl kontaktovat.",
    "booking.phoneInvalid": "Zadejte platné telefonní číslo.",
    "booking.manageUnavailableTitle": "Odkaz není platný",
    "booking.manageUnavailable":
      "Odkaz vypršel nebo rezervace již není dostupná. Požádejte mistra o nový odkaz.",
    "booking.manageDescription": "Podrobnosti rezervace",
    "booking.manageConfirm": "Potvrdit rezervaci",
    "booking.manageCancel": "Zrušit rezervaci",
    "booking.manageCancelPrompt":
      "Opravdu chcete rezervaci zrušit? Tuto akci nelze vrátit.",
    "booking.manageCancelConfirm": "Potvrdit zrušení",
    "booking.manageKeepBooking": "Ponechat rezervaci",
    "booking.managePending": "Čeká na potvrzení",
    "booking.manageConfirmed": "Potvrzeno",
    "booking.manageCancelled": "Zrušeno",
    "booking.manageCompleted": "Dokončeno",
    "booking.manageActionFailed":
      "Rezervaci se nepodařilo změnit. Zkuste to znovu.",
    "booking.manageStarted":
      "Termín už začal, proto ho nelze online změnit. Kontaktujte přímo mistra.",
  },
  en: {
    "common.appName": "Chvilio",
    "common.language": "Language",
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.back": "Back",
    "common.next": "Continue",
    "common.retry": "Try again",
    "common.loading": "Loading…",
    "common.done": "Done",
    "common.close": "Close",
    "common.edit": "Edit",
    "common.delete": "Delete",
    "common.error":
      "We could not complete that action. Please try again shortly.",
    "auth.emailLabel": "Email",
    "auth.passwordLabel": "Password",
    "auth.passwordHint": "At least 8 characters",
    "auth.requiredHint": "Fields marked with * are required.",
    "auth.showPassword": "Show password",
    "auth.hidePassword": "Hide password",
    "auth.signIn": "Sign in",
    "auth.signInTitle": "Welcome back",
    "auth.signInPrompt": "Already have an account? Sign in",
    "auth.signUp": "Create account",
    "auth.signUpTitle": "Create your master account",
    "auth.signUpPrompt": "Don't have an account? Sign up",
    "auth.emailInvalid": "Enter a valid email address.",
    "auth.passwordTooShort": "Password must contain at least 8 characters.",
    "auth.invalidCredentials":
      "We could not sign you in. Check your email and password, then try again.",
    "auth.accountExists": "This email is already registered. Try signing in.",
    "auth.networkError":
      "Could not connect. Check your internet connection and try again.",
    "auth.sessionRestoreFailed":
      "Your session could not be restored. Sign in again.",
    "auth.signOutFailed": "Could not sign out. Try again.",
    "auth.confirmationTitle": "Confirm your email",
    "auth.confirmationCallbackFailed":
      "We could not open this link. It may have expired, already been used, or been opened on another device. Request a new email in the app you are using now.",
    "auth.confirmationDescription":
      "We sent you a confirmation link. Open the email, confirm your account, then return to the app.",
    "auth.confirmationEmailLabel": "Confirmation email sent to",
    "auth.confirmationBackToSignIn": "Go to sign in",
    "auth.forgotPassword": "Forgot password?",
    "auth.recoveryTitle": "Reset your password",
    "auth.recoveryDescription":
      "Enter your email. If the account can receive this message, we will send a link. Open it on the device and browser where you requested it.",
    "auth.sendRecovery": "Send reset link",
    "auth.resendConfirmation": "Resend confirmation",
    "auth.resendWait": "Try again in",
    "auth.seconds": "s",
    "auth.emailRequestSent":
      "If this address can receive the message, a link is on its way. Check your inbox and spam folder.",
    "auth.newPasswordTitle": "Set a new password",
    "auth.newPasswordDescription":
      "Choose a new password to restore access to your account.",
    "auth.confirmPassword": "Confirm new password",
    "auth.savePassword": "Save password",
    "auth.passwordMismatch": "Passwords do not match.",
    "auth.samePassword": "Choose a password different from your current one.",
    "auth.passwordUpdateFailed":
      "Could not save the password. Try again or request a new reset link.",
    "auth.passwordSaved": "Password saved. You can now continue to the app.",
    "auth.emailNotConfirmed":
      "Your email is not confirmed yet. Open the link in the email and try signing in again.",
    "crash.appTitle": "Something went wrong",
    "crash.appDescription":
      "The app stopped unexpectedly. Tap Try again to restart it. Your data is safe.",
    "crash.tabTitle": "This section could not be shown",
    "crash.tabDescription":
      "The other sections still work. Try again or open another section.",
    "workspace.loadFailedTitle": "We could not load your workspace",
    "workspace.loadFailedDescription":
      "Check your internet connection and try again.",
    "workspace.setupEyebrow": "FIRST SETUP",
    "workspace.setupTitle": "Let's set up online booking",
    "workspace.setupDescription":
      "Three short steps: your name, first service and working hours. You can change everything later.",
    "workspace.namePlaceholder": "Your name or salon name",
    "workspace.slugPlaceholder": "Booking link",
    "workspace.servicePlaceholder": "First service",
    "workspace.pricePlaceholder": "Price in CZK",
    "workspace.durationPlaceholder": "Duration in minutes",
    "workspace.bookingIntervalLabel": "Online booking start interval",
    "workspace.bookingAutoConfirmLabel":
      "Confirm online bookings automatically",
    "workspace.bookingAutoConfirmHint":
      "Clients get a confirmed booking right away. When off, every request waits for your confirmation.",
    "workspace.bookingIntervalHelp":
      "This sets online booking start times. When you create a booking, you see the same times first, and any 15-minute time is one tap away under “Other time”. Service duration is set separately for each service.",
    "workspace.bookingInterval15": "Every 15 min",
    "workspace.bookingInterval30": "Every 30 min",
    "workspace.bookingInterval45": "Every 45 min",
    "workspace.bookingInterval60": "Every hour",
    "workspace.bookingInterval90": "Every 1 hr 30 min",
    "workspace.bookingIntervalCustom": "Custom step",
    "workspace.bookingIntervalCustomLabel": "Booking step in minutes",
    "workspace.bookingIntervalCustomPlaceholder": "From 5 to 420 minutes",
    "workspace.bookingIntervalCustomHelp":
      "Enter a value in 5-minute increments (from 5 to 420).",
    "workspace.bookingIntervalPreview":
      "Online booking times will appear every {duration}.",
    "workspace.bookingNoticeLabel": "When to stop accepting bookings",
    "workspace.bookingNoticeHelp":
      "Choose how long before a visit clients can no longer book it. This applies to online booking only.",
    "workspace.bookingNoticeNoLimit": "No limit",
    "workspace.bookingNotice1Hour": "1 hour",
    "workspace.bookingNotice2Hours": "2 hours",
    "workspace.bookingNotice4Hours": "4 hours",
    "workspace.bookingNotice12Hours": "12 hours",
    "workspace.bookingNotice24Hours": "24 hours",
    "workspace.bookingNoticeCustom": "Custom",
    "workspace.bookingNoticeCustomLabel": "Minutes before start",
    "workspace.bookingNoticeCustomPlaceholder": "15 to 10080 minutes",
    "workspace.bookingNoticeCustomHelp":
      "Enter a multiple of 15 minutes, up to 7 days.",
    "workspace.bookingNoticeInvalid":
      "Enter 0 to 10080 minutes in 15-minute increments.",
    "workspace.startTimeLabel": "Workday starts",
    "workspace.endTimeLabel": "Workday ends",
    "workspace.workingDaysLabel": "Working days",
    "workspace.dayMonday": "Mon",
    "workspace.dayTuesday": "Tue",
    "workspace.dayWednesday": "Wed",
    "workspace.dayThursday": "Thu",
    "workspace.dayFriday": "Fri",
    "workspace.daySaturday": "Sat",
    "workspace.daySunday": "Sun",
    "workspace.setupRequiredFields":
      "Complete the workspace name, booking link, and service fields.",
    "workspace.slugPreviewLabel": "Link for your clients",
    "workspace.slugHint":
      "We suggest a link from your name. You can change it: Latin letters, digits and hyphens.",
    "workspace.setupRequiredService": "Enter the service name.",
    "workspace.setupRequiredMaster": "Enter your name and booking link.",
    "workspace.setupFailed":
      "We could not save the setup. Check the details and try again.",
    "workspace.setupInvalidSlug":
      "The booking link can contain only lowercase letters, numbers, and hyphens.",
    "workspace.setupInvalidService": "Check the service name and price.",
    "workspace.priceInvalid": "Enter a valid price of 0 CZK or more.",
    "workspace.durationInvalid":
      "Enter a whole number between 1 and 1440 minutes.",
    "workspace.bookingIntervalInvalid":
      "Enter a step from 5 to 420 minutes in 5-minute increments.",
    "workspace.workingDaysInvalid": "Choose at least one working day.",
    "workspace.scheduleInvalid":
      "Enter time in HH:MM format. The end must be after the start.",
    "workspace.setupSaving": "Saving…",
    "workspace.setupSave": "Save and continue",
    "workspace.settingsTitle": "Workspace settings",
    "workspace.settingsDescription":
      "Update the name, booking link, booking interval, and online booking notice. Configure working days and breaks in the calendar.",
    "workspace.settingsSlugHint":
      "Changing the booking link disables the old booking link. Management links for existing appointments will still work.",
    "workspace.settingsEdit": "Edit settings",
    "workspace.settingsName": "Your name or salon name",
    "workspace.settingsSlug": "Booking link",
    "workspace.settingsSave": "Save settings",
    "workspace.settingsSaving": "Saving…",
    "workspace.settingsNameInvalid":
      "The name must be between 1 and 120 characters.",
    "workspace.settingsSlugTaken":
      "This booking link is already in use. Choose another.",
    "workspace.settingsAdvancedSchedule":
      "This schedule has date-specific hours or breaks and cannot be edited here yet.",
    "workspace.settingsSaveFailed":
      "Could not save settings. Please try again.",
    "workspace.setupStepMaster": "Name and link",
    "workspace.setupStepMasterDescription":
      "This is how clients see you on your booking page.",
    "workspace.setupStepService": "First service",
    "workspace.setupStepServiceDescription":
      "Add the service clients will be able to choose when booking.",
    "workspace.aiTranslationNotice":
      "Later, the app can suggest AI translations for your service. These are drafts only: AI can make mistakes, so review and edit each translation before saving.",
    "workspace.setupStepSchedule": "Working days and hours",
    "workspace.setupStepScheduleDescription":
      "Choose the days and time range when you accept clients.",
    "workspace.setupCompleteTitle": "Online booking is ready",
    "workspace.setupCompleteDescription":
      "Send the link to your clients, for example on Instagram or WhatsApp: they pick the service and time themselves.",
    "workspace.setupOpenDashboard": "Go to bookings",
    "workspace.setupOpenBooking": "Open booking page",
    "workspace.setupNext": "Continue",
    "workspace.setupBack": "Back",
    "workspace.setupFinish": "Finish",
    "workspace.setupShareLink": "Send the link to clients",
    "workspace.serviceExamplePlaceholder": "For example, gel manicure",
    "workspace.nameExamplePlaceholder":
      "For example, Anna Novak or Studio Anna",
    "mobile.description": "Bookings, clients and online booking in one app.",
    "mobile.demoMode": "Demo mode",
    "mobile.pushPrimerLater": "Not now",
    "mobile.pushPrimerEnable": "Turn on notifications",
    "mobile.pushPrimerBody":
      "We tell you when a client books or cancels, show the day's plan in the morning and remind you to mark visits in the evening. No ads.",
    "mobile.pushPrimerTitle": "Notifications",
    "mobile.firstStepNotifications": "Turn on alerts for new bookings",
    "mobile.firstStepPublicPage": "Add your address for clients",
    "mobile.firstStepServices": "Add all your services",
    "mobile.firstStepShareLink": "Send your booking link to clients",
    "mobile.firstStepsHide": "Hide first steps",
    "mobile.firstStepsProgress": "{done} of {total} done",
    "mobile.firstStepsTitle": "First steps",
    "mobile.todaySchedule": "Today's schedule",
    "mobile.freeSlots": "Free slots",
    "mobile.freeSlotsDescription":
      "Choose a service, date, and available time.",
    "mobile.freeSlotsChooseService": "Choose a service",
    "mobile.freeSlotsChooseDate": "Available days",
    "mobile.freeSlotsChooseTime": "Available times",
    "mobile.freeSlotsNoAvailability":
      "No times are available for this service this month.",
    "mobile.freeSlotsNoSlots":
      "No times are available on this date. Choose another day.",
    "mobile.freeSlotsLoadFailed":
      "Couldn't load available times. Please try again.",
    "mobile.freeSlotsBook": "Book client",
    "mobile.freeSlotsShareTab": "Share",
    "mobile.freeSlotsBookTab": "Find & book",
    "mobile.freeSlotsShareDescription": "Available times for the next 14 days.",
    "mobile.freeSlotsShareAvailabilityNote":
      "Start times depend on the service selected.",
    "mobile.freeSlotsShareAction": "Share schedule",
    "mobile.freeSlotsShareNoAvailability":
      "No times are available in the next 14 days.",
    "mobile.freeSlotsShareFailed": "Couldn't open the share menu.",
    "mobile.freeSlotsShareOpened": "Choose an app to send the schedule.",
    "mobile.freeSlotsShareDownloaded":
      "Image downloaded. You can now send it from your messaging app.",
    "mobile.freeSlotsSharePeriod": "Sharing period",
    "mobile.freeSlotsShareStartDate": "From date",
    "mobile.freeSlotsShareEndDate": "To date",
    "mobile.freeSlotsShareRangeLimit": "Choose a period of up to 90 days.",
    "mobile.freeSlotsShareInvalidRange":
      "The end date must be on or after the start date.",
    "mobile.freeSlotsShareRangeTooLong":
      "The period cannot be longer than 90 days.",
    "mobile.freeSlotsShareFormat": "Format",
    "mobile.freeSlotsShareTextFormat": "Text",
    "mobile.freeSlotsShareGraphicFormat": "Image",
    "mobile.freeSlotsSharePreview": "Preview",
    "mobile.freeSlotsShareGraphicTitle": "Available appointment times",
    "mobile.freeSlotsShareBookingLink": "Book online",
    "mobile.bookingRequests": "Requests",
    "mobile.bookingRequestsHint": "Awaiting your confirmation",
    "mobile.waitingList": "Waiting list",
    "mobile.waitingListAdd": "Add to waiting list",
    "mobile.waitingListAddExisting": "Add existing client",
    "mobile.waitingListAddNew": "Create new client",
    "mobile.waitingListEdit": "Waiting list entry",
    "mobile.waitingListCustomer": "Customer or new contact",
    "mobile.waitingListSearchCustomerLabel": "Search for a client",
    "mobile.waitingListSearchCustomer":
      "Enter a name, phone, or email to search for a client",
    "mobile.waitingListCustomerName": "Customer name",
    "mobile.waitingListSelectedCustomer": "Selected client: {name}",
    "mobile.waitingListEmail": "Customer email",
    "mobile.waitingListPhone": "Customer phone",
    "mobile.waitingListContactRequired":
      "Add an email or phone number for a new contact.",
    "mobile.waitingListBookingPartialFailure":
      "The appointment was created, but the waiting list status wasn't updated. Check the list.",
    "mobile.waitingListService": "Service",
    "mobile.waitingListDate": "Preferred date",
    "mobile.waitingListFrom": "Time from",
    "mobile.waitingListTo": "Time to",
    "mobile.waitingListNote": "Note",
    "mobile.waitingListEmpty": "The waiting list is empty.",
    "mobile.waitingListLoadFailed": "Couldn't load the waiting list.",
    "mobile.waitingListStale":
      "Couldn't refresh. Showing the last loaded data.",
    "mobile.waitingListSaveFailed": "Couldn't save the changes.",
    "mobile.waitingListDuplicateCustomer":
      "A client with this email or phone already exists. Find and select them from the list.",
    "mobile.waitingListRemoveAll": "Remove all",
    "mobile.waitingListRemoveAllPrompt":
      "Remove all {count} active entries? Their history will remain.",
    "mobile.waitingListRemoveAllConfirm": "Remove all entries",
    "mobile.waitingListRemovePrompt": "Remove {name} from the waiting list?",
    "mobile.waitingListStatusActive": "Waiting",
    "mobile.waitingListStatusBooked": "Booked",
    "mobile.waitingListStatusRemoved": "Removed",
    "mobile.waitingListMatches": "Waiting list matches",
    "mobile.waitingListMatchesDescription":
      "These clients chose the same service and match this time. Select a client and confirm the available slot.",
    "mobile.waitingListMatchesEmpty": "No clients match this time.",
    "mobile.waitingListBook": "Book client",
    "mobile.bookingRequestsEmpty": "There are no new requests yet.",
    "mobile.bookingRequestsLoadFailed":
      "Couldn't load requests. Please try again.",
    "mobile.bookingRequestAccept": "Confirm",
    "mobile.bookingRequestDecline": "Decline",
    "mobile.bookingRequestDeclinePrompt": "Decline this request?",
    "mobile.bookingRequestMoveToWaitingList": "Move to waiting list",
    "mobile.bookingRequestMoveToWaitingListPrompt":
      "This request will be declined, and the client and service added to the waiting list.",
    "mobile.bookingRequestMoveToWaitingListConfirm": "Move",
    "mobile.bookingRequestMovedToWaitingList":
      "Request declined and client added to the waiting list.",
    "mobile.bookingRequestActionFailed":
      "Couldn't update the request. Its status may have changed. Refresh the list.",
    "mobile.bookingRequestUpdated": "Your decision was saved.",
    "mobile.bookingRequestConfirmed": "Booking confirmed.",
    "mobile.bookingRequestDeclined": "Request declined.",
    "mobile.emailState.pending": "Queued",
    "mobile.emailState.not_configured": "Sending is not configured",
    "mobile.emailState.processing": "Sending",
    "mobile.emailState.accepted_by_provider": "Accepted by email provider",
    "mobile.emailState.superseded": "No longer current",
    "mobile.emailState.failed": "Sending failed",
    "mobile.emailState.sent": "Delivery in progress",
    "mobile.emailState.delayed": "Delivery delayed",
    "mobile.emailState.delivered": "Delivered to mail server",
    "mobile.emailState.bounced": "Rejected by mail server",
    "mobile.emailState.complained": "Marked as spam",
    "mobile.emailState.suppressed": "Delivery blocked",
    "mobile.emailDeliveryRefresh": "Refresh status",
    "mobile.emailDeliveryTitle": "Customer email",
    "mobile.emailDeliveryLoadFailed":
      "Could not refresh email status. Try again.",
    "mobile.emailDeliveryRecovery":
      "Contact the customer directly. Failed messages are not resent indefinitely.",
    "mobile.emailDeliveryHint":
      "Delivered means accepted by the mail server; it does not confirm that the customer read the email.",
    "mobile.emailEventRequest": "Booking request",
    "mobile.emailEventConfirmation": "Confirmation",
    "mobile.emailEventCancellation": "Cancellation",
    "mobile.emailEventDecline": "Request declined",
    "mobile.bookingRequestEmailNotConfigured":
      "Your decision was saved, but email delivery is not configured yet. The client will not receive a notification until it is enabled.",
    "mobile.minutes": "min",
    "mobile.available": "Available",
    "mobile.pending": "Pending confirmation",
    "mobile.confirmed": "Confirmed",
    "mobile.statusCancelledByCustomer": "Cancelled by customer",
    "mobile.statusCancelledByMaster": "Cancelled by master",
    "mobile.statusCompleted": "Completed",
    "mobile.statusNoShow": "No-show",
    "mobile.appointmentDetails": "Appointment details",
    "mobile.visitNote": "Visit note",
    "mobile.visitNotePlaceholder": "Add a note for the next visit",
    "mobile.visitNoteSave": "Save note",
    "mobile.visitNoteSaved": "Note saved",
    "mobile.visitNoteSaveFailed": "Could not save the note.",
    "mobile.recurringBooking": "Repeat appointment",
    "mobile.recurringBookingHint":
      "We’ll create separate appointments. Up to 24 visits; availability is checked for each date.",
    "mobile.recurringWeekly": "Every week",
    "mobile.recurringBiweekly": "Every 2 weeks",
    "mobile.recurringOccurrenceCount": "Total visits (2–24)",
    "mobile.recurringCancelFuture": "Cancel future appointments in series",
    "mobile.recurringCancelPrompt":
      "Only future pending and confirmed appointments in this series will be cancelled. Completed visits stay in history.",
    "mobile.recurringCancelAffectedTitle": "Appointments to be cancelled:",
    "mobile.recurringCancelNoFuture":
      "There are no future appointments to cancel.",
    "mobile.recurringCancelPreviewFailed":
      "Could not load the appointment list. Retry before cancelling.",
    "mobile.recurringCancelRetry": "Try again",
    "mobile.recurringCancelConfirm": "Cancel future appointments",
    "mobile.recurringCancelled": "Future appointments in the series cancelled",
    "mobile.recurringCancelFailed": "Could not cancel the appointment series.",
    "mobile.recurringByCount": "By number of visits",
    "mobile.recurringByDate": "Until date",
    "mobile.recurringEndDate": "Last date in series",
    "mobile.recurringInvalidEndDate":
      "The end date must include at least two visits.",
    "mobile.recurringPreviewFailed":
      "Could not check availability for repeats. Try changing the time or reload the preview.",
    "mobile.recurringConflict": "This time is occupied or the day is closed.",
    "mobile.recurringSkipDate": "Skip date",
    "mobile.recurringDateSkipped": "Date skipped",
    "mobile.appointmentStatus": "Status",
    "mobile.appointmentStatusUpdated": "Booking status updated",
    "mobile.appointmentDate": "Date",
    "mobile.appointmentTime": "Time",
    "mobile.appointmentService": "Service",
    "mobile.appointmentPrice": "Price",
    "mobile.appointmentOriginalPrice": "Price before discount",
    "mobile.appointmentDiscount": "Discount",
    "mobile.appointmentContact": "Contact customer",
    "mobile.customerContactLoading": "Loading phone number…",
    "mobile.customerContactLoadFailed":
      "Could not load the customer's contact.",
    "mobile.customerCall": "Call",
    "mobile.customerSms": "Text by SMS",
    "mobile.customerContactActionFailed": "Could not open the contact app.",
    "mobile.confirmBooking": "Confirm booking",
    "mobile.cancelBooking": "Cancel booking",
    "mobile.rescheduleBooking": "Reschedule",
    "mobile.editBooking": "Edit booking",
    "mobile.editBookingDescription":
      "Change the services, their duration, prices and discounts. The start time and client stay the same.",
    "mobile.editBookingSave": "Save changes",
    "mobile.editBookingSaved": "Booking updated",
    "mobile.editBookingFailed":
      "Could not update the booking. Please try again.",
    "mobile.editBookingLoadFailed": "Could not load the booking's services.",
    "mobile.editBookingDiscountKept":
      "The booking's discount applies to the new total.",
    "mobile.editBookingConflictConfirm":
      "With the new services the booking overlaps another one or runs past working hours. Save anyway?",
    "mobile.editBookingConflictYes": "Yes, save",
    "mobile.moveConflictPrompt":
      "This time is taken or outside working hours. Move to {time} anyway?",
    "mobile.moveAnyway": "Move",
    "mobile.rescheduleCustomTime": "Any time",
    "mobile.rescheduleCustomTimeHint":
      "You can also pick a taken time: the bookings will overlap.",
    "mobile.rescheduleConflictConfirm":
      "{time} is taken or outside working hours. Move anyway?",
    "mobile.rescheduleConflictYes": "Yes, move",
    "mobile.calendarDragHint":
      "Press and hold a booking to drag it to another day or time.",
    "mobile.rescheduleBookingDescription":
      "Choose a new time. The client's previous link stops working, so share the updated booking with them.",
    "mobile.rescheduleBookingSave": "Move booking",
    "mobile.rescheduleBookingFailed":
      "Could not move the booking. Choose another time and try again.",
    "mobile.bookingRescheduled": "Booking moved",
    "mobile.deleteBooking": "Delete booking",
    "mobile.bookingDeleted": "Booking deleted",
    "mobile.deleteBookingConfirmDescription":
      "The booking disappears from the calendar and the client's history. This cannot be undone.",
    "mobile.cancelFinishedConfirmDescription":
      "The visit stays in the client's history as cancelled. The client gets no message.",
    "mobile.paymentCancelledWithVisit":
      "The payment of {amount} is cancelled and leaves your finances. If it was sent to EET, the cancellation is sent there too.",
    "mobile.movePaidPrompt":
      "This visit is already paid. Moving it to {time} makes it upcoming again and cancels the payment. Move it?",
    "mobile.rescheduleFinishedDescription":
      "Choose the correct time of the visit. If you move it to the future, it becomes upcoming again.",
    "mobile.cancelBookingConfirmDescription":
      "Are you sure you want to cancel this appointment?",
    "mobile.completeBooking": "Visit done",
    "mobile.markNoShow": "Mark as no-show",
    "mobile.completeAfterStartHint":
      "You can mark the visit as done or as a no-show once it has started.",
    "mobile.noStatusActions": "No actions are available for this status.",
    "mobile.statusUpdateFailed": "The booking status could not be changed.",
    "mobile.shareAppointment": "Share customer link",
    "mobile.shareConsent":
      "The customer agreed to receive messages about this appointment.",
    "mobile.shareConsentRequired": "Confirm the customer's consent.",
    "mobile.shareManualDelivery":
      "Share the link using your device, then check that the customer received it.",
    "mobile.shareSheetOpened":
      "The share sheet opened. Delivery is not confirmed; check the sharing app.",
    "mobile.shareSheetFailed":
      "We couldn't prepare the link or open sharing. It is not marked as sent; try again.",
    "mobile.today": "Today",
    "mobile.todayLoadFailed": "The schedule could not be loaded.",
    "mobile.todayRetry": "Try again",
    "mobile.calendar": "Calendar",
    "mobile.calendarCurrentTime": "Current time",
    "mobile.calendarMoreBelow": "More below: {count}",
    "mobile.calendarOpenDay": "Open day",
    "mobile.calendarMoreBookings": "More bookings: {count}",
    "mobile.calendarCancelledRow": "Cancelled · {count}",
    "mobile.calendarCancelledTitle": "Cancelled bookings",
    "mobile.calendarDayBookingsCount": "Bookings: {count}",
    "mobile.calendarSelectDate": "Choose a date",
    "mobile.calendarSelectDays": "Configure several days",
    "mobile.calendarSelectionHint":
      "Select dates, then choose whether to change only those dates or repeat the schedule on those weekdays.",
    "mobile.calendarCancelSelection": "Cancel selection",
    "mobile.calendarSelectedDatesCount": "Dates selected: {count}",
    "mobile.calendarSelectionPrompt": "Tap days in the calendar",
    "mobile.calendarSelectionActions": "Actions",
    "mobile.calendarOpenClosedDays": "Open days off: {count}",
    "mobile.calendarCloseOpenDays": "Close working days: {count}",
    "mobile.calendarWeeklyAction": "Repeat for these weekdays",
    "mobile.calendarOpenAndSetSelectedDates": "Open and set hours: {count}",
    "mobile.calendarChangeSelectedDateHours": "Change hours: {count}",
    "mobile.calendarSetSelectedDatesHours": "Set hours for dates: {count}",
    "mobile.calendarConfigureDatesTitle": "Set selected dates",
    "mobile.calendarConfigureDatesDescription":
      "The same hours apply only to the selected dates. Your weekly schedule will not change.",
    "mobile.calendarConfigureMixedDatesDescription":
      "The same hours apply to all selected dates: closed dates open and working dates get updated hours. Your weekly schedule will not change.",
    "mobile.calendarOpenAndSetSelectedDatesTitle": "Open dates and set hours",
    "mobile.calendarOpenAndSetSelectedDatesDescription":
      "These dates are currently closed. Set working hours to open them. Only these dates change; your weekly schedule stays the same.",
    "mobile.calendarWeeklyTitle": "Schedule by weekday",
    "mobile.calendarWeeklyDescription":
      "The schedule for these weekdays repeats every week starting today. One-off date changes remain unchanged.",
    "mobile.calendarWeeklyOpen": "Working hours",
    "mobile.calendarWeeklyClosed": "Day off",
    "mobile.calendarWeeklyApply": "Save schedule",
    "mobile.calendarWeeklySaveFailed":
      "A future booking falls outside the new working hours. Adjust the hours or remove the conflicting weekday, then try again.",
    "mobile.calendarBulkOpenTitle": "Open selected days",
    "mobile.calendarBulkCloseTitle": "Close selected days",
    "mobile.calendarBulkOpenDescription":
      "Set the same working hours for all selected days off.",
    "mobile.calendarBulkCloseDescription":
      "Only the selected dates will close. Your weekly schedule stays unchanged.",
    "mobile.calendarBulkConflictSummary":
      "Dates: {dates}. Bookings that will stay unchanged: {count}.",
    "mobile.calendarBulkSaveFailed": "Could not update the selected days.",
    "mobile.calendarBulkInvalidHours":
      "Set the end of the work period after its start.",
    "mobile.calendarBulkApply": "Apply changes",
    "mobile.calendarBulkAppliedDates": "Dates processed: {dates}",
    "mobile.customers": "Customers",
    "mobile.customerSearch": "Name, phone, or email",
    "mobile.customerRecent": "Recent visits",
    "mobile.openCustomerDetails": "Open customer profile",
    "mobile.customerEmpty":
      "No customers yet. They appear after a booking is made.",
    "mobile.customerSearchEmpty": "No customers match this search.",
    "mobile.customerLoadFailed": "Customers or history could not be loaded.",
    "mobile.customerRetry": "Try again",
    "mobile.customerNew": "New",
    "mobile.customerReturning": "Returning",
    "mobile.customerLongAbsent": "Haven't visited lately",
    "mobile.customerLongAbsentRule":
      "The last completed visit was more than 90 days ago.",
    "mobile.customerNewRule": "Zero or one completed visit.",
    "mobile.customerReturningRule":
      "Two or more completed visits; the latest was within the last 90 days.",
    "mobile.customerContact": "Contact",
    "mobile.customerEdit": "Client details",
    "mobile.customerEditAction": "Edit",
    "mobile.customerEditName": "Full name",
    "mobile.customerEditPhone": "Phone",
    "mobile.customerEditEmail": "Email",
    "mobile.customerEditHint":
      "The new name and contacts show up in the calendar and visit history right away.",
    "mobile.customerEditContactRequired": "Enter a phone or an email.",
    "mobile.customerEditEmailInvalid": "Check the email.",
    "mobile.customerEditNameInvalid": "Enter a name.",
    "mobile.customerEditPhoneInvalid": "Check the phone number.",
    "mobile.customerEditSaveFailed": "Could not save. Please try again.",
    "mobile.customerHistory": "Booking history",
    "mobile.customerHistoryEmpty": "There are no bookings yet.",
    "mobile.customerNoteShowMore": "Show full note",
    "mobile.customerNoteShowLess": "Collapse note",
    "mobile.customerNote": "Client note",
    "mobile.customerNoteAdd": "Add",
    "mobile.customerNotePlaceholder":
      "Allergies, preferences, important details",
    "mobile.customerNoteHint":
      "Only you can see this note. The client will not see it.",
    "mobile.customerRegularDiscount": "Regular discount, %",
    "mobile.customerRegularDiscountHint":
      "Pre-filled as the discount when you book this client. You can change it per booking.",
    "mobile.customerRegularDiscountSave": "Save discount",
    "mobile.customerRegularDiscountFailed":
      "Could not save the discount. Try again.",
    "mobile.customerDelete": "Delete customer",
    "mobile.customerDeleteConfirm":
      "The customer's contact details and notes will be removed. Appointment history and financial totals will remain anonymized.",
    "mobile.customerDeleteConfirmAction": "Delete data",
    "mobile.customerDeleteCancel": "Keep customer",
    "mobile.customerDeleteSaving": "Removing data…",
    "mobile.customerDeleteFailed":
      "Could not remove the customer's data. Please try again.",
    "mobile.customerBooking": "Create booking",
    "mobile.customerVisitCount": "Completed visits",
    "mobile.customerNoContact": "No contact",
    "mobile.customerLastVisit": "Last visit: {date}",
    "mobile.customerNoVisitsYet": "No completed visits yet",
    "mobile.calendarClosed": "Closed day",
    "mobile.calendarClosedDescription":
      "Working hours are not configured for this day.",
    "mobile.calendarDaySettings": "Configure day",
    "mobile.calendarLoadFailed": "Could not load the calendar",
    "mobile.calendarLoadFailedDescription":
      "Bookings for this period are not shown. Check your connection and try again.",
    "mobile.calendarDaySettingsDescription":
      "This change applies only to the selected date and does not change the weekly schedule.",
    "mobile.calendarDayOpen": "Working hours",
    "mobile.calendarDayClose": "Day off",
    "mobile.calendarDayStart": "Work starts",
    "mobile.calendarDayEnd": "Work ends",
    "mobile.calendarDayConflictCount": "Conflicting bookings: {count}",
    "mobile.calendarDayConflictDescription":
      "These bookings will stay unchanged. New booking availability will follow the selected schedule.",
    "mobile.calendarDaySaveFailed": "Could not save the day schedule.",
    "mobile.calendarDayInvalidHours":
      "Set the end of the work period after its start.",
    "mobile.calendarDaySave": "Save",
    "mobile.calendarDayReset": "Restore weekly schedule",
    "mobile.calendarDayClosedStatus": "Day off",
    "mobile.calendarDayWorkingHours": "Working hours",
    "mobile.calendarDayResetDone": "Weekly schedule restored",
    "mobile.calendarDayClosedSaved": "Day closed for bookings",
    "mobile.calendarDayHoursSaved": "Working hours updated",
    "mobile.calendarPrevious": "Previous date",
    "mobile.calendarNext": "Next date",
    "mobile.calendarPreviousWeek": "Previous week",
    "mobile.calendarNextWeek": "Next week",
    "mobile.calendarTapToBook": "Tap to create a booking",
    "mobile.calendarChooseTime": "Choose a start time",
    "mobile.calendarBookingTab": "Booking",
    "mobile.calendarBreakTab": "Break",
    "mobile.calendarDayView": "Day",
    "mobile.calendarWeekView": "Week",
    "mobile.calendarMonthView": "Month",
    "mobile.calendarPreviousMonth": "Previous month",
    "mobile.calendarNextMonth": "Next month",
    "mobile.monthBookings": "bookings",
    "mobile.monthBlocks": "blocks",
    "mobile.monthNoBookings": "No bookings",
    "mobile.weekBookings": "bookings",
    "mobile.weekNoBookings": "No bookings",
    "mobile.calendarWorkload": "workload",
    "mobile.calendarLoadLow": "low <30%",
    "mobile.calendarLoadMedium": "medium 30–69%",
    "mobile.calendarLoadHigh": "high ≥70%",
    "mobile.profile": "Profile",
    "mobile.newBooking": "New booking",
    "mobile.newBookingNoticeTitle": "New booking",
    "mobile.newBookingNoticeDescription":
      "The booking creation form will be added in the next MVP step.",
    "mobile.newBookingNoticeClose": "Close",
    "mobile.bookingWithCustomer": "With a customer",
    "mobile.bookingWithoutCustomer": "Without a customer",
    "mobile.customerlessDescription":
      "For things without a customer, such as boxing or a manicure swap with a colleague. The time is taken, but reports do not count it.",
    "mobile.customerlessTitle": "Title *",
    "mobile.customerlessTitlePlaceholder": "For example, boxing",
    "mobile.customerlessTitleRequired": "Enter a title for the booking.",
    "mobile.customerlessDurationInvalid":
      "Enter a duration of at least 5 minutes.",
    "mobile.customerlessEndsNextDay": "The booking must end on the same day.",
    "mobile.customerlessConflict":
      "This time is taken by another booking or a break. Save anyway?",
    "mobile.customerlessConflictYes": "Yes, save",
    "mobile.customerlessEditTitle": "Booking without a customer",
    "mobile.customerlessDeleteConfirm":
      "The booking will be deleted and this time becomes available again.",
    "mobile.customerlessDeleted": "Booking deleted",
    "mobile.manualBookingTitle": "New booking",
    "mobile.manualBookingDescription":
      "Create a confirmed booking for a client from your calendar or messages.",
    "mobile.manualBookingTimeDescription":
      "Start by choosing a service, date, and available time.",
    "mobile.manualBookingCustomerDescription":
      "Choose an existing customer or add a new one.",
    "mobile.manualBookingReviewDescription":
      "Review the booking details before creating it.",
    "mobile.manualBookingStepTime": "Time",
    "mobile.manualBookingStepCustomer": "Customer",
    "mobile.manualBookingStepReview": "Review",
    "mobile.manualBookingExistingCustomer": "Existing customer",
    "mobile.manualBookingNewCustomer": "New customer",
    "mobile.manualBookingSearchCustomer": "Search customers",
    "mobile.manualBookingSearchHint":
      "Enter a customer name, phone, or email to see matching results.",
    "mobile.manualBookingNoCustomers": "No customers have been added yet.",
    "mobile.manualBookingCustomerName": "Customer name *",
    "mobile.manualBookingCustomerEmail": "Customer email",
    "mobile.manualBookingCustomerPhone": "Customer phone",
    "mobile.manualBookingService": "Services",
    "mobile.manualBookingServices": "Services *",
    "mobile.manualBookingAddService": "Add service",
    "mobile.manualBookingSummaryTime": "Time",
    "mobile.manualBookingSummaryPhone": "Phone",
    "mobile.manualBookingSummaryClient": "Client",
    "mobile.manualBookingChooseService": "Choose service",
    "mobile.manualBookingMoveServiceUp": "Move service up",
    "mobile.manualBookingMoveServiceDown": "Move service down",
    "mobile.manualBookingRemoveService": "Remove service",
    "mobile.manualBookingAddOneMore": "Tap again to add the service once more",
    "mobile.manualBookingRemoveOne": "Remove one",
    "mobile.manualBookingNoServicesSelected": "Choose one or more services.",
    "mobile.manualBookingServicesRequired": "Choose at least one service.",
    "mobile.manualBookingServiceLimitReached":
      "You can choose up to 20 services per booking.",
    "mobile.manualBookingCurrencyMismatch":
      "Services in one booking must use the same currency.",
    "mobile.manualBookingTotal": "total",
    "mobile.manualBookingServicePrice": "Price for this booking",
    "mobile.manualBookingEditPriceHint":
      "Change the price or discount for this booking only",
    "mobile.linePrice": "Price",
    "mobile.lineTotal": "Total",
    "mobile.linePriceInvalid":
      "Price and total start at 0, discount is 0–100%. Total cannot exceed the price.",
    "mobile.manualBookingDiscount": "Discount, %",
    "mobile.manualBookingDiscountInvalid":
      "Discount must be a whole number from 0 to 100.",
    "mobile.manualBookingListTotal": "Price before discount",
    "mobile.manualBookingDiscountAmount": "Discount",
    "mobile.manualBookingFinalTotal": "Final price",
    "mobile.manualBookingDate": "Date *",
    "mobile.manualBookingTime": "Available time *",
    "mobile.manualBookingNoSlots": "There are no available times on this date.",
    "mobile.closedDayTitle": "This day is closed",
    "mobile.closedDayDescription":
      "{date} is a day off. Only this date will open, including for online booking.",
    "mobile.closedDayOpen": "Open the day",
    "mobile.slotsShowAllTimes": "Other time · every 15 min",
    "mobile.slotsShowGridTimes": "Online booking times only",
    "mobile.slotsGridHint":
      "Highlighted times match your online booking interval. A booking off this interval can block nearby online times.",
    "mobile.slotsNoGridTimes":
      "No free times on your online booking interval. Showing every 15 minutes.",
    "mobile.manualBookingDuration": "Booking duration",
    "mobile.manualBookingPrice": "Price, Kč *",
    "mobile.manualBookingNote": "Master note",
    "mobile.manualBookingNotePlaceholder": "For example, client from Instagram",
    "mobile.manualBookingCreate": "Create booking",
    "mobile.manualBookingCreated": "Booking created",
    "mobile.manualBookingNameRequired": "Enter the customer name.",
    "mobile.manualBookingPopularCustomers": "Frequent clients",
    "mobile.manualBookingChooseCustomer":
      "Choose a client: find them with search.",
    "mobile.manualBookingEditInCustomers":
      "Edit client contacts in the Clients tab.",
    "mobile.manualBookingEmailInvalid": "Enter a valid email.",
    "mobile.manualBookingDateInvalid": "Choose a valid date.",
    "mobile.manualBookingTimeRequired": "Choose an available time.",
    "mobile.manualBookingDurationInvalid":
      "Duration must be between 1 and 1440 minutes.",
    "mobile.manualBookingPriceInvalid": "Price must be a non-negative number.",
    "mobile.manualBookingConflict":
      "This time is already taken. Refresh availability and choose another.",
    "mobile.manualBookingLoadFailed":
      "Customers or available times could not be loaded.",
    "mobile.bookings": "Bookings",
    "mobile.expectedRevenue": "Expected revenue",
    "mobile.receivedRevenue": "Received",
    "mobile.todayExpectedRevenue": "Expected {amount}",
    "mobile.finances": "Finances",
    "mobile.financeSummaryTitle": "Financial overview",
    "mobile.financeMonthlyRange": "Month",
    "mobile.financeCustomRange": "Date range",
    "mobile.financeFromDate": "From",
    "mobile.financeToDate": "To",
    "mobile.financeIncome": "Booking amounts",
    "mobile.financeActual": "Received",
    "mobile.financeActualDescription":
      "Recorded payments for completed visits by visit date; expenses excluded.",
    "mobile.financeProfitUnavailable":
      "This is not profit: expenses are not included.",
    "mobile.financeShowDetails": "Show details",
    "mobile.financeHideDetails": "Hide details",
    "mobile.financeAppointments": "Bookings",
    "mobile.financePreviousMonth": "Previous month",
    "mobile.financeNextMonth": "Next month",
    "mobile.financeExpected": "Expected",
    "mobile.financeExpectedDescription":
      "Upcoming bookings at service price; payment is not confirmed.",
    "mobile.financeCompletedAppointments": "Completed bookings",
    "mobile.financeUpcomingAppointments": "Upcoming bookings",
    "mobile.financeCanceledAppointments": "Canceled bookings",
    "mobile.financeNoShowAppointments": "No-shows",
    "mobile.financeEmpty": "There are no bookings for this period.",
    "mobile.financeLoadFailed": "Could not load the financial overview.",
    "mobile.financeRetry": "Retry",
    "mobile.financeNewCustomers": "New customers",
    "mobile.financeReturningCustomers": "Returning customers",
    "mobile.financeBookedHours": "Booked hours",
    "mobile.financeWeeklyIncome": "Income by week",
    "mobile.financeNoReceivedIncome": "No payments have been received yet.",
    "mobile.profileWorkingDays": "Working days per week: {count}",
    "mobile.profileShareBooking": "Share link",
    "mobile.profileShareFailed": "Couldn't open sharing. Copy the link above.",
    "mobile.profileWorkingHours": "Working hours: {hours}",
    "mobile.profileGroupBusiness": "My business",
    "workspace.publicPageGroup": "Public page",
    "workspace.publicPageHint":
      "Shown on your booking page. All fields are optional.",
    "workspace.publicAddress": "Address",
    "workspace.publicAbout": "About",
    "workspace.publicInstagram": "Instagram",
    "workspace.publicInstagramHint": "Your handle, for example anna.nails",
    "workspace.publicCancellationPolicy": "Cancellation policy",
    "workspace.publicNotSet": "Not set",
    "workspace.publicInstagramInvalid":
      "Enter a valid Instagram handle: letters, numbers, dots and underscores.",
    "workspace.publicPageTooLong":
      "Address: up to 200 characters on one line. About and cancellation policy: up to 300.",
    "mobile.profileGroupApp": "App",
    "mobile.profileBookingIntervalRow": "Online booking interval",
    "booking.chooseServiceFirst":
      "Choose a service first, then we'll show free times.",
    "booking.otherDate": "Another date",
    "mobile.profileBookingInterval": "Online booking interval: {duration}",
    "mobile.profileOpenBooking": "Open booking page",
    "mobile.notificationsTitle": "Notifications",
    "mobile.notificationsDescription":
      "Get a push when a customer sends a new booking request.",
    "mobile.notificationsOn": "On",
    "mobile.notificationsOff": "Off",
    "mobile.notificationsEnable": "Turn on",
    "mobile.notificationsOpenSettings": "Open Settings",
    "mobile.notificationsDeniedHint":
      "Notifications are off. Turn them on in iOS Settings to hear about new requests.",
    "mobile.notificationsMorningSummary": "Morning summary",
    "mobile.notificationsMorningSummaryHint":
      "Today's appointment count and the first start, at 7:30",
    "mobile.notificationsCloseDay": "Close the day",
    "mobile.notificationsCloseDayHint":
      "Evening reminder about visits still without a status",
    "mobile.paymentReceived": "Received for appointment",
    "mobile.visitDiscount": "Discount",
    "mobile.tip": "Tip",
    "mobile.tipInvalid": "Tip: an amount of 0 or more",
    "mobile.checkoutToPay": "To pay",
    "mobile.checkoutWithoutDiscount": "Without discount",
    "mobile.checkoutPaidEarlier": "Received earlier",
    "mobile.checkoutAutomaticTip":
      "{amount} above the total: the difference becomes a tip.",
    "mobile.paymentAmountHint": "Service price",
    "mobile.paymentAmountInvalid":
      "Enter an amount from 0 to 99,999,999.99 (2 decimal places max).",
    "mobile.paymentSave": "Save payment",
    "mobile.paymentSaved": "Payment saved",
    "mobile.paymentSaveFailed": "Could not save payment.",
    "mobile.paymentAmountLabel": "Amount",
    "mobile.paymentMethodCash": "Cash",
    "mobile.paymentMethodCard": "Card",
    "mobile.paymentMethodQr": "QR on the spot",
    "mobile.paymentMethodTransfer": "Later transfer",
    "mobile.paymentMethodUnspecified": "No method",
    "mobile.paymentMethodRequired": "Choose a payment method.",
    "mobile.paymentAccept": "Accept payment",
    "mobile.paymentPaidOf": "Received {paid} of {price}",
    "mobile.paymentAddMore": "Add a payment",
    "mobile.paymentAutomaticDiscount":
      "Below the price: {amount} becomes a discount, no debt is left.",
    "mobile.paymentFinishFree": "Finish without payment",
    "mobile.visitCompletedTitle": "Visit completed",
    "mobile.visitCompletedReceived": "Received",
    "mobile.visitCompletedBack": "Back to the booking",
    "mobile.paymentVoid": "Undo",
    "mobile.paymentVoided": "Cancelled",
    "mobile.paymentVoidFailed": "Could not cancel the payment.",
    "mobile.paymentsLoadFailed": "Could not load payments.",
    "mobile.eetRow": "EET",
    "mobile.placesRow": "Workplaces",
    "mobile.placesNone": "Not set",
    "mobile.placesHint":
      "Work in more than one salon? Add them here. When booking you can pick the salon, and the bar on top of the calendar card takes its colour. This is optional.",
    "mobile.placesAdd": "Add a place",
    "mobile.placesEmpty": "No places yet.",
    "mobile.placeEdit": "Edit place",
    "mobile.placeNew": "New place",
    "mobile.placeName": "Name",
    "mobile.placeNamePlaceholder": "For example, Lotus Salon",
    "mobile.placeColor": "Colour",
    "mobile.placeDelete": "Delete place",
    "mobile.placeDeleteConfirm":
      "Delete this place? Bookings stay; they only lose the place label.",
    "mobile.placeSaveFailed": "Could not save the place. Try again.",
    "mobile.placeNameInvalid": "Enter a name of up to 60 characters.",
    "mobile.placeLimit": "You can add up to 10 places.",
    "mobile.placeField": "Place",
    "mobile.placeFieldHint": "Optional. The booking shows in the place colour.",
    "mobile.placeNoneOption": "Not set",
    "mobile.placeChangeFailed": "Could not change the booking's place.",
    "mobile.placeColorGreen": "Green",
    "mobile.placeColorBlue": "Blue",
    "mobile.placeColorRaspberry": "Raspberry",
    "mobile.placeColorOrange": "Orange",
    "mobile.placeColorTeal": "Teal",
    "mobile.eetOn": "On",
    "mobile.eetOff": "Off",
    "mobile.eetTitle": "Electronic sales registration",
    "mobile.eetDescription":
      "From 1 January 2027, cash, card and on-the-spot QR payments must be registered with EET. Chvilio sends each accepted payment for you. Later transfers are not sent.",
    "mobile.eetEicLabel": "Tax ID (DIČ)",
    "mobile.eetEicInvalid": "Enter the tax ID as CZ12345678.",
    "mobile.eetUnitLabel": "Business premises number (from DIS+)",
    "mobile.eetUnitInvalid": "Enter the premises number in digits.",
    "mobile.eetEnvironmentLabel": "Send to",
    "mobile.eetEnvironmentProduction": "Live EET",
    "mobile.eetEnvironmentPlayground": "Test (Playground)",
    "mobile.eetCertificateTitle": "Cash register certificate",
    "mobile.eetCertificateHint":
      "The .p12 file from the Správa pokladních certifikátů app on daneelektronicky.cz and its password. We store it encrypted.",
    "mobile.eetCertificateNone": "No certificate uploaded",
    "mobile.eetCertificateValid": "{eic}, valid until {date}",
    "mobile.eetCertificatePassword": "Certificate password",
    "mobile.eetCertificatePick": "Choose .p12 file",
    "mobile.eetCertificateUploaded": "Certificate saved",
    "mobile.eetCertificateWrong": "Wrong file or password.",
    "mobile.eetCertificateExpired": "The certificate has expired.",
    "mobile.eetCertificateFailed": "Could not save the certificate.",
    "mobile.eetEnabledLabel": "Send payments to EET",
    "mobile.eetEnabledHint": "Needs a certificate with the same tax ID.",
    "mobile.eetErrorCertificateMismatch":
      "The certificate belongs to another tax ID.",
    "mobile.eetPaymentPending": "EET: sending",
    "mobile.eetPaymentConfirmed": "EET: registered",
    "mobile.eetPaymentRejected": "EET: error {code}",
    "mobile.nextBooking": "Next booking",
    "mobile.calendarManualBooking": "Created by you",
    "mobile.calendarOnlineBooking": "Online booking",
    "mobile.calendarStateNow": "In progress",
    "mobile.calendarStateUnclosed": "Not closed",
    "mobile.todayNowUntil": "In progress · until {time}",
    "mobile.todayNextIn": "Next · in {duration}",
    "mobile.todayUnclosed": "Ended · not closed",
    "mobile.todayCloseVisit": "Close visit",
    "mobile.todayVisitDone": "Done",
    "mobile.todayProgress": "{done} of {total} done · {left} ahead",
    "mobile.calendarBreak": "Break",
    "mobile.noBookingsToday": "There are no bookings today.",
    "mobile.noBookingsOnDay": "There are no bookings for this date.",
    "mobile.daySchedule": "Day schedule",
    "mobile.firstService": "Your first service",
    "mobile.manualBookingChooseServiceFirst":
      "Choose a service first to see free times.",
    "mobile.manualBookingLastServiceHint":
      "We picked the service from this client's last visit.",
    "mobile.noServices": "No active services yet.",
    "mobile.workingHours": "Working hours",
    "mobile.publicBookingLink": "Public booking link",
    "mobile.publicBookingDescription":
      "Clients can choose a service and available time.",
    "mobile.settings": "Settings",
    "mobile.personalBlocks": "Personal blocks",
    "mobile.personalBlockEmpty":
      "There are no personal blocks in the next few days.",
    "mobile.personalBlockTitle": "Block time",
    "mobile.personalBlockEditTitle": "Edit break",
    "mobile.personalBlockDescription":
      "Add a break or personal task. This time will disappear from available slots.",
    "mobile.personalBlockDate": "Date",
    "mobile.personalBlockDatePlaceholder": "YYYY-MM-DD",
    "mobile.personalBlockDateInvalid": "Enter a date in YYYY-MM-DD format.",
    "mobile.personalBlockStart": "Start",
    "mobile.personalBlockEnd": "End",
    "mobile.personalBlockTimePlaceholder": "HH:MM",
    "mobile.personalBlockTimeInvalid": "Enter time in HH:MM format.",
    "mobile.personalBlockEndBeforeStart":
      "End time must be later than start time.",
    "mobile.personalBlockReason": "Name or reason",
    "mobile.personalBlockReasonPlaceholder": "For example, lunch",
    "mobile.personalBlockCreate": "Block time",
    "mobile.personalBlockSaveChanges": "Save changes",
    "mobile.personalBlockAdd": "Add break",
    "mobile.personalBlockDelete": "Delete",
    "mobile.personalBlockDeleteConfirm":
      "This break will be removed and the time will become available for bookings again.",
    "mobile.personalBlockOverlap":
      "This time overlaps an existing booking or block.",
    "mobile.personalBlockCreated": "Personal block added",
    "mobile.personalBlockUpdated": "Break updated",
    "mobile.personalBlockDeleted": "Personal block deleted",
    "mobile.datePickerChoose": "Choose a date",
    "mobile.datePickerToday": "Today",
    "mobile.datePickerPreviousMonth": "Previous month",
    "mobile.datePickerNextMonth": "Next month",
    "mobile.services": "Services",
    "mobile.servicesDescription":
      "Manage the services, prices, and booking durations you offer.",
    "mobile.serviceAdd": "Add service",
    "mobile.serviceEdit": "Edit",
    "mobile.serviceArchive": "Archive",
    "mobile.serviceRestore": "Restore",
    "mobile.serviceEmpty": "No services have been added yet.",
    "mobile.serviceArchiveEmpty": "The service archive is empty.",
    "mobile.serviceActive": "Active",
    "mobile.serviceArchived": "Archived",
    "mobile.serviceName": "Service name *",
    "mobile.serviceChoose": "Choose a service",
    "mobile.serviceSearch": "Search by name, description, or category",
    "mobile.serviceSearchClear": "Clear search",
    "mobile.serviceSearchEmpty": "No services found.",
    "mobile.serviceFiltersClear": "Clear filters",
    "mobile.serviceCategory": "Category",
    "mobile.serviceCategoryHint":
      "Choose an existing category or enter a new one.",
    "mobile.serviceCategoryPlaceholder": "For example, Manicure",
    "mobile.serviceAllCategories": "All",
    "mobile.serviceActions": "Service actions",
    "mobile.serviceCategoryOrder": "Category order",
    "mobile.serviceCategoryOrderHint":
      "Categories appear in this order in the app and on your booking page.",
    "mobile.serviceCategoryMoveUp": "Move up",
    "mobile.serviceCategoryMoveDown": "Move down",
    "mobile.serviceCategoryOrderSave": "Save order",
    "mobile.serviceUncategorized": "Uncategorized",
    "mobile.serviceDescription": "Description",
    "mobile.serviceDuration": "Duration *",
    "mobile.servicePrice": "Price *",
    "mobile.serviceCurrency": "Currency *",
    "mobile.serviceBufferBefore": "Buffer before, minutes",
    "mobile.serviceBufferAfter": "Buffer after, minutes",
    "mobile.serviceSortOrder": "Position in list",
    "mobile.serviceSectionMain": "Basics",
    "mobile.serviceSectionTimePrice": "Time and price",
    "mobile.serviceSectionMore": "More",
    "mobile.serviceSortOrderHint":
      "A smaller number puts the service higher in the client list.",
    "mobile.serviceBufferHint":
      "Buffers block time in your calendar; clients do not see them or pay for them.",
    "mobile.serviceBookingStep": "Online booking step",
    "mobile.serviceBookingStepDefault": "Default · {duration}",
    "mobile.serviceBookingStepHint":
      'How often clients see free times for this service. For example, a 1-hour service fits a 1-hour step. "Default" uses the step from your booking settings.',
    "mobile.serviceBookingStepInvalid":
      "The booking step must be 5 minutes to 7 hours, in 5-minute steps.",
    "mobile.serviceCategoryNewPlaceholder": "Or type a new category",
    "mobile.serviceSourceLanguage": "Source name language",
    "mobile.serviceTranslationReviewHint":
      "AI can make mistakes or change the meaning. Review each translation and edit it before saving if needed. The name, description, and category are sent to OpenAI; API usage may be billed separately.",
    "mobile.serviceTranslationQuotaWarning":
      "{remaining} of {limit} free AI translation generations remain for this workspace this month.",
    "mobile.serviceTranslationQuotaExceeded":
      "The free monthly AI translation generation limit has been reached. It resets at the start of next month.",
    "mobile.serviceTranslateWithAi": "Suggest translations with AI",
    "mobile.serviceTranslationLoading": "Preparing translations…",
    "mobile.serviceTranslationFailed":
      "Could not prepare translations. Try again.",
    "mobile.serviceTranslationNameRequired": "Enter the service name first.",
    "mobile.serviceTranslationsShow": "Enter translations manually",
    "mobile.serviceTranslationsHide": "Hide translations",
    "mobile.serviceTranslationsTitle": "Translations",
    "mobile.serviceSave": "Save service",
    "mobile.serviceCreate": "Create service",
    "mobile.serviceArchiveConfirm":
      "The service will disappear from new bookings, but existing bookings will remain.",
    "mobile.serviceLoadFailed": "Services could not be loaded.",
    "mobile.serviceNameInvalid": "Enter a name up to 120 characters.",
    "mobile.durationNoTime": "Takes no time · 0 min",
    "mobile.visitDuration": "Duration",
    "mobile.visitDurationHint": "Change the duration for this booking only",
    "mobile.visitDurationRequired":
      "The chosen services take no time. Set a duration for at least one of them.",
    "mobile.visitDurationConflictConfirm":
      "With the new duration the booking overlaps another one or runs past working hours. Save anyway?",
    "booking.addTimedService": "Add a main service to choose a time",
    "mobile.serviceDurationInvalid":
      "Duration must be between 0 and 1440 minutes.",
    "mobile.servicePriceInvalid":
      "Price must be a number between 0 and 1,000,000.",
    "mobile.serviceCurrencyInvalid": "Use a three-letter currency code.",
    "mobile.serviceBufferInvalid":
      "Buffer must be a whole number between 0 and 240 minutes.",
    "mobile.serviceDescriptionInvalid":
      "Description must be 1,000 characters or fewer.",
    "mobile.serviceSortOrderInvalid":
      "Sort order must be a whole number between 0 and 100,000.",
    "mobile.signOut": "Sign out",
    "mobile.deleteAccount": "Delete account",
    "mobile.deleteAccountDescription":
      "Permanently deletes your account, studio, services, clients and all bookings. Clients are not notified.",
    "mobile.deleteAccountConfirm": "Delete permanently",
    "mobile.deleteAccountConfirmDescription":
      "This cannot be undone. Save anything you need first and let clients with upcoming bookings know.",
    "mobile.deleteAccountFailed":
      "Could not delete the account. Check your connection and try again.",
    "booking.description":
      "Pick a service and a free time, then leave your contact — the confirmation comes by email.",
    "booking.loadingContext": "Loading booking page…",
    "booking.unavailableTitle": "This booking page is unavailable",
    "booking.unavailableDescription":
      "The link may be incomplete or the page may be temporarily unavailable. Please ask the professional to share the current link.",
    "booking.unavailable": "We couldn't load this booking page.",
    "booking.availabilityFailed": "We couldn't check available times.",
    "booking.submitFailed":
      "We couldn't send your request. Check your connection and try again.",
    "booking.bookingWith": "Booking with",
    "booking.chooseService": "Choose a service",
    "booking.searchServices": "Search by service or category",
    "booking.selectedServices": "Selected services",
    "booking.removeService": "Remove {name}",
    "booking.remove": "Remove",
    "booking.totalDuration": "Total duration",
    "booking.totalPrice": "Total",
    "booking.categoryOther": "Uncategorized",
    "booking.noMatchingServices": "No services found. Try another search.",
    "booking.noServices": "There are no services available for booking yet.",
    "booking.slotNoLongerAvailable":
      "This time was just taken. Choose another available time.",
    "booking.tooManyPendingRequests":
      "You already have several unconfirmed requests with this professional. Wait for a reply or contact them directly.",
    "booking.chooseDate": "Choose a date",
    "booking.chooseTime": "Choose a time",
    "booking.yourDetails": "Your details",
    "booking.name": "Name",
    "booking.email": "Email",
    "booking.emailRequired": "Enter your email to send the request.",
    "booking.emailInvalid": "Enter a valid email address.",
    "booking.emailNotificationNotice":
      "We will email you when the master decides about your request. We will not send marketing emails.",
    "booking.phone": "Phone",
    "booking.note": "Note",
    "booking.confirm": "Confirm booking",
    "booking.confirmed": "Booking confirmed",
    "booking.requestReceived": "Booking request sent",
    "booking.autoConfirmedNotice":
      "Your booking is confirmed. We have emailed you the details.",
    "booking.pendingConfirmation":
      "The professional will confirm this time and contact you. For questions, reach out to them directly.",
    "booking.close": "Close",
    "booking.autoConfirmedNoticeNoEmail":
      "Your booking is confirmed. See you soon!",
    "booking.whatNext": "What happens next",
    "booking.nextPending":
      "The master will review the request and confirm the time, and will call you if needed.",
    "booking.nextConfirmed":
      "The time is reserved for you. Add the visit to your calendar so you don't forget.",
    "booking.nextChange": "To reschedule or cancel, contact the master.",
    "booking.addToCalendar": "Add to calendar",
    "booking.openMap": "Open in maps",
    "booking.bookAnother": "Book another visit",
    "booking.timeZoneNotice":
      "Times are shown in the master's time zone: {zone}.",
    "booking.privacyPolicy": "Privacy policy",
    "booking.metaTitle": "{name} — online booking",
    "booking.metaDescription": "Book online: {services}.",
    "booking.metaDescriptionGeneric": "Book an appointment online with {name}.",
    "booking.ogBookOnline": "Book online",
    "booking.openInMaps": "Open in maps",
    "booking.openInstagram": "Open Instagram profile",
    "booking.cancellationPolicy": "Cancellation policy",
    "booking.noSlots": "There are no available times on this date.",
    "booking.selectService": "Choose a service to see available times.",
    "booking.selectTime": "Choose an available time.",
    "booking.required": "Please complete the required fields.",
    "booking.loadingSlots": "Checking availability…",
    "booking.nameRequired": "Enter your name.",
    "booking.chooseAnotherDate": "Check the next working day",
    "booking.availableTimesForDate": "Available times for {date}",
    "booking.noSlotsForDate": "There are no available times on {date}.",
    "booking.requiredHint": "Fields marked with * are required.",
    "booking.optional": "optional",
    "booking.nearestFree": "Nearest free time",
    "booking.pick": "Choose",
    "booking.dayFull": "no free time",
    "booking.nextFreeDay": "Next day with free time",
    "booking.noFreeTimeSoon":
      "There is no free time in the next three weeks. Try another date.",
    "booking.chooseSlot": "Choose a date and time",
    "booking.stepOf": "Step {current} of {total}",
    "booking.back": "Back",
    "booking.change": "Change",
    "booking.continue": "Continue",
    "booking.toTime": "Choose a time",
    "booking.recommended": "Recommended",
    "booking.allCategories": "All categories",
    "booking.priceFrom": "from {price}",
    "booking.selectedCount": "Selected: {count}",
    "booking.showSelected": "Show selected services",
    "booking.morning": "Morning",
    "booking.afternoon": "Afternoon",
    "booking.evening": "Evening",
    "booking.addNote": "Add a note",
    "booking.where": "Where",
    "booking.searchResults": "Found: {count}",
    "booking.descriptionNoEmail":
      "The master will confirm the booking and call you if needed.",
    "booking.emailNoticeNoEmail":
      "We use it only for this booking. No marketing emails.",
    "booking.phoneRequired": "Enter your phone so the master can reach you.",
    "booking.phoneInvalid": "Enter a valid phone number.",
    "booking.manageUnavailableTitle": "This link is unavailable",
    "booking.manageUnavailable":
      "The link has expired or the appointment is no longer available. Ask the professional for a new link.",
    "booking.manageDescription": "Your appointment details",
    "booking.manageConfirm": "Confirm booking",
    "booking.manageCancel": "Cancel booking",
    "booking.manageCancelPrompt":
      "Are you sure you want to cancel this booking? This cannot be undone.",
    "booking.manageCancelConfirm": "Confirm cancellation",
    "booking.manageKeepBooking": "Keep booking",
    "booking.managePending": "Awaiting confirmation",
    "booking.manageConfirmed": "Confirmed",
    "booking.manageCancelled": "Cancelled",
    "booking.manageCompleted": "Completed",
    "booking.manageActionFailed": "We couldn't update the booking. Try again.",
    "booking.manageStarted":
      "This appointment has already started, so it can't be changed online. Contact the professional directly.",
  },
  sk: slovakMessages,
  uk: ukrainianMessages,
};

export const translationKeys = Object.keys(messages.en) as MessageKey[];

export function resolveLocale(
  value: string | null | undefined,
): SupportedLocale {
  const normalized = value?.trim().toLowerCase().replace("_", "-");

  if (!normalized) {
    return fallbackLocale;
  }

  if (normalized === "cz" || normalized.startsWith("cs-")) {
    return "cz";
  }

  if (normalized === "ru" || normalized.startsWith("ru-")) {
    return "ru";
  }

  if (normalized === "en" || normalized.startsWith("en-")) {
    return "en";
  }

  if (normalized === "sk" || normalized.startsWith("sk-")) {
    return "sk";
  }

  if (normalized === "uk" || normalized.startsWith("uk-")) {
    return "uk";
  }

  return fallbackLocale;
}

export function detectLocale(value?: string | null): SupportedLocale {
  if (value) {
    return resolveLocale(value);
  }

  if (typeof Intl !== "undefined") {
    return resolveLocale(Intl.DateTimeFormat().resolvedOptions().locale);
  }

  return fallbackLocale;
}

export function getIntlLocale(locale: SupportedLocale): string {
  return intlLocales[locale];
}

export function translate(locale: SupportedLocale, key: MessageKey): string {
  return messages[locale][key] ?? messages[fallbackLocale][key];
}

export function createTranslator(locale: SupportedLocale) {
  return (key: MessageKey) => translate(locale, key);
}

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * Returns a shared `Intl.DateTimeFormat`. Creating one is expensive on
 * Hermes (iOS), and calendar screens format hundreds of dates per render.
 */
export function getDateTimeFormat(
  intlLocale: string,
  options?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${intlLocale}|${options ? JSON.stringify(options) : ""}`;
  let format = dateTimeFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(intlLocale, options);
    dateTimeFormats.set(key, format);
  }
  return format;
}

export function formatDate(
  value: Date | number,
  locale: SupportedLocale,
  options?: Intl.DateTimeFormatOptions,
): string {
  return getDateTimeFormat(getIntlLocale(locale), options).format(value);
}

export type CompactDateOptions = {
  readonly timeZone?: string;
};

const defaultDateTimeZone = "Europe/Prague";

export function formatCompactDate(
  value: Date | number,
  locale: SupportedLocale,
  options: CompactDateOptions = {},
): string {
  const timeZone = options.timeZone ?? defaultDateTimeZone;
  const date = value instanceof Date ? value : new Date(value);

  return formatDate(date, locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  });
}

/**
 * En spaces (U+2002) around the dash: a plain space next to "–" looked
 * cramped in the week header, so the two dates now read as separate
 * (pilot feedback 16.12).
 */
const compactRangeSeparator = "\u2002–\u2002";

export function formatCompactDateRange(
  from: Date | number,
  to: Date | number,
  locale: SupportedLocale,
  options: CompactDateOptions = {},
): string {
  const timeZone = options.timeZone ?? defaultDateTimeZone;
  const fromDate = from instanceof Date ? from : new Date(from);
  const toDate = to instanceof Date ? to : new Date(to);
  const format = (date: Date) => {
    if (locale === "cz") {
      const day = formatDate(date, locale, { day: "numeric", timeZone });
      const month = formatDate(date, locale, { month: "short", timeZone });
      const year = formatDate(date, locale, { year: "numeric", timeZone });

      return `${day} ${month} ${year}`;
    }

    return formatDate(date, locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone,
    });
  };

  return `${format(fromDate)}${compactRangeSeparator}${format(toDate)}`;
}

export function formatAccessibleDate(
  value: Date | number,
  locale: SupportedLocale,
  timeZone = defaultDateTimeZone,
): string {
  return formatDate(value, locale, {
    dateStyle: "full",
    timeZone,
  });
}

export function formatTime(
  value: Date | number,
  locale: SupportedLocale,
  options: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" },
): string {
  return getDateTimeFormat(getIntlLocale(locale), options).format(value);
}

const durationUnits: Record<
  SupportedLocale,
  { readonly hour: string; readonly minute: string }
> = {
  en: { hour: "h", minute: "min" },
  cz: { hour: "h", minute: "min" },
  sk: { hour: "h", minute: "min" },
  ru: { hour: "ч", minute: "мин" },
  uk: { hour: "год", minute: "хв" },
};

/**
 * Formats a duration in minutes as compact hours and minutes, for example
 * "1 h 30 min" or "1 ч 30 мин". Every screen uses this one format.
 *
 * It deliberately avoids Intl unit formatting: Hermes on iOS formats
 * `style: "unit"` through NSMeasurementFormatter, which converts minutes to
 * the locale's preferred duration unit, so pilot users saw seconds.
 */
export function formatDuration(
  minutes: number,
  locale: SupportedLocale,
): string {
  const safeMinutes = Number.isFinite(minutes)
    ? Math.max(0, Math.floor(minutes))
    : 0;
  const hours = Math.floor(safeMinutes / 60);
  const remainder = safeMinutes % 60;
  const units = durationUnits[locale] ?? durationUnits[fallbackLocale];
  const parts = [
    ...(hours ? [`${hours} ${units.hour}`] : []),
    ...(remainder || !hours ? [`${remainder} ${units.minute}`] : []),
  ];
  return parts.join(" ");
}

export function formatDateTime(
  value: Date | number,
  locale: SupportedLocale,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  },
): string {
  return formatDate(value, locale, options);
}

export function formatCurrency(
  value: number,
  locale: SupportedLocale,
  currency = "CZK",
): string {
  // Whole amounts read as "700 Kč", not "700,00 Kč"; cents stay visible.
  return new Intl.NumberFormat(getIntlLocale(locale), {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

export const localeLabels: Record<SupportedLocale, string> = {
  en: "EN",
  cz: "CZ",
  sk: "SK",
  ru: "RU",
  uk: "UA",
};
