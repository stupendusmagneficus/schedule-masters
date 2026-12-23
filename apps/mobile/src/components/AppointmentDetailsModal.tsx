import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import {
  formatCurrency,
  formatDate,
  formatDuration,
  formatTime,
} from "@schedule-app/i18n";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  getAppointmentStatusActions,
  hasAppointmentStarted,
} from "../features/appointments/appointmentActions";
import { shouldShowAppointmentStatus } from "../features/appointments/appointmentStatusVisibility";
import {
  formatDiscountPercent,
  getAppointmentDiscount,
} from "../features/appointments/bookingPrice";
import { canDeleteAppointment } from "../features/appointments/deleteAppointment";
import type { AppointmentServiceLine } from "../features/appointments/editAppointmentServices";
import type {
  AppointmentStatus,
  FutureSeriesAppointment,
  MasterAppointment,
} from "../features/appointments/manualBooking";
import {
  canRescheduleAppointment,
  hasReceivedPayment,
} from "../features/appointments/rescheduleAppointment";
import type {
  AppointmentPayment,
  PaymentChange,
  SelectablePaymentMethod,
} from "../features/finance/appointmentPayments";
import type { VisitCheckout } from "../features/finance/checkout";
import { useWorkspaceLocations } from "../features/locations/WorkspaceLocationsContext";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service } from "../types";
import { ActionButton } from "./ActionButton";
import { AppointmentPaymentSection } from "./AppointmentPaymentSection";
import { AppointmentServiceLines } from "./AppointmentServiceLines";
import {
  AppointmentStatusBadge,
  getAppointmentStatusLabel,
} from "./AppointmentStatusBadge";
import { DurationValueButton } from "./DurationValueButton";
import { FullscreenModal } from "./FullscreenModal";
import { InfoCard } from "./InfoCard";
import { LocationPickerField } from "./LocationPickerField";
import { methodLabelKeys } from "./paymentMethodLabels";
import { VisitCompletedView } from "./VisitCompletedView";

type AppointmentDetailsModalProps = {
  readonly emailStatus?: ReactNode;
  readonly appointment: MasterAppointment | null;
  readonly error: string | null;
  readonly isSaving: boolean;
  readonly locale: SupportedLocale;
  readonly onClose: () => void;
  /** Runs once the modal is fully gone; open the next modal here. */
  readonly onDismissed?: () => void;
  readonly onStatusChange: (status: AppointmentStatus) => Promise<void>;
  readonly onLoadPayments?: () => Promise<AppointmentPayment[]>;
  readonly onSettle?: (
    checkout: VisitCheckout,
    method: SelectablePaymentMethod | null,
  ) => Promise<PaymentChange | null>;
  readonly onPaymentVoid?: (paymentId: string) => Promise<PaymentChange | null>;
  /** Services of the visit with their prices and discounts. */
  readonly onLoadServiceLines?: () => Promise<AppointmentServiceLine[]>;
  /** Catalog, to add a service while taking payment. */
  readonly services: readonly Service[];
  /**
   * Saves how long each service of this visit takes. "conflict" asks the
   * master to confirm an overlap.
   */
  readonly onDurationsChange?: (
    durations: readonly number[],
    allowOverlap: boolean,
  ) => Promise<DurationsChangeResult>;
  readonly onNoteSave?: (note: string) => Promise<boolean>;
  /** Sets or clears the booking's place; shown only when places exist. */
  readonly onLocationChange?: (locationId: string | null) => Promise<boolean>;
  readonly onCancelFutureSeries?: () => Promise<boolean>;
  readonly onReschedule?: () => void;
  /** Removes the visit for good, also from the client's history. */
  readonly onDelete?: () => Promise<void>;
  /** Opens the service editor; hidden for cancelled visits. */
  readonly onEdit?: () => void;
  readonly onLoadFutureSeriesAppointments?: () => Promise<
    FutureSeriesAppointment[]
  >;
  readonly customerPhone: string | null;
  readonly customerContactLoading: boolean;
  readonly customerContactError: boolean;
  readonly onRetryCustomerContact: () => void;
  readonly onCallCustomer: () => void;
  readonly onTextCustomer: () => void;
  readonly t: (key: MessageKey) => string;
  readonly timezone: string;
  readonly visible: boolean;
};

export type DurationsChangeResult = "conflict" | "failed" | "saved";

type StatusConfirmation = {
  readonly appointmentId: string;
  readonly appointmentStatus: AppointmentStatus;
  /** The status to set, or the visit is deleted. */
  readonly status: AppointmentStatus | "deleted";
};

export function AppointmentDetailsModal({
  emailStatus,
  appointment,
  error,
  isSaving,
  locale,
  onClose,
  onDismissed,
  onStatusChange,
  onLoadPayments,
  onSettle,
  onPaymentVoid,
  onLoadServiceLines,
  services,
  onDurationsChange,
  onNoteSave,
  onLocationChange,
  onCancelFutureSeries,
  onLoadFutureSeriesAppointments,
  onDelete,
  onReschedule,
  onEdit,
  customerPhone,
  customerContactLoading,
  customerContactError,
  onRetryCustomerContact,
  onCallCustomer,
  onTextCustomer,
  t,
  timezone,
  visible,
}: AppointmentDetailsModalProps) {
  const discount = appointment ? getAppointmentDiscount(appointment) : null;
  const discountLabel =
    appointment && discount
      ? discount.percent
        ? formatDiscountPercent(discount.percent, locale)
        : `−${formatCurrency(
            discount.amount,
            locale,
            appointment.currency.trim(),
          )}`
      : null;
  const { locations } = useWorkspaceLocations();
  const [serviceLines, setServiceLines] = useState<
    AppointmentServiceLine[] | null
  >(null);
  const [serviceLinesFailed, setServiceLinesFailed] = useState(false);
  // Raised to read the services again: after a retry or a saved payment.
  const [serviceLinesVersion, setServiceLinesVersion] = useState(0);
  const appointmentId = appointment?.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload only for another appointment or on request, not on every parent render.
  useEffect(() => {
    setServiceLines(null);
    setServiceLinesFailed(false);
    if (!appointmentId || !onLoadServiceLines) return;
    let active = true;
    onLoadServiceLines()
      .then((lines) => {
        if (active) setServiceLines(lines);
      })
      .catch(() => {
        // The details still name the services; the payment form offers a retry.
        if (active) setServiceLinesFailed(true);
      });
    return () => {
      active = false;
    };
  }, [appointmentId, serviceLinesVersion]);
  const reloadServiceLines = () =>
    setServiceLinesVersion((version) => version + 1);
  const showServiceLines =
    serviceLines !== null &&
    (serviceLines.length > 1 ||
      serviceLines.some((line) => line.listPriceAmount !== null));
  const canChangeDurations =
    Boolean(onDurationsChange) &&
    serviceLines !== null &&
    serviceLines.length > 0 &&
    appointment?.status !== "cancelled_by_master" &&
    appointment?.status !== "cancelled_by_customer";
  const [isSavingDurations, setSavingDurations] = useState(false);
  const [durationsFailed, setDurationsFailed] = useState(false);
  // Longer durations that need the master's "save anyway".
  const [conflictDurations, setConflictDurations] = useState<number[] | null>(
    null,
  );

  async function changeDurations(durations: number[], allowOverlap = false) {
    if (!onDurationsChange) return;
    setSavingDurations(true);
    setDurationsFailed(false);
    const result = await onDurationsChange(durations, allowOverlap);
    setSavingDurations(false);
    setConflictDurations(result === "conflict" ? durations : null);
    setDurationsFailed(result === "failed");
    if (result === "saved") {
      setServiceLines((lines) =>
        (lines ?? []).map((line, index) => ({
          ...line,
          durationMinutes: durations[index] ?? line.durationMinutes,
        })),
      );
    }
  }

  const [isSavingLocation, setSavingLocation] = useState(false);
  const [locationFailed, setLocationFailed] = useState(false);
  const [noteDraft, setNoteDraft] = useState(appointment?.master_note ?? "");
  const [noteMessage, setNoteMessage] = useState<string | null>(null);
  const [isSavingNote, setSavingNote] = useState(false);
  const [confirmSeriesCancellation, setConfirmSeriesCancellation] =
    useState(false);
  const [seriesCancellationError, setSeriesCancellationError] = useState(false);
  const [futureSeriesAppointments, setFutureSeriesAppointments] = useState<
    FutureSeriesAppointment[]
  >([]);
  const [isLoadingFutureSeries, setLoadingFutureSeries] = useState(false);
  const [futureSeriesLoadError, setFutureSeriesLoadError] = useState(false);
  // The note this modal just saved: its echo from the parent must not wipe
  // the "Note saved" confirmation, whichever of the two lands first.
  const savingNote = useRef<string | null>(null);
  useEffect(() => {
    const note = appointment?.master_note ?? "";
    setNoteDraft(note);
    if (note !== savingNote.current) setNoteMessage(null);
  }, [appointment?.master_note]);
  const detailsScroll = useRef<ScrollView>(null);
  const [pendingStatus, setPendingStatus] = useState<
    StatusConfirmation["status"] | null
  >(null);
  const [statusConfirmation, setStatusConfirmation] =
    useState<StatusConfirmation | null>(null);
  const activeStatusConfirmation =
    statusConfirmation &&
    appointment &&
    statusConfirmation.appointmentId === appointment.id &&
    statusConfirmation.appointmentStatus === appointment.status
      ? statusConfirmation
      : null;
  const hasStarted = appointment
    ? hasAppointmentStarted(appointment.starts_at, new Date())
    : true;
  const actions = appointment
    ? getAppointmentStatusActions(appointment.status, t, hasStarted)
    : [];
  const canEdit =
    Boolean(onEdit) &&
    appointment !== null &&
    appointment.status !== "cancelled_by_master" &&
    appointment.status !== "cancelled_by_customer";

  const canDelete =
    Boolean(onDelete) &&
    appointment !== null &&
    canDeleteAppointment(appointment);
  const confirmationLines = [
    activeStatusConfirmation?.status === "deleted"
      ? t("mobile.deleteBookingConfirmDescription")
      : appointment?.status === "completed" || appointment?.status === "no_show"
        ? t("mobile.cancelFinishedConfirmDescription")
        : t("mobile.cancelBookingConfirmDescription"),
    ...(appointment && hasReceivedPayment(appointment)
      ? [
          t("mobile.paymentCancelledWithVisit").replace(
            "{amount}",
            formatCurrency(
              Number(appointment.paid_amount),
              locale,
              appointment.currency.trim(),
            ),
          ),
        ]
      : []),
  ];

  async function loadFutureSeriesAppointments() {
    if (!onLoadFutureSeriesAppointments) return;
    setLoadingFutureSeries(true);
    setFutureSeriesLoadError(false);
    try {
      setFutureSeriesAppointments(await onLoadFutureSeriesAppointments());
    } catch {
      setFutureSeriesLoadError(true);
    } finally {
      setLoadingFutureSeries(false);
    }
  }

  const [startTime, endTime] = [
    appointment?.starts_at,
    appointment?.ends_at,
  ].map((value) =>
    value
      ? formatTime(new Date(value), locale, {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: timezone,
        })
      : "",
  );
  const timeRange = `${startTime} – ${endTime}`;

  // What was just saved; shown as the last step instead of the details.
  const [completed, setCompleted] = useState<{
    readonly checkout: VisitCheckout;
    readonly method: SelectablePaymentMethod | null;
  } | null>(null);

  async function settle(
    checkout: VisitCheckout,
    method: SelectablePaymentMethod | null,
  ) {
    const change = (await onSettle?.(checkout, method)) ?? null;
    if (change) {
      setClosingVisit(false);
      setCompleted({ checkout, method });
      reloadServiceLines();
    }
    return change;
  }

  // A visit is completed only together with its payment, so "Visit done" opens
  // the payment step and saves nothing by itself.
  const [isClosingVisit, setClosingVisit] = useState(false);
  const paymentSection =
    appointment && onLoadPayments && onSettle && onPaymentVoid ? (
      <AppointmentPaymentSection
        appointmentId={appointment.id}
        currency={appointment.currency.trim()}
        discountPercent={appointment.discount_percent ?? null}
        isCompleted={appointment.status === "completed"}
        loadPayments={onLoadPayments}
        locale={locale}
        onRetryServiceLines={reloadServiceLines}
        onSettle={settle}
        onVoid={onPaymentVoid}
        paidAmount={Number(appointment.paid_amount ?? 0)}
        price={Number(appointment.price_amount)}
        serviceLines={serviceLines}
        serviceLinesFailed={serviceLinesFailed}
        services={services}
        t={t}
        timezone={timezone}
      />
    ) : null;

  function close() {
    setStatusConfirmation(null);
    onClose();
  }

  function getCompletedRows(
    { amount, discount, lines, tip }: VisitCheckout,
    method: SelectablePaymentMethod | null,
  ) {
    const formatMoney = (value: number) =>
      formatCurrency(value, locale, appointment?.currency.trim());
    return [
      ...lines.map((line) => ({
        key: line.key,
        label: line.name,
        value: formatMoney(line.price.listPrice),
      })),
      ...(discount > 0
        ? [
            {
              key: "discount",
              label: t("mobile.visitDiscount"),
              value: `−${formatMoney(discount)}`,
            },
          ]
        : []),
      ...(tip > 0
        ? [{ key: "tip", label: t("mobile.tip"), value: formatMoney(tip) }]
        : []),
      {
        key: "received",
        label: t("mobile.visitCompletedReceived"),
        value: method
          ? `${formatMoney(amount)} · ${t(methodLabelKeys[method])}`
          : formatMoney(amount),
      },
    ];
  }

  async function saveStatus(status: StatusConfirmation["status"]) {
    setPendingStatus(status);
    try {
      if (status === "deleted") await onDelete?.();
      else await onStatusChange(status);
    } finally {
      setPendingStatus(null);
    }
  }

  return (
    <FullscreenModal
      closeDisabled={isSaving}
      closeLabel={t("common.cancel")}
      onClose={close}
      onDismissed={onDismissed}
      title={t(
        isClosingVisit ? "mobile.todayCloseVisit" : "mobile.appointmentDetails",
      )}
      visible={visible}
    >
      {appointment && completed ? (
        <VisitCompletedView
          customerName={appointment.customer_name}
          onBack={() => setCompleted(null)}
          onDone={close}
          rows={getCompletedRows(completed.checkout, completed.method)}
          t={t}
        />
      ) : appointment && isClosingVisit ? (
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View>
            <Text style={styles.customerName}>{appointment.customer_name}</Text>
            <Text style={styles.serviceName}>
              {formatDate(new Date(appointment.starts_at), locale, {
                day: "numeric",
                month: "long",
                timeZone: timezone,
              })}
              {", "}
              {timeRange}
            </Text>
          </View>
          {paymentSection}
          <ActionButton
            label={t("mobile.visitCompletedBack")}
            onPress={() => setClosingVisit(false)}
            variant="quiet"
          />
        </ScrollView>
      ) : (
        <ScrollView
          ref={detailsScroll}
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {appointment ? (
            <>
              <InfoCard>
                <View style={styles.header}>
                  <View style={styles.nameRow}>
                    <Text style={styles.customerName}>
                      {appointment.customer_name}
                    </Text>
                    {customerContactLoading ? (
                      <View style={styles.contactLoading}>
                        <ActivityIndicator
                          accessibilityLabel={t(
                            "mobile.customerContactLoading",
                          )}
                          color={colors.secondaryText}
                          size="small"
                        />
                      </View>
                    ) : customerContactError ? (
                      <Pressable
                        accessibilityLabel={`${t("mobile.customerContactLoadFailed")} ${t("common.retry")}`}
                        accessibilityRole="button"
                        onPress={onRetryCustomerContact}
                        style={({ pressed }) => [
                          styles.iconAction,
                          pressed && styles.pressed,
                        ]}
                      >
                        <MaterialCommunityIcons
                          color={colors.secondaryText}
                          name="refresh"
                          size={22}
                        />
                      </Pressable>
                    ) : customerPhone ? (
                      <View style={styles.contactActions}>
                        <Pressable
                          accessibilityHint={customerPhone}
                          accessibilityLabel={t("mobile.customerCall")}
                          accessibilityRole="button"
                          onPress={onCallCustomer}
                          style={({ pressed }) => [
                            styles.iconAction,
                            pressed && styles.pressed,
                          ]}
                        >
                          <MaterialCommunityIcons
                            color={colors.primaryText}
                            name="phone-outline"
                            size={22}
                          />
                        </Pressable>
                        <Pressable
                          accessibilityHint={customerPhone}
                          accessibilityLabel={t("mobile.customerSms")}
                          accessibilityRole="button"
                          onPress={onTextCustomer}
                          style={({ pressed }) => [
                            styles.iconAction,
                            pressed && styles.pressed,
                          ]}
                        >
                          <MaterialCommunityIcons
                            color={colors.primaryText}
                            name="message-text-outline"
                            size={22}
                          />
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.serviceStatusRow}>
                    <Text style={styles.serviceName}>
                      {appointment.service_name}
                    </Text>
                    {shouldShowAppointmentStatus(appointment) ? (
                      <AppointmentStatusBadge
                        label={getAppointmentStatusLabel(appointment.status, t)}
                        status={appointment.status}
                      />
                    ) : null}
                  </View>
                </View>
                <View style={styles.details}>
                  <DetailRow
                    label={t("mobile.appointmentDate")}
                    value={formatDate(new Date(appointment.starts_at), locale, {
                      day: "numeric",
                      month: "long",
                      timeZone: timezone,
                      year: "numeric",
                    })}
                  />
                  <DetailRow
                    label={t("mobile.appointmentTime")}
                    value={timeRange}
                  />
                  {showServiceLines ? (
                    <AppointmentServiceLines
                      currency={appointment.currency.trim()}
                      label={t("mobile.services")}
                      durationsDisabled={isSaving || isSavingDurations}
                      lines={serviceLines}
                      locale={locale}
                      onChangeDurations={
                        canChangeDurations
                          ? (next) => void changeDurations(next)
                          : undefined
                      }
                      t={t}
                    />
                  ) : (
                    <>
                      <DetailRow
                        label={t("mobile.appointmentService")}
                        value={appointment.service_name}
                      />
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>
                          {t("mobile.visitDuration")}
                        </Text>
                        {canChangeDurations ? (
                          <View style={styles.durationValue}>
                            <DurationValueButton
                              disabled={isSaving || isSavingDurations}
                              locale={locale}
                              minutes={appointment.duration_minutes}
                              onChange={(minutes) =>
                                void changeDurations([minutes])
                              }
                              serviceName={appointment.service_name}
                              t={t}
                            />
                          </View>
                        ) : (
                          <Text style={styles.detailValue}>
                            {formatDuration(
                              appointment.duration_minutes,
                              locale,
                            )}
                          </Text>
                        )}
                      </View>
                    </>
                  )}
                  {conflictDurations ? (
                    <View accessibilityRole="alert" style={styles.confirmation}>
                      <Text style={styles.helper}>
                        {t("mobile.visitDurationConflictConfirm")}
                      </Text>
                      <View style={styles.confirmationActions}>
                        <ActionButton
                          disabled={isSavingDurations}
                          label={t("common.cancel")}
                          onPress={() => setConflictDurations(null)}
                          style={styles.confirmationAction}
                          variant="neutral"
                        />
                        <ActionButton
                          disabled={isSavingDurations}
                          label={t("mobile.editBookingConflictYes")}
                          loading={isSavingDurations}
                          onPress={() =>
                            void changeDurations(conflictDurations, true)
                          }
                          style={styles.confirmationAction}
                          variant="primary"
                        />
                      </View>
                    </View>
                  ) : null}
                  {durationsFailed ? (
                    <Text accessibilityRole="alert" style={styles.error}>
                      {t("mobile.editBookingFailed")}
                    </Text>
                  ) : null}
                  <DetailRow
                    label={t("mobile.appointmentPrice")}
                    original={
                      discount
                        ? formatCurrency(
                            discount.originalAmount,
                            locale,
                            appointment.currency.trim(),
                          )
                        : undefined
                    }
                    value={formatCurrency(
                      Number(appointment.price_amount),
                      locale,
                      appointment.currency.trim(),
                    )}
                  />
                  {discount ? (
                    <DetailRow
                      label={t("mobile.appointmentDiscount")}
                      value={discountLabel ?? ""}
                    />
                  ) : null}
                </View>
                {onLocationChange && locations.length > 0 ? (
                  <View style={styles.location}>
                    <LocationPickerField
                      disabled={isSavingLocation}
                      hint={
                        locationFailed
                          ? t("mobile.placeChangeFailed")
                          : undefined
                      }
                      locations={locations}
                      onChange={(locationId) => {
                        setSavingLocation(true);
                        setLocationFailed(false);
                        void onLocationChange(locationId)
                          .then((saved) => setLocationFailed(!saved))
                          .finally(() => setSavingLocation(false));
                      }}
                      t={t}
                      value={appointment.location_id ?? null}
                    />
                  </View>
                ) : null}
              </InfoCard>

              {onNoteSave ? (
                <InfoCard>
                  <Text style={styles.sectionTitle}>
                    {t("mobile.visitNote")}
                  </Text>
                  <TextInput
                    accessibilityLabel={t("mobile.visitNote")}
                    editable={!isSavingNote}
                    maxLength={1000}
                    multiline
                    onChangeText={(value) => {
                      setNoteDraft(value);
                      setNoteMessage(null);
                    }}
                    placeholder={t("mobile.visitNotePlaceholder")}
                    placeholderTextColor={colors.secondaryText}
                    style={styles.noteInput}
                    textAlignVertical="top"
                    value={noteDraft}
                  />
                  <ActionButton
                    disabled={
                      isSavingNote ||
                      noteDraft === (appointment.master_note ?? "")
                    }
                    label={t("mobile.visitNoteSave")}
                    loading={isSavingNote}
                    onPress={async () => {
                      setSavingNote(true);
                      savingNote.current = noteDraft.trim();
                      const saved = await onNoteSave(noteDraft);
                      setSavingNote(false);
                      setNoteMessage(
                        saved
                          ? t("mobile.visitNoteSaved")
                          : t("mobile.visitNoteSaveFailed"),
                      );
                    }}
                    variant="secondary"
                  />
                  {noteMessage ? (
                    <Text
                      accessibilityRole={
                        noteMessage === t("mobile.visitNoteSaved")
                          ? undefined
                          : "alert"
                      }
                      style={
                        noteMessage === t("mobile.visitNoteSaved")
                          ? styles.helper
                          : styles.error
                      }
                    >
                      {noteMessage}
                    </Text>
                  ) : null}
                </InfoCard>
              ) : null}

              {appointment.appointment_series_id && onCancelFutureSeries ? (
                <InfoCard>
                  <Text style={styles.sectionTitle}>
                    {t("mobile.recurringCancelFuture")}
                  </Text>
                  {confirmSeriesCancellation ? (
                    <>
                      <Text style={styles.helper}>
                        {t("mobile.recurringCancelPrompt")}
                      </Text>
                      {isLoadingFutureSeries ? (
                        <ActivityIndicator color={colors.action} />
                      ) : futureSeriesLoadError ? (
                        <View>
                          <Text accessibilityRole="alert" style={styles.error}>
                            {t("mobile.recurringCancelPreviewFailed")}
                          </Text>
                          <ActionButton
                            label={t("mobile.recurringCancelRetry")}
                            onPress={() => void loadFutureSeriesAppointments()}
                            variant="secondary"
                          />
                        </View>
                      ) : futureSeriesAppointments.length === 0 ? (
                        <Text style={styles.helper}>
                          {t("mobile.recurringCancelNoFuture")}
                        </Text>
                      ) : (
                        <View style={styles.futureSeriesList}>
                          <Text style={styles.detailLabel}>
                            {t("mobile.recurringCancelAffectedTitle")}
                          </Text>
                          {futureSeriesAppointments.map((item) => (
                            <View key={item.id} style={styles.futureSeriesRow}>
                              <Text style={styles.detailValue}>
                                {formatDate(new Date(item.starts_at), locale, {
                                  day: "numeric",
                                  month: "short",
                                  timeZone: timezone,
                                })}{" "}
                                {formatTime(new Date(item.starts_at), locale, {
                                  hour: "numeric",
                                  minute: "2-digit",
                                  timeZone: timezone,
                                })}
                              </Text>
                              <Text style={styles.detailLabel}>
                                {item.service_name}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                      {seriesCancellationError ? (
                        <Text accessibilityRole="alert" style={styles.error}>
                          {t("mobile.recurringCancelFailed")}
                        </Text>
                      ) : null}
                      <View style={styles.confirmationActions}>
                        <ActionButton
                          disabled={isSaving || isLoadingFutureSeries}
                          label={t("common.cancel")}
                          onPress={() => setConfirmSeriesCancellation(false)}
                          style={styles.confirmationAction}
                          variant="quiet"
                        />
                        <ActionButton
                          disabled={
                            isSaving ||
                            isLoadingFutureSeries ||
                            futureSeriesLoadError ||
                            futureSeriesAppointments.length === 0
                          }
                          label={t("mobile.recurringCancelConfirm")}
                          loading={isSaving}
                          onPress={() => {
                            setSeriesCancellationError(false);
                            void onCancelFutureSeries().then((cancelled) => {
                              if (!cancelled) setSeriesCancellationError(true);
                            });
                          }}
                          style={styles.confirmationAction}
                          variant="destructiveConfirm"
                        />
                      </View>
                    </>
                  ) : (
                    <ActionButton
                      label={t("mobile.recurringCancelFuture")}
                      onPress={() => {
                        setConfirmSeriesCancellation(true);
                        void loadFutureSeriesAppointments();
                      }}
                      variant="destructive"
                    />
                  )}
                </InfoCard>
              ) : null}

              {appointment.status === "completed" ? paymentSection : null}

              {actions.length > 0 || error || canEdit || canDelete ? (
                <View style={styles.actions}>
                  {appointment.status === "confirmed" && !hasStarted ? (
                    <Text style={styles.helper}>
                      {t("mobile.completeAfterStartHint")}
                    </Text>
                  ) : null}
                  {canEdit && onEdit ? (
                    <ActionButton
                      disabled={isSaving || Boolean(activeStatusConfirmation)}
                      label={t("mobile.editBooking")}
                      onPress={onEdit}
                      variant="secondary"
                    />
                  ) : null}
                  {onReschedule && canRescheduleAppointment(appointment) ? (
                    <ActionButton
                      disabled={isSaving || Boolean(activeStatusConfirmation)}
                      label={t("mobile.rescheduleBooking")}
                      onPress={onReschedule}
                      variant="secondary"
                    />
                  ) : null}
                  {actions.map((action) => (
                    <ActionButton
                      disabled={isSaving || Boolean(activeStatusConfirmation)}
                      label={action.label}
                      loading={isSaving && pendingStatus === action.status}
                      key={action.status}
                      onPress={() => {
                        if (action.variant === "destructive") {
                          setStatusConfirmation({
                            appointmentId: appointment.id,
                            appointmentStatus: appointment.status,
                            status: action.status,
                          });
                        } else if (
                          action.status === "completed" &&
                          paymentSection
                        ) {
                          setClosingVisit(true);
                        } else {
                          void saveStatus(action.status);
                        }
                      }}
                      variant={action.variant}
                    />
                  ))}
                  {canDelete ? (
                    <ActionButton
                      disabled={isSaving || Boolean(activeStatusConfirmation)}
                      label={t("mobile.deleteBooking")}
                      loading={isSaving && pendingStatus === "deleted"}
                      onPress={() =>
                        setStatusConfirmation({
                          appointmentId: appointment.id,
                          appointmentStatus: appointment.status,
                          status: "deleted",
                        })
                      }
                      variant="destructive"
                    />
                  ) : null}
                  {activeStatusConfirmation ? (
                    <View
                      accessibilityRole="alert"
                      // It opens below the buttons, often off the screen.
                      onLayout={() =>
                        detailsScroll.current?.scrollToEnd({ animated: true })
                      }
                      style={styles.confirmation}
                    >
                      {confirmationLines.map((line) => (
                        <Text key={line} style={styles.helper}>
                          {line}
                        </Text>
                      ))}
                      <View style={styles.confirmationActions}>
                        <ActionButton
                          disabled={isSaving}
                          label={t("common.cancel")}
                          onPress={() => setStatusConfirmation(null)}
                          style={styles.confirmationAction}
                          variant="neutral"
                        />
                        <ActionButton
                          disabled={isSaving}
                          label={t(
                            activeStatusConfirmation.status === "deleted"
                              ? "mobile.deleteBooking"
                              : "mobile.cancelBooking",
                          )}
                          loading={
                            isSaving &&
                            pendingStatus === activeStatusConfirmation.status
                          }
                          onPress={() => {
                            const confirmation = activeStatusConfirmation;
                            setStatusConfirmation(null);
                            if (confirmation.appointmentId === appointment.id) {
                              void saveStatus(confirmation.status);
                            }
                          }}
                          style={styles.confirmationAction}
                          variant="destructive"
                        />
                      </View>
                    </View>
                  ) : null}
                  {error ? (
                    <Text accessibilityRole="alert" style={styles.error}>
                      {error}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {emailStatus}
            </>
          ) : null}
        </ScrollView>
      )}
    </FullscreenModal>
  );
}

function DetailRow({
  label,
  original,
  value,
}: {
  readonly label: string;
  /** Price before a discount, shown struck through next to the value. */
  readonly original?: string;
  readonly value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>
        {value}
        {original ? (
          <Text style={styles.detailOriginal}>{` ${original}`}</Text>
        ) : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  location: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 16,
    paddingTop: 16,
  },
  actions: { gap: 10 },
  durationValue: { flexDirection: "row" },
  content: { gap: 16, padding: 16, paddingBottom: 32 },
  contactActions: { alignItems: "center", flexDirection: "row", gap: 4 },
  confirmationActions: { flexDirection: "row", gap: 10, marginTop: 12 },
  contactLoading: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  confirmation: {
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.surface,
    gap: 4,
    padding: 12,
  },
  confirmationAction: {
    flex: 1,
  },
  customerName: {
    ...typography.heading,
    color: colors.primaryText,
    flexShrink: 1,
  },
  detailLabel: { ...typography.caption, color: colors.secondaryText },
  detailRow: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 4,
    paddingVertical: 10,
  },
  detailOriginal: {
    ...typography.caption,
    color: colors.secondaryText,
    textDecorationLine: "line-through",
  },
  detailValue: { ...typography.body, color: colors.primaryText },
  futureSeriesList: { gap: 8, marginTop: 12 },
  futureSeriesRow: {
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  details: { marginTop: 12 },
  error: { ...typography.caption, color: colors.danger, marginTop: 12 },
  header: { gap: 6 },
  iconAction: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  nameRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 44,
  },
  helper: { ...typography.body, color: colors.secondaryText },
  pressed: { opacity: 0.82 },
  noteInput: {
    ...typography.body,
    borderColor: colors.border,
    borderRadius: radii.field,
    borderWidth: 1,
    color: colors.primaryText,
    marginBottom: 12,
    minHeight: 112,
    padding: 14,
  },
  sectionTitle: {
    ...typography.section,
    color: colors.primaryText,
    marginBottom: 12,
  },
  serviceName: {
    ...typography.body,
    color: colors.secondaryText,
    flexShrink: 1,
  },
  serviceStatusRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
