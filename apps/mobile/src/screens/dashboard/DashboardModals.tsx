import type { Database } from "@schedule-app/api";
import type { SupportedLocale } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Linking } from "react-native";
import {
  AppointmentDetailsModal,
  type DurationsChangeResult,
} from "../../components/AppointmentDetailsModal";
import { BookingRequestsModal } from "../../components/BookingRequestsModal";
import { CustomerlessAppointmentModal } from "../../components/CustomerlessAppointmentModal";
import { EditAppointmentServicesModal } from "../../components/EditAppointmentServicesModal";
import { FreeSlotsModal } from "../../components/FreeSlotsModal";
import { ManualBookingModal } from "../../components/ManualBookingModal";
import { NewBookingNotice } from "../../components/NewBookingNotice";
import { RescheduleAppointmentModal } from "../../components/RescheduleAppointmentModal";
import { WaitingListMatchesModal } from "../../components/WaitingListMatchesModal";
import { WaitingListModal } from "../../components/WaitingListModal";
import type { DemoData } from "../../demo/types";
import { hasAppointmentStarted } from "../../features/appointments/appointmentActions";
import { isCustomerlessAppointment } from "../../features/appointments/customerlessAppointment";
import { deleteMasterAppointment } from "../../features/appointments/deleteAppointment";
import { loadAppointmentServiceLines } from "../../features/appointments/editAppointmentServices";
import {
  type AppointmentStatus,
  cancelMasterAppointmentSeriesFuture,
  listMasterFutureSeriesAppointments,
  type MasterAppointment,
  setMasterAppointmentNote,
  setMasterAppointmentStatus,
} from "../../features/appointments/manualBooking";
import { RescheduleConflictError } from "../../features/appointments/rescheduleAppointment";
import { setAppointmentDurations } from "../../features/appointments/visitDurations";
import { formatDateInTimeZone } from "../../features/availability/personalBlocks";
import type { useBookingRequests } from "../../features/bookingRequests/useBookingRequests";
import type { useCalendarData } from "../../features/calendar/useCalendarData";
import { buildCustomerPhoneUrl } from "../../features/customers/customerContact";
import type { CustomerProfile } from "../../features/customers/customerDirectory";
import { useCustomerPhone } from "../../features/customers/useCustomerPhone";
import {
  checkoutMasterAppointment,
  listMasterAppointmentPayments,
  type PaymentChange,
  type SelectablePaymentMethod,
  voidMasterAppointmentPayment,
} from "../../features/finance/appointmentPayments";
import type { VisitCheckout } from "../../features/finance/checkout";
import { setAppointmentsLocation } from "../../features/locations/workspaceLocations";
import { AppointmentEmailStatusPanel } from "../../features/notifications/AppointmentEmailStatusPanel";
import type { useWaitingList } from "../../features/waitingList/useWaitingList";
import {
  listMasterWaitingListMatches,
  type MasterWaitingListMatch,
  moveBookingRequestToWaitingList,
  setMasterWaitingListEntryStatus,
} from "../../features/waitingList/waitingList";
import { analytics, analyticsEvents } from "../../lib/analytics";
import type { Service, Workspace } from "../../types";
import type { Translate } from "./types";

/**
 * Commands the dashboard (tabs, push taps) uses to drive the modals. The modal
 * state lives inside DashboardModals, so opening or typing in a modal never
 * re-renders the dashboard tabs.
 */
export type DashboardModalsHandle = {
  readonly openAppointment: (appointment: MasterAppointment) => void;
  readonly openBookingRequests: () => void;
  readonly openFreeSlots: () => void;
  readonly openManualBooking: (options?: {
    readonly customer?: ManualBookingCustomer;
    readonly date?: string;
    readonly startsAt?: string;
  }) => void;
  readonly openNewBookingNotice: () => void;
  /** Opens reschedule with the time a booking was dropped on preselected. */
  readonly openReschedule: (
    appointment: MasterAppointment,
    startsAt: string,
  ) => void;
  readonly openWaitingList: () => void;
  /** Closes every sheet; returns whether any was open (iOS needs time to dismiss). */
  readonly closeAll: () => boolean;
};

export type ManualBookingCustomer = Pick<
  CustomerProfile,
  "email" | "name" | "phone"
> & {
  id: string | null;
};

type DashboardModalsProps = {
  readonly bookingRequests: ReturnType<typeof useBookingRequests>;
  readonly bookingServices: readonly Service[];
  readonly bookingUrl: string;
  readonly calendar: ReturnType<typeof useCalendarData>;
  readonly client: SupabaseClient<Database> | null;
  readonly demoData?: DemoData;
  readonly freeSlotsRefreshVersion: number;
  readonly locale: SupportedLocale;
  readonly onCustomerHistoryChanged: () => void;
  readonly onFeedback: (message: string) => void;
  readonly onFinanceChanged: () => void;
  readonly t: Translate;
  readonly waitingList: ReturnType<typeof useWaitingList>;
  readonly workspace: Workspace;
};

export const DashboardModals = forwardRef<
  DashboardModalsHandle,
  DashboardModalsProps
>(function DashboardModals(
  {
    bookingRequests,
    bookingServices,
    bookingUrl,
    calendar,
    client,
    demoData,
    freeSlotsRefreshVersion,
    locale,
    onCustomerHistoryChanged,
    onFeedback: setFeedback,
    onFinanceChanged: bumpFinance,
    t,
    waitingList,
    workspace,
  },
  ref,
) {
  const [isNewBookingNoticeVisible, setNewBookingNoticeVisible] =
    useState(false);
  const [isFreeSlotsVisible, setFreeSlotsVisible] = useState(false);
  const [isBookingRequestsVisible, setBookingRequestsVisible] = useState(false);
  const [isWaitingListVisible, setWaitingListVisible] = useState(false);
  const [waitingListMatchesVisible, setWaitingListMatchesVisible] =
    useState(false);
  const [waitingListMatches, setWaitingListMatches] = useState<
    MasterWaitingListMatch[]
  >([]);
  const [waitingListMatchesLoading, setWaitingListMatchesLoading] =
    useState(false);
  const [waitingListMatchesError, setWaitingListMatchesError] = useState(false);
  const [waitingListMatchTargetId, setWaitingListMatchTargetId] = useState<
    string | null
  >(null);
  const [selectedWaitingListMatch, setSelectedWaitingListMatch] =
    useState<MasterWaitingListMatch | null>(null);
  const [manualBookingServiceId, setManualBookingServiceId] = useState<
    string | null
  >(null);
  const [manualBookingCustomer, setManualBookingCustomer] = useState<
    | (Pick<CustomerProfile, "email" | "name" | "phone"> & {
        id: string | null;
      })
    | null
  >(null);
  const [pendingBooking, setPendingBooking] = useState<{
    date: string;
    serviceId: string;
    startsAt: string;
  } | null>(null);
  const [isManualBookingVisible, setManualBookingVisible] = useState(false);
  // iOS cannot present the booking modal while the matches modal is closing.
  const afterMatchesDismissed = useRef<(() => void) | null>(null);
  const [selectedAppointment, setSelectedAppointment] =
    useState<MasterAppointment | null>(null);
  // The details modal keeps its last appointment while it slides away, so a
  // close does not remount it; it remounts (fresh state) on every open.
  const [shownAppointment, setShownAppointment] =
    useState<MasterAppointment | null>(null);
  const [detailsOpenCount, setDetailsOpenCount] = useState(0);
  const [openedAppointmentId, setOpenedAppointmentId] = useState<string | null>(
    null,
  );
  const selectedAppointmentId = selectedAppointment?.id ?? null;
  if (selectedAppointmentId !== openedAppointmentId) {
    setOpenedAppointmentId(selectedAppointmentId);
    if (selectedAppointmentId) setDetailsOpenCount((count) => count + 1);
  }
  if (selectedAppointment && selectedAppointment !== shownAppointment) {
    setShownAppointment(selectedAppointment);
  }
  // iOS cannot present the matches modal while details or requests close.
  const afterDetailsDismissed = useRef<(() => void) | null>(null);
  const afterRequestsDismissed = useRef<(() => void) | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<MasterAppointment | null>(null);
  const [editTarget, setEditTarget] = useState<MasterAppointment | null>(null);
  const [customerlessTarget, setCustomerlessTarget] =
    useState<MasterAppointment | null>(null);
  const [rescheduleStartsAt, setRescheduleStartsAt] = useState<
    string | undefined
  >(undefined);
  const [manualBookingDate, setManualBookingDate] = useState<string | null>(
    null,
  );
  const [manualBookingStartAt, setManualBookingStartAt] = useState<
    string | null
  >(null);
  const [isUpdatingAppointment, setUpdatingAppointment] = useState(false);
  const [appointmentActionError, setAppointmentActionError] = useState(false);
  const [bookingRequestActionError, setBookingRequestActionError] =
    useState(false);
  const [savingRequestId, setSavingRequestId] = useState<string | null>(null);
  const customerPhone = useCustomerPhone({
    client,
    customerId: selectedAppointment?.customer_id ?? null,
    workspaceId: workspace.id,
  });
  const bumpCustomerHistory = onCustomerHistoryChanged;

  const openStateRef = useRef(false);
  openStateRef.current =
    isFreeSlotsVisible ||
    isWaitingListVisible ||
    waitingListMatchesVisible ||
    isManualBookingVisible ||
    isNewBookingNoticeVisible ||
    Boolean(selectedAppointment) ||
    Boolean(rescheduleTarget) ||
    Boolean(editTarget) ||
    Boolean(customerlessTarget);

  const openManualBooking = useCallback(
    (
      date?: string,
      startsAt?: string,
      serviceId?: string,
      customer?: ManualBookingCustomer,
    ) => {
      setManualBookingDate(date ?? null);
      setManualBookingStartAt(startsAt ?? null);
      setManualBookingServiceId(serviceId ?? null);
      if (customer) setManualBookingCustomer(customer);
      setManualBookingVisible(true);
    },
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      closeAll: () => {
        const hadOpenModal = openStateRef.current;
        setFreeSlotsVisible(false);
        setWaitingListVisible(false);
        setWaitingListMatchesVisible(false);
        setManualBookingVisible(false);
        setNewBookingNoticeVisible(false);
        setSelectedAppointment(null);
        setRescheduleTarget(null);
        setEditTarget(null);
        setCustomerlessTarget(null);
        return hadOpenModal;
      },
      openAppointment: (appointment) => {
        // No client, payment or status there: only the booking itself.
        if (isCustomerlessAppointment(appointment)) {
          setCustomerlessTarget(appointment);
        } else setSelectedAppointment(appointment);
      },
      openBookingRequests: () => {
        setBookingRequestActionError(false);
        setBookingRequestsVisible(true);
      },
      openFreeSlots: () => setFreeSlotsVisible(true),
      openManualBooking: (options) =>
        openManualBooking(
          options?.date,
          options?.startsAt,
          undefined,
          options?.customer,
        ),
      openNewBookingNotice: () => setNewBookingNoticeVisible(true),
      openReschedule: (appointment, startsAt) => {
        setRescheduleStartsAt(startsAt);
        setRescheduleTarget(appointment);
      },
      openWaitingList: () => setWaitingListVisible(true),
    }),
    [openManualBooking],
  );

  async function updateAppointmentStatus(status: AppointmentStatus) {
    if (!client || !selectedAppointment) return;

    setUpdatingAppointment(true);
    setAppointmentActionError(false);
    try {
      await setMasterAppointmentStatus(client, selectedAppointment.id, status);
      bumpFinance();
      await Promise.all([calendar.reload(), bookingRequests.reload()]);
      if (
        status === "cancelled_by_master" ||
        status === "cancelled_by_customer"
      ) {
        // A finished visit frees no time worth offering to anyone.
        if (hasAppointmentStarted(selectedAppointment.starts_at, new Date())) {
          setFeedback(t("mobile.appointmentStatusUpdated"));
        } else {
          afterDetailsDismissed.current = prepareWaitingListMatches(
            selectedAppointment.id,
            t("mobile.appointmentStatusUpdated"),
          );
        }
        bumpCustomerHistory();
        setSelectedAppointment(null);
      } else {
        setSelectedAppointment(null);
        setFeedback(t("mobile.appointmentStatusUpdated"));
      }
    } catch {
      setAppointmentActionError(true);
    } finally {
      setUpdatingAppointment(false);
    }
  }

  async function finishCustomerlessChange(feedback: string) {
    setCustomerlessTarget(null);
    await calendar.reload();
    setFeedback(feedback);
  }

  async function deleteAppointment() {
    if (!client || !selectedAppointment) return;

    setUpdatingAppointment(true);
    setAppointmentActionError(false);
    try {
      await deleteMasterAppointment(
        client,
        workspace.id,
        selectedAppointment.id,
      );
      bumpFinance();
      bumpCustomerHistory();
      await Promise.all([calendar.reload(), bookingRequests.reload()]);
      setSelectedAppointment(null);
      setFeedback(t("mobile.bookingDeleted"));
    } catch {
      setAppointmentActionError(true);
    } finally {
      setUpdatingAppointment(false);
    }
  }

  async function finishEdit() {
    setEditTarget(null);
    setSelectedAppointment(null);
    bumpFinance();
    await Promise.all([calendar.reload(), bookingRequests.reload()]);
    setFeedback(t("mobile.editBookingSaved"));
  }

  async function finishReschedule() {
    analytics.track(analyticsEvents.appointmentRescheduled);
    setRescheduleTarget(null);
    setRescheduleStartsAt(undefined);
    setSelectedAppointment(null);
    bumpFinance();
    await Promise.all([calendar.reload(), bookingRequests.reload()]);
    setFeedback(t("mobile.bookingRescheduled"));
  }

  // After a cancellation the freed time is offered to the waiting list, but
  // only when someone matches: an empty "no matches" screen is one more thing
  // to close (pilot feedback 13.12, item 1). The lookup starts right away so
  // it is usually done by the time the previous screen has closed.
  function prepareWaitingListMatches(
    cancelledAppointmentId: string,
    noMatchesFeedback: string,
  ): () => void {
    const pending = client
      ? listMasterWaitingListMatches(
          client,
          workspace.id,
          cancelledAppointmentId,
        ).catch(() => null)
      : Promise.resolve(null);
    return () =>
      void pending.then((matches) => {
        if (!matches || matches.length === 0) {
          setFeedback(noMatchesFeedback);
          return;
        }
        setWaitingListMatchTargetId(cancelledAppointmentId);
        setWaitingListMatches(matches);
        setWaitingListMatchesError(false);
        setWaitingListMatchesLoading(false);
        setWaitingListMatchesVisible(true);
      });
  }

  async function loadWaitingListMatches(cancelledAppointmentId: string) {
    if (!client) return;
    setWaitingListMatchTargetId(cancelledAppointmentId);
    setWaitingListMatchesLoading(true);
    setWaitingListMatchesError(false);
    setWaitingListMatchesVisible(true);
    try {
      setWaitingListMatches(
        await listMasterWaitingListMatches(
          client,
          workspace.id,
          cancelledAppointmentId,
        ),
      );
    } catch {
      setWaitingListMatchesError(true);
      setWaitingListMatches([]);
    } finally {
      setWaitingListMatchesLoading(false);
    }
  }

  async function respondToBookingRequest(
    appointmentId: string,
    status: AppointmentStatus,
  ): Promise<boolean> {
    if (!client) return false;
    setSavingRequestId(appointmentId);
    setBookingRequestActionError(false);
    try {
      const result = await setMasterAppointmentStatus(
        client,
        appointmentId,
        status,
      );
      bumpFinance();
      const remainingRequests = bookingRequests.requests.filter(
        (request) => request.id !== appointmentId,
      ).length;
      await Promise.all([calendar.reload(), bookingRequests.reload()]);
      const feedbackMessage =
        result.notificationStatus === "not_configured"
          ? t("mobile.bookingRequestEmailNotConfigured")
          : t(
              status === "confirmed"
                ? "mobile.bookingRequestConfirmed"
                : "mobile.bookingRequestDeclined",
            );
      const declined =
        status === "cancelled_by_master" || status === "cancelled_by_customer";
      if (declined) {
        // The list closes so the waiting list can be offered the freed time;
        // with no matches only the confirmation toast is shown.
        afterRequestsDismissed.current = prepareWaitingListMatches(
          appointmentId,
          feedbackMessage,
        );
        setBookingRequestsVisible(false);
      } else {
        // Nothing left to decide: close the list instead of leaving the
        // master on an empty screen.
        if (remainingRequests === 0) setBookingRequestsVisible(false);
        setFeedback(feedbackMessage);
      }
      return true;
    } catch {
      setBookingRequestActionError(true);
      await bookingRequests.reload();
      return false;
    } finally {
      setSavingRequestId(null);
    }
  }

  async function moveBookingRequestIntoWaitingList(
    appointmentId: string,
  ): Promise<boolean> {
    if (!client) return false;
    setSavingRequestId(appointmentId);
    setBookingRequestActionError(false);
    try {
      await moveBookingRequestToWaitingList(
        client,
        workspace.id,
        appointmentId,
      );
      await Promise.all([bookingRequests.reload(), waitingList.reload()]);
      setFeedback(t("mobile.bookingRequestMovedToWaitingList"));
      return true;
    } catch {
      setBookingRequestActionError(true);
      await bookingRequests.reload();
      return false;
    } finally {
      setSavingRequestId(null);
    }
  }

  const loadAppointmentPayments = useCallback(async () => {
    if (!client || !selectedAppointmentId) return [];
    return listMasterAppointmentPayments(client, selectedAppointmentId);
  }, [client, selectedAppointmentId]);

  // The details stay open so the master sees the payment in the list; the
  // calendar and finance totals refresh behind it.
  function applyPaymentChange(
    appointmentId: string,
    change: PaymentChange,
    status?: AppointmentStatus,
  ) {
    setSelectedAppointment((current) =>
      current && current.id === appointmentId
        ? {
            ...current,
            discount_percent: change.discountPercent,
            list_price_amount: change.listPriceAmount,
            paid_amount: change.paidAmount,
            price_amount: change.priceAmount,
            service_name: change.serviceName,
            status: status ?? current.status,
          }
        : current,
    );
    bumpFinance();
    void calendar.reload();
  }

  async function settleAppointment(
    checkout: VisitCheckout,
    method: SelectablePaymentMethod | null,
  ): Promise<PaymentChange | null> {
    if (!client || !selectedAppointment) return null;
    try {
      const change = await checkoutMasterAppointment(
        client,
        selectedAppointment.id,
        checkout,
        method,
      );
      // Settling also completes the visit.
      applyPaymentChange(selectedAppointment.id, change, "completed");
      return change;
    } catch {
      return null;
    }
  }

  async function voidAppointmentPayment(
    paymentId: string,
  ): Promise<PaymentChange | null> {
    if (!client || !selectedAppointment) return null;
    try {
      const change = await voidMasterAppointmentPayment(client, paymentId);
      applyPaymentChange(selectedAppointment.id, change);
      return change;
    } catch {
      return null;
    }
  }

  async function saveAppointmentNote(note: string): Promise<boolean> {
    if (!client || !selectedAppointment) return false;
    setUpdatingAppointment(true);
    try {
      const masterNote = await setMasterAppointmentNote(
        client,
        workspace.id,
        selectedAppointment.id,
        note,
      );
      setSelectedAppointment({
        ...selectedAppointment,
        master_note: masterNote,
      });
      bumpCustomerHistory();
      // The note is saved; refreshing the calendar (a whole month window when
      // the month view is open) must not hold the "Note saved" confirmation.
      void calendar.reload();
      return true;
    } catch {
      return false;
    } finally {
      setUpdatingAppointment(false);
    }
  }

  async function saveAppointmentDurations(
    durations: readonly number[],
    allowOverlap: boolean,
  ): Promise<DurationsChangeResult> {
    if (!client || !selectedAppointment) return "failed";
    const targetId = selectedAppointment.id;
    try {
      const change = await setAppointmentDurations(
        client,
        workspace.id,
        targetId,
        durations,
        { allowOverlap },
      );
      setSelectedAppointment((current) =>
        current?.id === targetId
          ? {
              ...current,
              duration_minutes: change.durationMinutes,
              ends_at: change.endsAt,
            }
          : current,
      );
      bumpFinance();
      void calendar.reload();
      return "saved";
    } catch (error) {
      return error instanceof RescheduleConflictError ? "conflict" : "failed";
    }
  }

  async function saveAppointmentLocation(
    locationId: string | null,
  ): Promise<boolean> {
    if (!client || !selectedAppointment) return false;
    const target = selectedAppointment;
    // Show the choice at once; the calendar picks it up on reload.
    setSelectedAppointment({ ...target, location_id: locationId });
    try {
      await setAppointmentsLocation(
        client,
        workspace.id,
        [target.id],
        locationId,
      );
      void calendar.reload();
      return true;
    } catch {
      setSelectedAppointment((current) =>
        current?.id === target.id
          ? { ...current, location_id: target.location_id ?? null }
          : current,
      );
      return false;
    }
  }

  async function cancelFutureSeriesAppointments(): Promise<boolean> {
    if (!client || !selectedAppointment?.appointment_series_id) return false;
    setUpdatingAppointment(true);
    try {
      const cancelledCount = await cancelMasterAppointmentSeriesFuture(
        client,
        workspace.id,
        selectedAppointment.id,
      );
      await calendar.reload();
      setSelectedAppointment(null);
      setFeedback(`${t("mobile.recurringCancelled")} (${cancelledCount})`);
      return true;
    } catch {
      return false;
    } finally {
      setUpdatingAppointment(false);
    }
  }

  async function loadFutureSeriesAppointments() {
    if (!client || !selectedAppointment) return [];
    return listMasterFutureSeriesAppointments(
      client,
      workspace.id,
      selectedAppointment.id,
    );
  }

  async function openCustomerPhoneAction(action: "call" | "sms") {
    const url = customerPhone.phone
      ? buildCustomerPhoneUrl(customerPhone.phone, action)
      : null;
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      setFeedback(t("mobile.customerContactActionFailed"));
    }
  }

  // Runs after the free-slots modal is fully gone: iOS cannot present the
  // booking modal while another modal is still being dismissed.
  function openPendingBooking() {
    if (!pendingBooking) return;
    setManualBookingDate(pendingBooking.date);
    setManualBookingStartAt(pendingBooking.startsAt);
    setManualBookingServiceId(pendingBooking.serviceId);
    setManualBookingVisible(true);
    setPendingBooking(null);
  }
  return (
    <>
      <NewBookingNotice
        closeLabel={t("mobile.newBookingNoticeClose")}
        description={t("mobile.newBookingNoticeDescription")}
        onClose={() => setNewBookingNoticeVisible(false)}
        title={t("mobile.newBookingNoticeTitle")}
        visible={isNewBookingNoticeVisible}
      />
      <FreeSlotsModal
        bookingUrl={bookingUrl}
        client={client}
        demoData={demoData}
        refreshVersion={freeSlotsRefreshVersion}
        initialDate={calendar.selectedDate}
        locale={locale}
        onBook={(serviceId, date, startsAt) => {
          setFreeSlotsVisible(false);
          if (client) setPendingBooking({ date, serviceId, startsAt });
          else setNewBookingNoticeVisible(true);
        }}
        onClose={() => setFreeSlotsVisible(false)}
        onDismissed={openPendingBooking}
        services={bookingServices}
        t={t}
        visible={isFreeSlotsVisible}
        workspace={workspace}
      />
      {client ? (
        <ManualBookingModal
          client={client}
          initialDate={
            manualBookingDate ??
            formatDateInTimeZone(new Date(), workspace.timezone)
          }
          initialStartsAt={manualBookingStartAt ?? undefined}
          shownDate={manualBookingDate ?? calendar.selectedDate}
          initialServiceId={manualBookingServiceId ?? undefined}
          initialCustomer={manualBookingCustomer ?? undefined}
          locale={locale}
          onClose={() => {
            setManualBookingVisible(false);
            setManualBookingDate(null);
            setManualBookingStartAt(null);
            setManualBookingServiceId(null);
            setManualBookingCustomer(null);
            setSelectedWaitingListMatch(null);
          }}
          onCreated={async (appointmentId) => {
            bumpFinance();
            await calendar.reload();
            let waitlistStatusSaved = true;
            if (selectedWaitingListMatch) {
              try {
                await setMasterWaitingListEntryStatus(
                  client,
                  workspace.id,
                  selectedWaitingListMatch.id,
                  "booked",
                  appointmentId,
                );
                await waitingList.reload();
              } catch {
                waitlistStatusSaved = false;
              }
              setSelectedWaitingListMatch(null);
            }
            setFeedback(
              waitlistStatusSaved
                ? t("mobile.manualBookingCreated")
                : t("mobile.waitingListBookingPartialFailure"),
            );
            analytics.track(analyticsEvents.appointmentCreated, {
              source: "master_created",
            });
          }}
          onDayOpened={() => void calendar.reload()}
          services={bookingServices}
          t={t}
          visible={isManualBookingVisible}
          workspace={workspace}
        />
      ) : null}
      {client && editTarget ? (
        <EditAppointmentServicesModal
          appointment={editTarget}
          client={client}
          key={editTarget.id}
          locale={locale}
          onClose={() => setEditTarget(null)}
          onSaved={finishEdit}
          services={bookingServices}
          t={t}
          visible
          workspaceId={workspace.id}
        />
      ) : null}
      {client && customerlessTarget ? (
        <CustomerlessAppointmentModal
          appointment={customerlessTarget}
          client={client}
          key={customerlessTarget.id}
          locale={locale}
          onClose={() => setCustomerlessTarget(null)}
          onDeleted={() =>
            finishCustomerlessChange(t("mobile.customerlessDeleted"))
          }
          onSaved={() => finishCustomerlessChange(t("mobile.editBookingSaved"))}
          t={t}
          timezone={workspace.timezone}
          workspaceId={workspace.id}
        />
      ) : null}
      {client && rescheduleTarget ? (
        <RescheduleAppointmentModal
          appointment={rescheduleTarget}
          client={client}
          initialStartsAt={rescheduleStartsAt}
          key={`${rescheduleTarget.id}:${rescheduleStartsAt ?? ""}`}
          locale={locale}
          onClose={() => {
            setRescheduleTarget(null);
            setRescheduleStartsAt(undefined);
          }}
          onRescheduled={finishReschedule}
          t={t}
          timezone={workspace.timezone}
          visible
          workspaceId={workspace.id}
        />
      ) : null}
      <AppointmentDetailsModal
        emailStatus={
          client && selectedAppointment ? (
            <AppointmentEmailStatusPanel
              key={`${selectedAppointment.id}:${selectedAppointment.status}`}
              client={client}
              workspaceId={workspace.id}
              appointmentId={selectedAppointment.id}
              t={t}
            />
          ) : undefined
        }
        key={detailsOpenCount}
        appointment={selectedAppointment ?? shownAppointment}
        error={appointmentActionError ? t("mobile.statusUpdateFailed") : null}
        isSaving={isUpdatingAppointment}
        locale={locale}
        onClose={() => {
          if (!isUpdatingAppointment) {
            setSelectedAppointment(null);
            setAppointmentActionError(false);
          }
        }}
        onDismissed={() => {
          const next = afterDetailsDismissed.current;
          afterDetailsDismissed.current = null;
          next?.();
        }}
        onStatusChange={updateAppointmentStatus}
        onLoadPayments={client ? loadAppointmentPayments : undefined}
        onSettle={settleAppointment}
        services={bookingServices}
        onPaymentVoid={voidAppointmentPayment}
        onLoadServiceLines={
          client && selectedAppointment
            ? () =>
                loadAppointmentServiceLines(
                  client,
                  workspace.id,
                  selectedAppointment.id,
                )
            : undefined
        }
        onDurationsChange={client ? saveAppointmentDurations : undefined}
        onNoteSave={saveAppointmentNote}
        onLocationChange={client ? saveAppointmentLocation : undefined}
        onCancelFutureSeries={cancelFutureSeriesAppointments}
        onLoadFutureSeriesAppointments={loadFutureSeriesAppointments}
        onEdit={
          client && selectedAppointment
            ? () => {
                // Same hand-over as reschedule: iOS shows the editor only
                // after the details sheet is gone.
                const target = selectedAppointment;
                afterDetailsDismissed.current = () => setEditTarget(target);
                setSelectedAppointment(null);
                setAppointmentActionError(false);
              }
            : undefined
        }
        onDelete={client ? deleteAppointment : undefined}
        onReschedule={
          client && selectedAppointment
            ? () => {
                // iOS cannot present the reschedule screen while the details
                // sheet is still up: close it first, then open the screen
                // once it is gone (pilot feedback 14.12: nothing happened).
                const target = selectedAppointment;
                afterDetailsDismissed.current = () => {
                  setRescheduleStartsAt(undefined);
                  setRescheduleTarget(target);
                };
                setSelectedAppointment(null);
                setAppointmentActionError(false);
              }
            : undefined
        }
        customerPhone={customerPhone.phone}
        customerContactLoading={customerPhone.isLoading}
        customerContactError={customerPhone.error}
        onRetryCustomerContact={customerPhone.retry}
        onCallCustomer={() => void openCustomerPhoneAction("call")}
        onTextCustomer={() => void openCustomerPhoneAction("sms")}
        t={t}
        timezone={workspace.timezone}
        visible={Boolean(selectedAppointment)}
      />
      <BookingRequestsModal
        actionError={
          bookingRequestActionError
            ? t("mobile.bookingRequestActionFailed")
            : null
        }
        error={bookingRequests.error}
        isLoading={bookingRequests.isLoading}
        locale={locale}
        onClose={() => setBookingRequestsVisible(false)}
        onDismissed={() => {
          const next = afterRequestsDismissed.current;
          afterRequestsDismissed.current = null;
          next?.();
        }}
        onMoveToWaitingList={moveBookingRequestIntoWaitingList}
        onRespond={respondToBookingRequest}
        onRetry={() => void bookingRequests.reload()}
        requests={bookingRequests.requests}
        savingRequestId={savingRequestId}
        t={t}
        timezone={workspace.timezone}
        visible={isBookingRequestsVisible}
      />
      {client ? (
        <WaitingListModal
          client={client}
          defaultDate={formatDateInTimeZone(new Date(), workspace.timezone)}
          entries={waitingList.entries}
          error={waitingList.error}
          hasData={waitingList.hasData}
          isLoading={waitingList.isLoading}
          locale={locale}
          onClose={() => setWaitingListVisible(false)}
          onReload={() => void waitingList.reload()}
          onSaved={waitingList.reload}
          services={bookingServices}
          t={t}
          visible={isWaitingListVisible}
          workspaceId={workspace.id}
        />
      ) : null}
      <WaitingListMatchesModal
        error={waitingListMatchesError}
        isLoading={waitingListMatchesLoading}
        locale={locale}
        matches={waitingListMatches}
        onBook={(match) => {
          setSelectedWaitingListMatch(match);
          setManualBookingCustomer({
            email: match.customer_email,
            id: match.customer_id,
            name: match.customer_name,
            phone: match.customer_phone,
          });
          afterMatchesDismissed.current = () =>
            openManualBooking(
              match.desired_date,
              match.starts_at,
              match.service_id,
            );
          setWaitingListMatchesVisible(false);
        }}
        onClose={() => setWaitingListMatchesVisible(false)}
        onDismissed={() => {
          const next = afterMatchesDismissed.current;
          afterMatchesDismissed.current = null;
          next?.();
        }}
        onRetry={() =>
          waitingListMatchTargetId
            ? void loadWaitingListMatches(waitingListMatchTargetId)
            : undefined
        }
        saving={isUpdatingAppointment}
        t={t}
        timezone={workspace.timezone}
        visible={waitingListMatchesVisible}
      />
    </>
  );
});
