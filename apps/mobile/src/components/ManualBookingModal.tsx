import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { Database } from "@schedule-app/api";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatDate, formatDuration, formatTime } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useMemo, useRef, useState } from "react";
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
  type BookingLine,
  buildListPriceAmounts,
  createBookingLine,
  getDurationOverride,
  resolveBookingLines,
} from "../features/appointments/bookingLines";
import {
  computeBookingPrice,
  parseDiscountInput,
} from "../features/appointments/bookingPrice";
import {
  createCustomerlessAppointment,
  createCustomerlessDraft,
} from "../features/appointments/customerlessAppointment";
import { getLastCustomerServiceIds } from "../features/appointments/lastCustomerService";
import { saveLineListPrices } from "../features/appointments/linePrice";
import {
  createIdempotencyKey,
  createMasterBooking,
  createMasterRecurringBookings,
  getPopularManualBookingCustomers,
  listMasterAvailableSlots,
  listMasterCustomers,
  type ManualBookingCustomer,
  type ManualBookingDraft,
  type ManualBookingValidationError,
  previewMasterRecurringBookings,
  type RecurringAppointmentPreview,
  shouldSearchManualBookingCustomers,
  validateManualBookingDraft,
} from "../features/appointments/manualBooking";
import {
  getInitialManualBookingStep,
  getManualBookingOrder,
  getManualBookingSteps,
  type ManualBookingOrder,
  type ManualBookingStep,
  manualBookingStepIndex,
  nextManualBookingStep,
  previousManualBookingStep,
} from "../features/appointments/manualBookingFlow";
import type { MasterSlotOption } from "../features/appointments/slotOptions";
import { useCustomerlessForm } from "../features/appointments/useCustomerlessForm";
import { getVisitDuration } from "../features/appointments/visitDurations";
import { useClosedDay } from "../features/availability/useClosedDay";
import {
  type CustomerProfile,
  listCustomerDirectory,
  listCustomerHistory,
} from "../features/customers/customerDirectory";
import { useWorkspaceLocations } from "../features/locations/WorkspaceLocationsContext";
import { setAppointmentsLocation } from "../features/locations/workspaceLocations";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service, Workspace } from "../types";
import { ActionButton } from "./ActionButton";
import { ClosedDayNotice } from "./ClosedDayNotice";
import {
  CustomerlessAppointmentActions,
  CustomerlessAppointmentFields,
} from "./CustomerlessAppointmentForm";
import { DateTimePickerField } from "./DateTimePickerField";
import { FullscreenModal } from "./FullscreenModal";
import { LocationPickerField } from "./LocationPickerField";
import { ManualBookingPriceSummary } from "./ManualBookingPriceSummary";
import { ManualBookingServicesField } from "./ManualBookingServicesField";
import { SlotGrid } from "./SlotGrid";

type ManualBookingModalProps = {
  readonly client: SupabaseClient<Database>;
  readonly initialDate: string;
  /** Day open in the calendar: a booking without a client starts there. */
  readonly shownDate?: string;
  readonly initialStartsAt?: string;
  readonly locale: SupportedLocale;
  readonly onClose: () => void;
  readonly onCreated: (appointmentId: string) => Promise<void>;
  /** A closed day got working hours from inside this form. */
  readonly onDayOpened: () => void;
  readonly initialServiceId?: string;
  readonly initialCustomer?: Pick<
    CustomerProfile,
    "email" | "name" | "phone"
  > & {
    readonly id: string | null;
    readonly regular_discount_percent?: number | null;
  };
  readonly services: readonly Service[];
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
  readonly workspace: Workspace;
};

export function ManualBookingModal({
  client,
  initialDate,
  initialStartsAt,
  locale,
  initialCustomer,
  onClose,
  onCreated,
  onDayOpened,
  initialServiceId,
  services,
  shownDate = initialDate,
  t,
  visible,
  workspace,
}: ManualBookingModalProps) {
  // No service is preselected: the master picks it (pilot feedback). Only an
  // explicit service (free slots, waiting list) or the client's last visit
  // fills it in.
  const [draft, setDraft] = useState<ManualBookingDraft>(() =>
    createInitialDraft(
      pickInitialService(services, initialServiceId),
      initialDate,
    ),
  );
  const [isPriceInvalid, setPriceInvalid] = useState(false);
  const [isLastServiceSuggested, setLastServiceSuggested] = useState(false);
  const [order, setOrder] = useState<ManualBookingOrder>("timeFirst");
  const [step, setStep] = useState<ManualBookingStep>("time");
  const steps = getManualBookingSteps(order);
  const firstStep = steps[0];
  const [customers, setCustomers] = useState<ManualBookingCustomer[]>([]);
  const [popularCustomers, setPopularCustomers] = useState<
    ManualBookingCustomer[] | null
  >(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [isExistingCustomer, setExistingCustomer] = useState(true);
  const [slots, setSlots] = useState<MasterSlotOption[]>([]);
  const [isLoadingCustomers, setLoadingCustomers] = useState(false);
  const [isLoadingSlots, setLoadingSlots] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey);
  const { locations } = useWorkspaceLocations();
  // Optional place (salon) of the booking; none by default.
  const [locationId, setLocationId] = useState<string | null>(null);
  const [isRecurring, setRecurring] = useState(false);
  const [recurrenceIntervalWeeks, setRecurrenceIntervalWeeks] = useState(1);
  const [recurrenceEndMode, setRecurrenceEndMode] = useState<"count" | "date">(
    "count",
  );
  const [recurrenceEndDate, setRecurrenceEndDate] = useState(() =>
    addDaysToDate(initialDate, 21),
  );
  const [recurrenceOccurrenceCount, setRecurrenceOccurrenceCount] =
    useState("4");
  const [recurrencePreview, setRecurrencePreview] = useState<
    RecurringAppointmentPreview[]
  >([]);
  const [excludedRecurrenceDates, setExcludedRecurrenceDates] = useState<
    string[]
  >([]);
  const [isLoadingRecurrencePreview, setLoadingRecurrencePreview] =
    useState(false);
  // A booking the master names, without a client or services: one screen.
  const [isCustomerless, setCustomerless] = useState(false);
  const customerlessForm = useCustomerlessForm({
    initialDraft: createCustomerlessDraft(
      shownDate,
      initialStartsAt,
      workspace.timezone,
    ),
    onSave: async (customerlessDraft, options) => {
      const appointmentId = await createCustomerlessAppointment(
        client,
        workspace.id,
        workspace.timezone,
        customerlessDraft,
        idempotencyKey,
        options,
      );
      await onCreated(appointmentId);
      onClose();
    },
  });
  const resetCustomerlessForm = customerlessForm.reset;
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] =
    useState<ManualBookingValidationError | null>(null);
  const initializedKey = useRef<string | null>(null);
  const recurrencePreviewRequest = useRef(0);

  const selectedLines = resolveBookingLines(draft.lines, services);
  // Follows the services only: a changed price must not reload the slots.
  const serviceIdsKey = draft.lines.map((line) => line.serviceId).join(",");
  const serviceIdsForAvailability = useMemo(
    () => (serviceIdsKey ? serviceIdsKey.split(",") : []),
    [serviceIdsKey],
  );
  const totalDuration = getVisitDuration(
    selectedLines.map((line) => line.durationMinutes),
  );
  const durationOverride = getDurationOverride(selectedLines);
  const initialSlotResolved = useRef(false);
  const closedDay = useClosedDay({
    client,
    date: draft.date,
    enabled: visible,
    onOpened: onDayOpened,
    rules: workspace.availabilityRules,
    workspaceId: workspace.id,
  });
  // The time chosen before a duration changed; kept when it is still offered.
  const startsAtToKeep = useRef("");
  const recurrenceCount =
    recurrenceEndMode === "count"
      ? Math.max(2, Math.min(24, Number(recurrenceOccurrenceCount) || 4))
      : getRecurrenceCountThroughDate(
          draft.date,
          recurrenceEndDate,
          recurrenceIntervalWeeks,
        );

  useEffect(() => {
    if (!visible) {
      initializedKey.current = null;
      setLocationId(null);
      setRecurring(false);
      setRecurrenceIntervalWeeks(1);
      setRecurrenceEndMode("count");
      setRecurrenceEndDate(addDaysToDate(initialDate, 21));
      setRecurrenceOccurrenceCount("4");
      setExcludedRecurrenceDates([]);
      setRecurrencePreview([]);
      return;
    }
    const nextKey = `${initialDate}:${initialStartsAt ?? ""}:${initialServiceId ?? ""}:${initialCustomer?.id ?? ""}`;
    if (initializedKey.current === nextKey) return;
    initializedKey.current = nextKey;
    setDraft({
      ...createInitialDraft(
        pickInitialService(services, initialServiceId),
        initialDate,
        initialStartsAt,
      ),
      customerId: initialCustomer?.id ?? null,
      email: initialCustomer?.email ?? "",
      name: initialCustomer?.name ?? "",
      phone: initialCustomer?.phone ?? "",
      discountPercent: regularDiscountText(
        initialCustomer?.regular_discount_percent,
      ),
    });
    const prefill = {
      hasCustomer: Boolean(initialCustomer),
      hasStartsAt: Boolean(initialStartsAt),
    };
    setOrder(getManualBookingOrder(prefill));
    setStep(getInitialManualBookingStep(prefill));
    setLastServiceSuggested(false);
    setCustomerSearch("");
    setExistingCustomer(true);
    setCustomers([]);
    setPopularCustomers(null);
    setSlots([]);
    initialSlotResolved.current = false;
    startsAtToKeep.current = "";
    setError(null);
    setValidationError(null);
    setIdempotencyKey(createIdempotencyKey());
    setCustomerless(false);
    resetCustomerlessForm(
      createCustomerlessDraft(shownDate, initialStartsAt, workspace.timezone),
    );
  }, [
    initialCustomer,
    initialDate,
    initialServiceId,
    initialStartsAt,
    resetCustomerlessForm,
    services,
    shownDate,
    visible,
    workspace.timezone,
  ]);

  // Booking for a known client: suggest the service of their last visit,
  // either for a prefilled client or one picked before the time step.
  const suggestionCustomerId =
    initialCustomer?.id ??
    (order === "customerFirst" ? draft.customerId : null);
  useEffect(() => {
    const customerId = suggestionCustomerId;
    if (!visible || !customerId || initialServiceId) return;
    let active = true;
    void listCustomerHistory(client, workspace.id, customerId)
      .then((visits) => {
        const serviceIds = getLastCustomerServiceIds(visits, services);
        if (!active || !serviceIds.length) return;
        setDraft((current) =>
          current.lines.length
            ? current
            : {
                ...current,
                lines: serviceIds.map((id) => createBookingLine(id)),
              },
        );
        setLastServiceSuggested(true);
      })
      .catch(() => {
        // Only a suggestion: without history the master picks the service.
      });
    return () => {
      active = false;
    };
  }, [
    client,
    initialServiceId,
    services,
    suggestionCustomerId,
    visible,
    workspace.id,
  ]);

  // Frequent clients are loaded once per opening, the first time the client
  // step shows the search (pilot feedback 13.12).
  useEffect(() => {
    if (
      !visible ||
      !isExistingCustomer ||
      step !== "customer" ||
      popularCustomers !== null
    ) {
      return;
    }
    let active = true;
    void listCustomerDirectory(client, workspace.id, "")
      .then((rows) => {
        if (!active) return;
        setPopularCustomers(getPopularManualBookingCustomers(rows));
        // No clients yet: searching makes no sense, start with a new client.
        if (rows.length === 0) setExistingCustomer(false);
      })
      .catch(() => {
        if (active) setPopularCustomers([]);
      });
    return () => {
      active = false;
    };
  }, [
    client,
    isExistingCustomer,
    popularCustomers,
    step,
    visible,
    workspace.id,
  ]);

  useEffect(() => {
    if (!visible || !isExistingCustomer || step !== "customer") return;
    let active = true;
    const query = customerSearch.trim();
    if (!shouldSearchManualBookingCustomers(query)) {
      setCustomers([]);
      setLoadingCustomers(false);
      return () => {
        active = false;
      };
    }
    const timeout = setTimeout(() => {
      setLoadingCustomers(true);
      void listMasterCustomers(client, workspace.id, query)
        .then((nextCustomers) => {
          if (!active) return;
          setCustomers(nextCustomers);
        })
        .catch(() => {
          if (active) setError(t("mobile.manualBookingLoadFailed"));
        })
        .finally(() => {
          if (active) setLoadingCustomers(false);
        });
    }, 250);
    return () => {
      clearTimeout(timeout);
      active = false;
    };
  }, [
    client,
    customerSearch,
    isExistingCustomer,
    step,
    t,
    visible,
    workspace.id,
  ]);

  useEffect(() => {
    if (
      !visible ||
      !isRecurring ||
      step !== "review" ||
      !draft.startsAt ||
      !serviceIdsForAvailability.length ||
      recurrenceCount < 2
    ) {
      setRecurrencePreview([]);
      setExcludedRecurrenceDates([]);
      setLoadingRecurrencePreview(false);
      return;
    }
    const request = ++recurrencePreviewRequest.current;
    setLoadingRecurrencePreview(true);
    setExcludedRecurrenceDates([]);
    const timeout = setTimeout(() => {
      void previewMasterRecurringBookings(
        client,
        workspace.id,
        serviceIdsForAvailability,
        draft.startsAt,
        recurrenceIntervalWeeks,
        recurrenceCount,
        durationOverride,
      )
        .then((preview) => {
          if (recurrencePreviewRequest.current !== request) return;
          setRecurrencePreview(preview);
        })
        .catch(() => {
          if (recurrencePreviewRequest.current === request) {
            setRecurrencePreview([]);
            setError(t("mobile.recurringPreviewFailed"));
          }
        })
        .finally(() => {
          if (recurrencePreviewRequest.current === request) {
            setLoadingRecurrencePreview(false);
          }
        });
    }, 200);
    return () => {
      clearTimeout(timeout);
      recurrencePreviewRequest.current += 1;
    };
  }, [
    client,
    draft.startsAt,
    durationOverride,
    isRecurring,
    recurrenceCount,
    recurrenceIntervalWeeks,
    serviceIdsForAvailability,
    step,
    t,
    visible,
    workspace.id,
  ]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: openedVersion re-runs the query once a closed day gets working hours.
  useEffect(() => {
    if (!visible || !serviceIdsForAvailability.length || !draft.date) return;
    let active = true;
    setLoadingSlots(true);
    setSlots([]);
    setDraft((current) => ({ ...current, startsAt: "" }));
    // Only services without a duration of their own: there is no time to pick.
    if (durationOverride === 0) {
      setLoadingSlots(false);
      return;
    }
    void listMasterAvailableSlots(
      client,
      workspace.id,
      serviceIdsForAvailability,
      draft.date,
      durationOverride,
    )
      .then((nextSlots) => {
        if (!active) return;
        setSlots(nextSlots);
        if (initialStartsAt && !initialSlotResolved.current) {
          const matchingSlot = nextSlots.find((slot) =>
            sameInstant(slot.starts_at, initialStartsAt),
          );
          setDraft((current) => ({
            ...current,
            startsAt: matchingSlot?.starts_at ?? "",
          }));
          initialSlotResolved.current = true;
        } else if (startsAtToKeep.current) {
          const kept = startsAtToKeep.current;
          const matchingSlot = nextSlots.find((slot) =>
            sameInstant(slot.starts_at, kept),
          );
          setDraft((current) => ({
            ...current,
            startsAt: matchingSlot?.starts_at ?? "",
          }));
        }
        startsAtToKeep.current = "";
      })
      .catch(() => {
        if (active) setError(t("mobile.manualBookingLoadFailed"));
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [
    client,
    closedDay.openedVersion,
    draft.date,
    durationOverride,
    initialStartsAt,
    serviceIdsForAvailability,
    t,
    visible,
    workspace.id,
  ]);

  function updateDraft(patch: Partial<ManualBookingDraft>) {
    if (patch.date && recurrenceEndDate < patch.date) {
      setRecurrenceEndDate(
        addDaysToDate(patch.date, recurrenceIntervalWeeks * 7),
      );
    }
    setDraft((current) => ({ ...current, ...patch }));
    setIdempotencyKey(createIdempotencyKey());
    setValidationError(null);
    setError(null);
  }

  function selectServices(lines: BookingLine[]) {
    setLastServiceSuggested(false);
    // The same services in the same order keep the chosen time.
    const sameServices =
      lines.map((line) => line.serviceId).join(",") === serviceIdsKey;
    // Another duration reloads the times; the chosen one is picked again.
    startsAtToKeep.current = sameServices
      ? draft.startsAt || startsAtToKeep.current
      : "";
    updateDraft(sameServices ? { lines } : { lines, startsAt: "" });
    setStep("time");
  }

  function selectCustomer(customer: ManualBookingCustomer) {
    // Another client: drop the previous client's suggested service.
    if (isLastServiceSuggested && customer.id !== draft.customerId) {
      setLastServiceSuggested(false);
      updateDraft({ lines: [], startsAt: "" });
    }
    updateDraft({
      customerId: customer.id,
      email: customer.email ?? "",
      name: customer.name,
      phone: customer.phone ?? "",
      discountPercent: regularDiscountText(customer.regular_discount_percent),
    });
  }

  function handleBack() {
    if (step === firstStep) {
      onClose();
      return;
    }
    setStep(previousManualBookingStep(step, order));
    setValidationError(null);
    setError(null);
  }

  function handleNext() {
    const nextValidationError = validateManualBookingDraft(draft);
    if (step === "time") {
      if (
        nextValidationError === "date" ||
        nextValidationError === "slot" ||
        nextValidationError === "services" ||
        nextValidationError === "serviceLimit"
      ) {
        setValidationError(nextValidationError);
        return;
      }
    }
    if (step === "customer") {
      if (nextValidationError === "name" || nextValidationError === "email") {
        setValidationError(nextValidationError);
        return;
      }
    }
    setValidationError(null);
    setError(null);
    setStep(nextManualBookingStep(step, order));
  }

  async function handleSubmit() {
    const nextValidationError = validateManualBookingDraft(draft);
    setValidationError(nextValidationError);
    if (nextValidationError) {
      setStep(
        ["date", "slot", "services", "serviceLimit"].includes(
          nextValidationError,
        )
          ? "time"
          : nextValidationError === "discount"
            ? "review"
            : "customer",
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const appointmentIds = isRecurring
        ? await createMasterRecurringBookings(
            client,
            workspace.id,
            draft,
            services,
            recurrenceIntervalWeeks,
            recurrenceCount,
            excludedRecurrenceDates,
            `${idempotencyKey}-series`,
          )
        : [
            (
              await createMasterBooking(
                client,
                workspace.id,
                draft,
                services,
                idempotencyKey,
              )
            ).id as string,
          ];
      if (!appointmentIds[0]) throw new Error("Booking response is invalid");
      const listPrices = buildListPriceAmounts(selectedLines);
      if (listPrices) {
        // Same as the place below: the booking exists with the right price,
        // only the "before discount" label would be missing.
        await saveLineListPrices(
          client,
          workspace.id,
          appointmentIds,
          listPrices,
        ).catch(() => undefined);
      }
      if (locationId && locations.some((place) => place.id === locationId)) {
        // The booking already exists: a failed label must not fail it or
        // invite a duplicate; the place can be set again in its details.
        await setAppointmentsLocation(
          client,
          workspace.id,
          appointmentIds,
          locationId,
        ).catch(() => undefined);
      }
      await onCreated(appointmentIds[0]);
      onClose();
    } catch (nextError) {
      setError(serverErrorMessage(nextError, t));
    } finally {
      setSaving(false);
    }
  }

  const selectedCustomerId = draft.customerId;
  const discount = parseDiscountInput(draft.discountPercent);
  const priceBreakdown = computeBookingPrice(
    selectedLines.map(({ price }) => price.price),
    discount.valid ? discount.percent : null,
  );
  // Extra hours outside the schedule may still offer times on a day off.
  // Without a service the slot state is left over from an earlier query.
  const isDayClosed =
    closedDay.isClosed &&
    (!draft.lines.length || (!isLoadingSlots && !slots.length));
  const errorMessage = validationError
    ? validationMessage(
        validationError === "name" && isExistingCustomer
          ? "customer"
          : validationError,
        t,
      )
    : isDayClosed && step === "time" && !closedDay.hasValidHours
      ? t("mobile.calendarDayInvalidHours")
      : isDayClosed && step === "time" && closedDay.hasError
        ? t("mobile.calendarDaySaveFailed")
        : error;
  const stepLabelKeys: Record<ManualBookingStep, MessageKey> = {
    customer: "mobile.manualBookingStepCustomer",
    review: "mobile.manualBookingStepReview",
    time: "mobile.manualBookingStepTime",
  };
  const stepLabels = steps.map((item) => t(stepLabelKeys[item]));
  const stepIndex = manualBookingStepIndex(step, order);

  // Booking a known client or a waiting-list service leaves nothing to choose.
  const customerModeSwitch =
    step === firstStep && !initialCustomer && !initialServiceId ? (
      <View style={styles.customerMode}>
        <ModeButton
          active={!isCustomerless}
          label={t("mobile.bookingWithCustomer")}
          onPress={() => setCustomerless(false)}
        />
        <ModeButton
          active={isCustomerless}
          label={t("mobile.bookingWithoutCustomer")}
          onPress={() => setCustomerless(true)}
        />
      </View>
    ) : null;

  if (isCustomerless) {
    return (
      <FullscreenModal
        closeDisabled={customerlessForm.isSaving}
        closeLabel={t("common.cancel")}
        footer={
          <CustomerlessAppointmentActions
            form={customerlessForm}
            saveLabel={t("mobile.manualBookingCreate")}
            t={t}
          />
        }
        onClose={onClose}
        title={t("mobile.manualBookingTitle")}
        visible={visible}
      >
        <CustomerlessAppointmentFields
          form={customerlessForm}
          header={customerModeSwitch}
          locale={locale}
          t={t}
        />
      </FullscreenModal>
    );
  }

  return (
    <FullscreenModal
      closeLabel={step === firstStep ? t("common.cancel") : t("common.back")}
      closeIcon={step === firstStep ? "close" : "chevron-left"}
      closeDisabled={isSaving}
      onClose={handleBack}
      title={t("mobile.manualBookingTitle")}
      visible={visible}
      footer={
        <View style={styles.footerContent}>
          {errorMessage ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {errorMessage}
            </Text>
          ) : null}
          {step === "time" && isDayClosed ? (
            <ActionButton
              disabled={!closedDay.hasValidHours}
              label={t("mobile.closedDayOpen")}
              loading={closedDay.isSaving}
              loadingLabel={t("common.loading")}
              onPress={() => void closedDay.open()}
              variant="primary"
            />
          ) : step === "time" ? (
            <ActionButton
              disabled={
                isLoadingSlots ||
                isPriceInvalid ||
                !selectedLines.length ||
                !draft.startsAt
              }
              label={t("common.next")}
              onPress={handleNext}
              variant="primary"
            />
          ) : step === "customer" ? (
            <ActionButton
              label={t("common.next")}
              onPress={handleNext}
              variant="primary"
            />
          ) : (
            <ActionButton
              disabled={
                isSaving ||
                (isRecurring &&
                  (isLoadingRecurrencePreview ||
                    recurrenceCount < 2 ||
                    recurrencePreview.length !== recurrenceCount ||
                    recurrencePreview.every(
                      (item) =>
                        !item.available ||
                        excludedRecurrenceDates.includes(item.local_date),
                    )))
              }
              label={t("mobile.manualBookingCreate")}
              loading={isSaving}
              loadingLabel={t("common.loading")}
              onPress={() => void handleSubmit()}
              variant="primary"
            />
          )}
        </View>
      }
    >
      <View style={styles.body}>
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
        >
          {customerModeSwitch}
          <View style={styles.progress}>
            {stepLabels.map((label, index) => (
              <View key={label} style={styles.progressItem}>
                <View
                  style={[
                    styles.progressDot,
                    index <= stepIndex && styles.progressDotActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.progressNumber,
                      index <= stepIndex && styles.progressNumberActive,
                    ]}
                  >
                    {index + 1}
                  </Text>
                </View>
                <Text style={styles.progressLabel}>{label}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.description}>
            {step === "time"
              ? t("mobile.manualBookingTimeDescription")
              : step === "customer"
                ? t("mobile.manualBookingCustomerDescription")
                : t("mobile.manualBookingReviewDescription")}
          </Text>

          {step === "time" ? (
            <TimeStep
              closedDay={closedDay}
              draft={draft}
              isDayClosed={isDayClosed}
              isLastServiceSuggested={isLastServiceSuggested}
              isLoadingSlots={isLoadingSlots}
              locale={locale}
              onChangeDate={(date) => updateDraft({ date })}
              onChangePrices={(lines) => updateDraft({ lines })}
              onPriceInvalidChange={setPriceInvalid}
              onChangeServices={selectServices}
              onSelectSlot={(startsAt) => updateDraft({ startsAt })}
              services={services}
              slots={slots}
              t={t}
              takesNoTime={totalDuration === 0}
              workspace={workspace}
            />
          ) : step === "customer" ? (
            <CustomerStep
              customers={customers}
              customerSearch={customerSearch}
              draft={draft}
              isExistingCustomer={isExistingCustomer}
              isLoadingCustomers={isLoadingCustomers}
              onChangeSearch={setCustomerSearch}
              onSelectCustomer={selectCustomer}
              popularCustomers={popularCustomers ?? []}
              onSetExisting={(existing) => {
                setExistingCustomer(existing);
                updateDraft(
                  existing
                    ? { customerId: null }
                    : { customerId: null, email: "", name: "", phone: "" },
                );
              }}
              selectedCustomerId={selectedCustomerId}
              t={t}
              updateDraft={updateDraft}
              validationError={validationError}
            />
          ) : (
            <ReviewStep
              draft={draft}
              duration={totalDuration}
              locale={locale}
              selectedServices={selectedLines.map(({ service }) => service)}
              slots={slots}
              t={t}
              workspace={workspace}
            />
          )}

          {step === "review" ? (
            <>
              <LocationPickerField
                hint={t("mobile.placeFieldHint")}
                locations={locations}
                onChange={setLocationId}
                t={t}
                value={locationId}
              />
              <ManualBookingPriceSummary
                breakdown={priceBreakdown}
                currency={selectedLines[0]?.service.currency ?? "CZK"}
                discountInvalid={!discount.valid}
                discountText={draft.discountPercent}
                locale={locale}
                onChangeDiscount={(value) =>
                  updateDraft({ discountPercent: value.replace(/\D/g, "") })
                }
                t={t}
              />
              <Field
                label={t("mobile.manualBookingNote")}
                multiline
                onChangeText={(masterNote) => updateDraft({ masterNote })}
                placeholder={t("mobile.manualBookingNotePlaceholder")}
                value={draft.masterNote}
              />
              <View style={styles.recurrence}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isRecurring }}
                  onPress={() => setRecurring((value) => !value)}
                  style={styles.recurrenceToggle}
                >
                  <Text style={styles.label}>
                    {t("mobile.recurringBooking")}
                  </Text>
                  <MaterialCommunityIcons
                    color={isRecurring ? colors.accent : colors.secondaryText}
                    name={
                      isRecurring ? "checkbox-marked" : "checkbox-blank-outline"
                    }
                    size={24}
                  />
                </Pressable>
                {isRecurring ? (
                  <>
                    <Text style={styles.helper}>
                      {t("mobile.recurringBookingHint")}
                    </Text>
                    <View style={styles.recurrenceOptions}>
                      <ModeButton
                        active={recurrenceIntervalWeeks === 1}
                        label={t("mobile.recurringWeekly")}
                        onPress={() => setRecurrenceIntervalWeeks(1)}
                      />
                      <ModeButton
                        active={recurrenceIntervalWeeks === 2}
                        label={t("mobile.recurringBiweekly")}
                        onPress={() => setRecurrenceIntervalWeeks(2)}
                      />
                    </View>
                    <View style={styles.recurrenceOptions}>
                      <ModeButton
                        active={recurrenceEndMode === "count"}
                        label={t("mobile.recurringByCount")}
                        onPress={() => setRecurrenceEndMode("count")}
                      />
                      <ModeButton
                        active={recurrenceEndMode === "date"}
                        label={t("mobile.recurringByDate")}
                        onPress={() => setRecurrenceEndMode("date")}
                      />
                    </View>
                    {recurrenceEndMode === "count" ? (
                      <Field
                        keyboardType="number-pad"
                        label={t("mobile.recurringOccurrenceCount")}
                        onChangeText={(value) =>
                          setRecurrenceOccurrenceCount(
                            value.replace(/[^0-9]/g, "").slice(0, 2),
                          )
                        }
                        placeholder="4"
                        value={recurrenceOccurrenceCount}
                      />
                    ) : (
                      <DateTimePickerField
                        label={t("mobile.recurringEndDate")}
                        locale={locale}
                        mode="date"
                        onChange={setRecurrenceEndDate}
                        placeholder={t("mobile.recurringEndDate")}
                        t={t}
                        value={recurrenceEndDate}
                      />
                    )}
                    {isLoadingRecurrencePreview ? (
                      <View style={styles.previewState}>
                        <ActivityIndicator color={colors.accent} />
                        <Text style={styles.helper}>{t("common.loading")}</Text>
                      </View>
                    ) : recurrenceCount < 2 ? (
                      <Text accessibilityRole="alert" style={styles.error}>
                        {t("mobile.recurringInvalidEndDate")}
                      </Text>
                    ) : (
                      <View style={styles.recurrencePreview}>
                        {recurrencePreview.map((item) => {
                          const excluded = excludedRecurrenceDates.includes(
                            item.local_date,
                          );
                          return (
                            <View
                              key={item.local_date}
                              style={styles.recurrencePreviewRow}
                            >
                              <View style={styles.recurrencePreviewCopy}>
                                <Text style={styles.recurrenceDate}>
                                  {formatDate(
                                    new Date(
                                      `${item.local_date}T12:00:00.000Z`,
                                    ),
                                    locale,
                                    {
                                      day: "numeric",
                                      month: "short",
                                      timeZone: "UTC",
                                    },
                                  )}
                                  {" · "}
                                  {formatTime(
                                    new Date(item.starts_at),
                                    locale,
                                    {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      timeZone: workspace.timezone,
                                    },
                                  )}
                                </Text>
                                {!item.available ? (
                                  <Text style={styles.conflictText}>
                                    {t("mobile.recurringConflict")}
                                  </Text>
                                ) : null}
                              </View>
                              {!item.available ? (
                                <Pressable
                                  accessibilityRole="checkbox"
                                  accessibilityState={{ checked: excluded }}
                                  onPress={() =>
                                    setExcludedRecurrenceDates((current) =>
                                      excluded
                                        ? current.filter(
                                            (date) => date !== item.local_date,
                                          )
                                        : [...current, item.local_date],
                                    )
                                  }
                                  style={styles.skipDateButton}
                                >
                                  <Text style={styles.skipDateLabel}>
                                    {t(
                                      excluded
                                        ? "mobile.recurringDateSkipped"
                                        : "mobile.recurringSkipDate",
                                    )}
                                  </Text>
                                </Pressable>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </>
                ) : null}
              </View>
            </>
          ) : null}
        </ScrollView>
      </View>
    </FullscreenModal>
  );
}

function TimeStep({
  closedDay,
  draft,
  isDayClosed,
  isLastServiceSuggested,
  isLoadingSlots,
  locale,
  onChangeDate,
  onChangePrices,
  onPriceInvalidChange,
  onChangeServices,
  onSelectSlot,
  services,
  slots,
  t,
  takesNoTime,
  workspace,
}: {
  readonly closedDay: ReturnType<typeof useClosedDay>;
  readonly draft: ManualBookingDraft;
  readonly isDayClosed: boolean;
  readonly isLastServiceSuggested: boolean;
  readonly isLoadingSlots: boolean;
  readonly locale: SupportedLocale;
  readonly onChangeDate: (date: string) => void;
  readonly onChangePrices: (lines: BookingLine[]) => void;
  readonly onPriceInvalidChange: (invalid: boolean) => void;
  readonly onChangeServices: (lines: BookingLine[]) => void;
  readonly onSelectSlot: (startsAt: string) => void;
  readonly services: readonly Service[];
  readonly slots: readonly MasterSlotOption[];
  readonly t: (key: MessageKey) => string;
  readonly takesNoTime: boolean;
  readonly workspace: Workspace;
}) {
  return (
    <View>
      {services.length ? (
        <>
          <ManualBookingServicesField
            locale={locale}
            onChange={onChangeServices}
            lines={draft.lines}
            onChangePrices={onChangePrices}
            onPriceInvalidChange={onPriceInvalidChange}
            services={services}
            t={t}
          />
          {isLastServiceSuggested && draft.lines.length ? (
            <Text style={styles.helper}>
              {t("mobile.manualBookingLastServiceHint")}
            </Text>
          ) : null}
        </>
      ) : (
        <Text style={styles.helper}>{t("mobile.noServices")}</Text>
      )}

      <View style={styles.dateField}>
        <DateTimePickerField
          label={t("mobile.manualBookingDate")}
          locale={locale}
          mode="date"
          onChange={onChangeDate}
          placeholder={t("mobile.personalBlockDatePlaceholder")}
          t={t}
          value={draft.date}
        />
      </View>

      <View style={styles.field}>
        {isDayClosed ? null : (
          <Text style={styles.sectionTitle}>
            {t("mobile.manualBookingTime")}
          </Text>
        )}
        {isDayClosed ? (
          <ClosedDayNotice
            closedDay={closedDay}
            date={draft.date}
            locale={locale}
            t={t}
          />
        ) : draft.lines.length && takesNoTime ? (
          <Text style={styles.helper}>{t("mobile.visitDurationRequired")}</Text>
        ) : draft.lines.length ? (
          <SlotGrid
            isLoading={isLoadingSlots || closedDay.isLoading}
            locale={locale}
            onSelect={onSelectSlot}
            selectedStartsAt={draft.startsAt}
            slots={slots}
            t={t}
            timezone={workspace.timezone}
          />
        ) : (
          <Text style={styles.helper}>
            {t("mobile.manualBookingChooseServiceFirst")}
          </Text>
        )}
      </View>
    </View>
  );
}

function CustomerStep({
  customers,
  customerSearch,
  draft,
  isExistingCustomer,
  isLoadingCustomers,
  onChangeSearch,
  onSelectCustomer,
  onSetExisting,
  popularCustomers,
  selectedCustomerId,
  t,
  updateDraft,
  validationError,
}: {
  readonly customers: readonly ManualBookingCustomer[];
  readonly customerSearch: string;
  readonly draft: ManualBookingDraft;
  readonly isExistingCustomer: boolean;
  readonly isLoadingCustomers: boolean;
  readonly onChangeSearch: (value: string) => void;
  readonly onSelectCustomer: (customer: ManualBookingCustomer) => void;
  readonly onSetExisting: (existing: boolean) => void;
  readonly popularCustomers: readonly ManualBookingCustomer[];
  readonly selectedCustomerId: string | null;
  readonly t: (key: MessageKey) => string;
  readonly updateDraft: (patch: Partial<ManualBookingDraft>) => void;
  readonly validationError: ManualBookingValidationError | null;
}) {
  return (
    <View>
      <View style={styles.segmentedControl}>
        <ModeButton
          active={isExistingCustomer}
          label={t("mobile.manualBookingExistingCustomer")}
          onPress={() => onSetExisting(true)}
        />
        <ModeButton
          active={!isExistingCustomer}
          label={t("mobile.manualBookingNewCustomer")}
          onPress={() => onSetExisting(false)}
        />
      </View>

      {isExistingCustomer ? (
        // Existing client: search only. Contacts are edited in the Clients
        // tab, not while booking (pilot feedback 13.12).
        <View style={styles.customerSection}>
          {selectedCustomerId && draft.name ? (
            <View style={[styles.optionRow, styles.selectedOptionRow]}>
              <View style={styles.optionCopy}>
                <Text style={styles.optionTitle}>{draft.name}</Text>
                {draft.phone || draft.email ? (
                  <Text style={styles.helper}>
                    {draft.phone || draft.email}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.selectedMark}>✓</Text>
            </View>
          ) : null}
          <Field
            autoCapitalize="words"
            error={validationError === "name"}
            label={t("mobile.manualBookingSearchCustomer")}
            onChangeText={onChangeSearch}
            placeholder={t("mobile.manualBookingSearchCustomer")}
            value={customerSearch}
          />
          {!shouldSearchManualBookingCustomers(customerSearch) ? (
            popularCustomers.length ? (
              <>
                <Text style={styles.label}>
                  {t("mobile.manualBookingPopularCustomers")}
                </Text>
                <CustomerOptions
                  customers={popularCustomers}
                  onSelectCustomer={onSelectCustomer}
                  selectedCustomerId={selectedCustomerId}
                />
              </>
            ) : (
              <Text style={styles.helper}>
                {t("mobile.manualBookingSearchHint")}
              </Text>
            )
          ) : isLoadingCustomers ? (
            <Text style={styles.helper}>{t("common.loading")}</Text>
          ) : customers.length ? (
            <CustomerOptions
              customers={customers.slice(0, 6)}
              onSelectCustomer={onSelectCustomer}
              selectedCustomerId={selectedCustomerId}
            />
          ) : (
            <Text style={styles.helper}>{t("mobile.customerSearchEmpty")}</Text>
          )}
          <Text style={styles.helper}>
            {t("mobile.manualBookingEditInCustomers")}
          </Text>
        </View>
      ) : (
        <>
          <Field
            autoCapitalize="words"
            error={validationError === "name"}
            label={t("mobile.manualBookingCustomerName")}
            onChangeText={(name) => updateDraft({ customerId: null, name })}
            placeholder={t("mobile.manualBookingCustomerName")}
            value={draft.name}
          />
          <Field
            label={t("mobile.manualBookingCustomerPhone")}
            keyboardType="phone-pad"
            onChangeText={(phone) => updateDraft({ phone })}
            placeholder={t("mobile.manualBookingCustomerPhone")}
            value={draft.phone}
          />
          <Field
            error={validationError === "email"}
            keyboardType="email-address"
            label={t("mobile.manualBookingCustomerEmail")}
            onChangeText={(email) => updateDraft({ email })}
            placeholder={t("mobile.manualBookingCustomerEmail")}
            value={draft.email}
          />
        </>
      )}
    </View>
  );
}

function CustomerOptions({
  customers,
  onSelectCustomer,
  selectedCustomerId,
}: {
  readonly customers: readonly ManualBookingCustomer[];
  readonly onSelectCustomer: (customer: ManualBookingCustomer) => void;
  readonly selectedCustomerId: string | null;
}) {
  return (
    <View style={styles.customerList}>
      {customers.map((customer) => (
        <Pressable
          accessibilityRole="button"
          key={customer.id}
          onPress={() => onSelectCustomer(customer)}
          style={[
            styles.optionRow,
            selectedCustomerId === customer.id && styles.selectedOptionRow,
          ]}
        >
          <View style={styles.optionCopy}>
            <Text style={styles.optionTitle}>{customer.name}</Text>
            {customer.phone || customer.email ? (
              <Text style={styles.helper}>
                {customer.phone || customer.email}
              </Text>
            ) : null}
          </View>
          {selectedCustomerId === customer.id ? (
            <Text style={styles.selectedMark}>✓</Text>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

function ReviewStep({
  draft,
  duration,
  locale,
  selectedServices,
  slots,
  t,
  workspace,
}: {
  readonly draft: ManualBookingDraft;
  readonly duration: number;
  readonly locale: SupportedLocale;
  readonly selectedServices: readonly Service[];
  readonly slots: readonly MasterSlotOption[];
  readonly t: (key: MessageKey) => string;
  readonly workspace: Workspace;
}) {
  const selectedSlot = slots.find((slot) =>
    sameInstant(slot.starts_at, draft.startsAt),
  );
  const fallbackEndsAt = new Date(
    new Date(draft.startsAt).getTime() + duration * 60_000,
  ).toISOString();
  const endsAt = selectedSlot?.ends_at ?? fallbackEndsAt;
  const rows = [
    [
      t("mobile.manualBookingService"),
      selectedServices.map((service) => service.name).join(" + ") ||
        t("mobile.noServices"),
    ],
    [t("mobile.manualBookingSummaryClient"), draft.name],
    ...(draft.phone
      ? [[t("mobile.manualBookingSummaryPhone"), draft.phone]]
      : []),
    [
      withoutRequiredMark(t("mobile.manualBookingDate")),
      formatDate(new Date(`${draft.date}T12:00:00.000Z`), locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    ],
    [
      t("mobile.manualBookingSummaryTime"),
      `${formatTime(new Date(draft.startsAt), locale, {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: workspace.timezone,
      })}–${formatTime(new Date(endsAt), locale, {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: workspace.timezone,
      })}`,
    ],
    [t("mobile.manualBookingDuration"), formatDuration(duration, locale)],
  ];

  return (
    <View style={styles.summary}>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{label}</Text>
          <Text style={styles.summaryValue}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

/** Form labels end with " *"; the review list shows plain names. */
function withoutRequiredMark(label: string): string {
  return label.replace(/\s*\*$/u, "");
}

function Field({
  autoCapitalize,
  error = false,
  keyboardType,
  label,
  multiline = false,
  onChangeText,
  placeholder,
  value,
}: {
  /** Defaults to sentences for text and to none for email, phone and numbers. */
  readonly autoCapitalize?: "none" | "sentences" | "words";
  readonly error?: boolean;
  readonly keyboardType?:
    | "decimal-pad"
    | "email-address"
    | "number-pad"
    | "phone-pad";
  readonly label: string;
  readonly multiline?: boolean;
  readonly onChangeText: (value: string) => void;
  readonly placeholder: string;
  readonly value: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize ?? (keyboardType ? "none" : "sentences")}
        keyboardType={keyboardType}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.secondaryText}
        style={[
          styles.input,
          error && styles.inputError,
          multiline && styles.multilineInput,
        ]}
        value={value}
      />
    </View>
  );
}

function ModeButton({
  active,
  label,
  onPress,
}: {
  readonly active: boolean;
  readonly label: string;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.modeButton, active && styles.activeModeButton]}
    >
      <Text
        style={[styles.modeButtonText, active && styles.activeModeButtonText]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function regularDiscountText(percent: number | null | undefined): string {
  return percent ? String(percent) : "";
}

/** The service asked for, or the only one a master has (nothing to choose). */
export function pickInitialService(
  services: readonly Service[],
  initialServiceId: string | null | undefined,
): Service | null {
  return (
    services.find((service) => service.id === initialServiceId) ??
    (services.length === 1 ? services[0] : null)
  );
}

function createInitialDraft(
  service: Service | null,
  date: string,
  startsAt?: string,
): ManualBookingDraft {
  return {
    customerId: null,
    date,
    discountPercent: "",
    email: "",
    masterNote: "",
    name: "",
    phone: "",
    lines: service ? [createBookingLine(service.id)] : [],
    startsAt: startsAt ?? "",
  };
}

function addDaysToDate(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function getRecurrenceCountThroughDate(
  startDate: string,
  endDate: string,
  intervalWeeks: number,
): number {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.min(
    24,
    Math.floor((end - start) / (intervalWeeks * 7 * 86400000)) + 1,
  );
}

function sameInstant(left: string, right: string): boolean {
  const leftTime = new Date(left).getTime();
  const rightTime = new Date(right).getTime();
  return Number.isFinite(leftTime) && leftTime === rightTime;
}

function validationMessage(
  error: ManualBookingValidationError | "customer",
  t: ManualBookingModalProps["t"],
): string {
  const keys: Record<ManualBookingValidationError | "customer", MessageKey> = {
    customer: "mobile.manualBookingChooseCustomer",
    date: "mobile.manualBookingDateInvalid",
    discount: "mobile.manualBookingDiscountInvalid",
    email: "mobile.manualBookingEmailInvalid",
    name: "mobile.manualBookingNameRequired",
    services: "mobile.manualBookingServicesRequired",
    serviceLimit: "mobile.manualBookingServiceLimitReached",
    slot: "mobile.manualBookingTimeRequired",
  };
  return t(keys[error]);
}

function serverErrorMessage(
  error: unknown,
  t: ManualBookingModalProps["t"],
): string {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("no longer available")) {
    return t("mobile.manualBookingConflict");
  }
  return t("common.error");
}

const styles = StyleSheet.create({
  activeModeButton: { backgroundColor: colors.action },
  activeModeButtonText: { color: colors.actionText },
  body: { flex: 1 },
  customerList: { gap: 8, marginTop: 8 },
  customerMode: {
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.control,
    flexDirection: "row",
    padding: 4,
  },
  customerSection: { gap: 4 },
  dateField: { marginTop: 20 },
  description: {
    ...typography.body,
    color: colors.secondaryText,
    marginBottom: 8,
  },
  error: { ...typography.caption, color: colors.danger, marginBottom: 10 },
  field: { gap: 6, marginTop: 16 },
  footerContent: { gap: 4 },
  form: { gap: 4, padding: 20, paddingBottom: 32 },
  helper: { ...typography.caption, color: colors.secondaryText },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.field,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    height: 48,
    paddingHorizontal: 16,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  inputError: { borderColor: colors.danger, borderWidth: 1 },
  label: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
  },
  modeButton: {
    alignItems: "center",
    borderRadius: radii.control,
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 8,
  },
  modeButtonText: {
    ...typography.caption,
    color: colors.primaryText,
    textAlign: "center",
  },
  multilineInput: {
    lineHeight: typography.body.lineHeight,
    borderRadius: radii.field,
    minHeight: 96,
    paddingTop: 14,
    textAlignVertical: "top",
  },
  optionCopy: { flex: 1, gap: 2 },
  optionList: { gap: 8, marginTop: 8 },
  optionRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.borderSubtle,
    borderRadius: radii.surface,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    padding: 14,
  },
  optionTitle: { ...typography.label, color: colors.primaryText },
  progress: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18,
    marginTop: 14,
  },
  progressDot: {
    alignItems: "center",
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.pill,
    height: 28,
    justifyContent: "center",
    width: 28,
  },
  progressDotActive: { backgroundColor: colors.selectedFill },
  progressItem: { alignItems: "center", flex: 1, gap: 6 },
  progressLabel: {
    ...typography.caption,
    color: colors.secondaryText,
    textAlign: "center",
  },
  progressNumber: {
    ...typography.caption,
    color: colors.secondaryText,
    fontWeight: "700",
  },
  progressNumberActive: { color: colors.actionText },
  recurrence: {
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.surface,
    gap: 10,
    marginTop: 16,
    padding: 12,
  },
  recurrenceDate: { ...typography.label, color: colors.primaryText },
  recurrencePreview: {
    backgroundColor: colors.surface,
    borderRadius: radii.surface,
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  recurrencePreviewCopy: { flex: 1, gap: 2 },
  recurrencePreviewRow: {
    alignItems: "center",
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 8,
    minHeight: 44,
    paddingBottom: 6,
  },
  recurrenceOptions: {
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    flexDirection: "row",
    gap: 4,
  },
  recurrenceToggle: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 44,
  },
  conflictText: { ...typography.caption, color: colors.danger },
  previewState: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    minHeight: 36,
  },
  skipDateButton: {
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  skipDateLabel: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: "700",
  },
  sectionTitle: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
    marginTop: 12,
  },
  segmentedControl: {
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.control,
    flexDirection: "row",
    gap: 4,
    marginTop: 8,
    padding: 4,
  },
  selectedMark: { color: colors.accent, fontSize: 18, fontWeight: "700" },
  selectedOptionRow: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  summary: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.surface,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 0,
    marginTop: 12,
    paddingHorizontal: 16,
  },
  summaryLabel: { ...typography.caption, color: colors.secondaryText },
  summaryRow: {
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  summaryValue: {
    ...typography.label,
    color: colors.primaryText,
    flex: 1,
    textAlign: "right",
  },
});
