"use client";

import { analyticsEvents } from "@schedule-app/analytics";
import {
  createSupabaseClient,
  type PublicBookingContext,
  type PublicBookingResult,
  parsePublicBookingContext,
} from "@schedule-app/api";
import {
  createTranslator,
  detectLocale,
  fallbackLocale,
  formatCurrency,
  formatDate,
  formatDuration,
  formatTime,
  getIntlLocale,
  localeLabels,
  type MessageKey,
  type SupportedLocale,
  supportedLocales,
} from "@schedule-app/i18n";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { analytics } from "../lib/analytics";
import {
  AVAILABILITY_WINDOW_DAYS,
  type DayAvailability,
  findFirstAvailableDay,
  findNextAvailableDay,
  parseAvailableDays,
} from "../utils/availableDays";
import {
  type BookingStep,
  bookingSteps,
  getInitials,
  groupSlotsByDayPart,
  isBookingStep,
} from "../utils/bookingFlow";
import {
  getFollowingBookableDate,
  getHourInTimeZone,
  getNextBookableDate,
  getTimeZoneName,
  getTodayInTimeZone,
  getUpcomingDates,
  isDifferentTimeZone,
  parseDateInput,
} from "../utils/dates";
import { isValidBookingEmail } from "../utils/emailValidation";
import { isValidBookingPhone } from "../utils/phoneValidation";
import {
  getInitialServiceSelection,
  getLocalizedServiceContent,
  getServiceSelectionSummary,
} from "../utils/serviceSelection";
import { BookingDateStrip } from "./BookingDateStrip";
import { BookingActionBar } from "./booking/BookingActionBar";
import { BookingConfirmation } from "./booking/BookingConfirmation";
import { BookingStepHeader } from "./booking/BookingStepHeader";
import { type ContactField, ContactInput } from "./booking/ContactInput";
import { SelectedServicesSummary } from "./booking/SelectedServicesSummary";
import { CustomerAppointmentPage } from "./CustomerAppointmentPage";
import {
  PublicCancellationPolicy,
  PublicProfileHeader,
} from "./PublicProfileDetails";
import { PublicServicePicker } from "./PublicServicePicker";

const localeStorageKey = "schedule-app-locale";
const stepSearchParam = "step";
const demoWorkspaceId = "00000000-0000-0000-0000-000000000001";
const demoServiceId = "00000000-0000-0000-0000-000000000002";

type Slot = { startsAt: string; endsAt: string };
type ContactErrors = Partial<Record<ContactField, MessageKey>>;

/**
 * Booking emails (confirmations, decisions) are not sent during the pilot.
 * Until they are, the page must not promise an email confirmation.
 */
const bookingEmailsEnabled =
  process.env.NEXT_PUBLIC_BOOKING_EMAILS_ENABLED === "true";

function getContactErrors(contact: {
  readonly email: string;
  readonly name: string;
  readonly phone: string;
}): ContactErrors {
  const errors: ContactErrors = {};
  if (!contact.name.trim()) errors.name = "booking.nameRequired";
  if (!contact.phone.trim()) errors.phone = "booking.phoneRequired";
  else if (!isValidBookingPhone(contact.phone))
    errors.phone = "booking.phoneInvalid";
  // Email is optional while booking emails are not sent: the phone is the
  // master's way to reach the customer.
  if (!contact.email.trim()) {
    if (bookingEmailsEnabled) errors.email = "booking.emailRequired";
  } else if (!isValidBookingEmail(contact.email))
    errors.email = "booking.emailInvalid";
  return errors;
}

const demoContext: PublicBookingContext = {
  workspace: {
    id: demoWorkspaceId,
    name: "Demo Studio",
    slug: "demo-studio",
    timezone: "Europe/Prague",
    about: null,
    address: null,
    cancellationPolicy: null,
    instagram: null,
  },
  services: [
    {
      id: demoServiceId,
      name: "Demo manicure",
      description: "Careful manicure with a clean, polished finish.",
      category: "Manicure",
      translations: {},
      durationMinutes: 60,
      priceAmount: 700,
      currency: "CZK",
    },
  ],
};

function getDemoSlots(date: string): Slot[] {
  const day = new Date(`${date}T00:00:00`);
  if (Number.isNaN(day.getTime()) || day.getDay() === 0 || day.getDay() === 6) {
    return [];
  }

  return ["09:30", "11:00", "13:00", "15:30"].map((time) => {
    const start = new Date(`${date}T${time}:00+02:00`);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    return { startsAt: start.toISOString(), endsAt: end.toISOString() };
  });
}

function isConfiguredSupabase() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("your-project"),
  );
}

function isDemoBookingPage() {
  return (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("demo") === "1"
  );
}

type BookingPageProps = {
  /** Server-loaded context; when absent the page loads it in the browser. */
  readonly initialContext?: PublicBookingContext;
  /** Booking slug from the route (`/<slug>`); the legacy `?slug=` still works. */
  readonly slug?: string;
  /**
   * Locale the server rendered with (from Accept-Language). The client starts
   * with the same one so hydration matches, then applies a saved choice.
   */
  readonly initialLocale?: SupportedLocale;
};

export function BookingPage({
  initialContext,
  initialLocale,
  slug: routeSlug,
}: BookingPageProps) {
  const [locale, setLocale] = useState<SupportedLocale>(
    initialLocale ?? fallbackLocale,
  );
  const t = useMemo(() => createTranslator(locale), [locale]);
  const [context, setContext] = useState<PublicBookingContext | null>(
    initialContext ?? null,
  );
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(
    initialContext ? getInitialServiceSelection(initialContext.services) : [],
  );
  const [isLoadingContext, setIsLoadingContext] = useState(!initialContext);
  const [contextLoadError, setContextLoadError] = useState(false);
  const [managementToken, setManagementToken] = useState<string | null>(null);
  const [date, setDate] = useState(() =>
    getNextBookableDate(new Date(), initialContext?.workspace.timezone),
  );
  const [slots, setSlots] = useState<Slot[]>([]);
  const [availableDays, setAvailableDays] = useState<DayAvailability[] | null>(
    null,
  );
  /** True once the customer picked a date; until then we may jump ahead. */
  const dateChosenByCustomer = useRef(false);
  /** A start time to select once the slots of its day have loaded. */
  const pendingSlotStart = useRef<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contactErrors, setContactErrors] = useState<ContactErrors>({});
  const clearContactError = (field: ContactField) =>
    setContactErrors((current) => ({ ...current, [field]: undefined }));
  const contactInputs = useRef<
    Partial<Record<ContactField, HTMLInputElement | null>>
  >({});
  const [requestedStep, setRequestedStep] = useState<BookingStep>("services");
  const [isSelectionOpen, setIsSelectionOpen] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<PublicBookingResult | null>(
    null,
  );
  const bookingRequestKey = useRef<string | null>(null);
  /** Days and times are shown in the salon's time zone, not the device's. */
  const timeZone = context?.workspace.timezone;
  const timeFormat: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  };
  const [showTimeZoneNotice, setShowTimeZoneNotice] = useState(false);
  useEffect(() => {
    // Only the browser knows the device zone, so decide after hydration.
    setShowTimeZoneNotice(Boolean(timeZone && isDifferentTimeZone(timeZone)));
  }, [timeZone]);
  const demoMode = isDemoBookingPage();
  const supabase = useMemo(() => {
    if (demoMode) return null;
    if (!isConfiguredSupabase()) return null;
    return createSupabaseClient({
      url: process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      publishableKey: process.env
        .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string,
    });
  }, [demoMode]);
  const selectedServices = selectedServiceIds
    .map((id) => context?.services.find((service) => service.id === id))
    .filter((service) => service !== undefined);
  // A step is reachable only when the earlier steps are complete, for
  // example after a browser "forward" into a booking that was reset.
  const totals = getServiceSelectionSummary(selectedServices);
  // An add-on of 0 minutes has no start times without a service that takes time.
  const canChooseTime = totals.durationMinutes > 0;
  const step: BookingStep =
    requestedStep !== "services" && !canChooseTime
      ? "services"
      : requestedStep === "details" && !selectedSlot
        ? "time"
        : requestedStep;
  const selectedDateLabel = formatDate(parseDateInput(date), locale, {
    day: "numeric",
    month: "long",
    weekday: "long",
  });
  const availabilityForSelectedDate = t(
    "booking.availableTimesForDate",
  ).replace("{date}", selectedDateLabel);
  const noSlotsForSelectedDate = t("booking.noSlotsForDate").replace(
    "{date}",
    selectedDateLabel,
  );

  useEffect(() => {
    // Steps live in the URL (`?step=time`) so the phone's back gesture moves
    // one step back. A reload starts over, so a stale step is dropped.
    const url = new URL(window.location.href);
    if (url.searchParams.has(stepSearchParam)) {
      url.searchParams.delete(stepSearchParam);
      window.history.replaceState(
        null,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
    const syncStep = () => {
      const value = new URLSearchParams(window.location.search).get(
        stepSearchParam,
      );
      setRequestedStep(isBookingStep(value) ? value : "services");
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", syncStep);
    return () => window.removeEventListener("popstate", syncStep);
  }, []);

  useEffect(() => {
    if (hasManagementTokenInLocation()) return;
    void analytics.init();
    analytics.track(analyticsEvents.bookingPageViewed);
  }, []);

  useEffect(() => {
    const storedLocale = window.localStorage.getItem(localeStorageKey);
    if (storedLocale) {
      setLocale(detectLocale(storedLocale));
    } else if (!initialLocale) {
      setLocale(detectLocale());
    }
  }, [initialLocale]);

  useEffect(() => {
    window.localStorage.setItem(localeStorageKey, locale);
    document.documentElement.lang = locale === "cz" ? "cs" : locale;
  }, [locale]);

  useEffect(() => {
    let cancelled = false;
    async function loadContext() {
      // The server already rendered this master's page; nothing to fetch
      // unless a demo or customer-management link takes over.
      if (
        initialContext &&
        !isDemoBookingPage() &&
        !getManagementTokenFromLocation()
      ) {
        return;
      }
      setIsLoadingContext(true);
      setContextLoadError(false);

      if (isDemoBookingPage()) {
        setContext(demoContext);
        setSelectedServiceIds([demoServiceId]);
        setIsLoadingContext(false);
        return;
      }

      const slug = (
        routeSlug ?? new URLSearchParams(window.location.search).get("slug")
      )?.trim();
      const token = getManagementTokenFromLocation();
      if (token) {
        setManagementToken(token);
        setContext(null);
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
        setIsLoadingContext(false);
        return;
      }
      if (!slug || !supabase) {
        setContext(null);
        setContextLoadError(true);
        setIsLoadingContext(false);
        return;
      }

      try {
        const { data, error: contextError } = await supabase.rpc(
          "get_public_booking_context",
          { p_slug: slug },
        );
        if (contextError || !data)
          throw new Error("Booking context unavailable");

        const parsed = parsePublicBookingContext(data);
        if (cancelled) return;
        setContext(parsed);
        setSelectedServiceIds(getInitialServiceSelection(parsed.services));
      } catch {
        if (!cancelled) {
          setContext(null);
          setContextLoadError(true);
        }
      } finally {
        if (!cancelled) setIsLoadingContext(false);
      }
    }
    void loadContext();
    return () => {
      cancelled = true;
    };
  }, [initialContext, routeSlug, supabase]);

  useEffect(() => {
    let cancelled = false;
    async function loadSlots() {
      setSelectedSlot(null);
      setSlots([]);
      setError(null);
      setIsLoadingSlots(true);
      if (isDemoBookingPage()) {
        showSlots(getDemoSlots(date));
        return;
      }
      if (selectedServiceIds.length === 0) {
        setSlots([]);
        setIsLoadingSlots(false);
        return;
      }
      if (!supabase) {
        setSlots([]);
        setIsLoadingSlots(false);
        return;
      }
      const slug =
        routeSlug ?? new URLSearchParams(window.location.search).get("slug");
      if (!slug) {
        setSlots([]);
        setError(t("booking.unavailable"));
        setIsLoadingSlots(false);
        return;
      }
      const { data, error: slotsError } = await supabase.rpc(
        "get_public_available_slots_for_services",
        {
          p_date: date,
          p_service_ids: selectedServiceIds,
          p_slug: slug,
        },
      );
      if (cancelled) return;
      if (slotsError) {
        setError(t("booking.availabilityFailed"));
        setSlots([]);
        setIsLoadingSlots(false);
        return;
      }
      showSlots(
        (data ?? []).map((slot) => ({
          startsAt: slot.starts_at,
          endsAt: slot.ends_at,
        })),
      );
    }
    function showSlots(nextSlots: Slot[]) {
      setSlots(nextSlots);
      const pending = pendingSlotStart.current;
      pendingSlotStart.current = null;
      const match = pending
        ? nextSlots.find(
            (slot) =>
              new Date(slot.startsAt).getTime() === new Date(pending).getTime(),
          )
        : undefined;
      if (match) setSelectedSlot(match);
      setIsLoadingSlots(false);
    }
    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, [date, routeSlug, selectedServiceIds, supabase, t]);

  // Which days of the next three weeks have free time for this selection.
  // Without it (older backend, network error) the page works as before.
  useEffect(() => {
    let cancelled = false;
    setAvailableDays(null);
    if (selectedServiceIds.length === 0) return;
    const from = getUpcomingDates(1, new Date(), timeZone)[0] as string;
    async function loadDays() {
      if (isDemoBookingPage()) {
        setAvailableDays(
          getUpcomingDates(AVAILABILITY_WINDOW_DAYS, new Date(), timeZone).map(
            (day) => {
              const daySlots = getDemoSlots(day);
              return {
                date: day,
                slotCount: daySlots.length,
                firstStartsAt: daySlots[0]?.startsAt ?? null,
              };
            },
          ),
        );
        return;
      }
      const slug =
        routeSlug ?? new URLSearchParams(window.location.search).get("slug");
      if (!supabase || !slug) return;
      const { data, error: daysError } = await supabase.rpc(
        "get_public_available_days",
        {
          p_days: AVAILABILITY_WINDOW_DAYS,
          p_from: from,
          p_service_ids: selectedServiceIds,
          p_slug: slug,
        },
      );
      if (cancelled || daysError) return;
      setAvailableDays(parseAvailableDays(data));
    }
    void loadDays();
    return () => {
      cancelled = true;
    };
  }, [routeSlug, selectedServiceIds, supabase, timeZone]);

  // Until the customer picks a date, open the first day with free time.
  useEffect(() => {
    if (!availableDays || dateChosenByCustomer.current) return;
    const first = findFirstAvailableDay(availableDays);
    if (first && first.date !== date) setDate(first.date);
  }, [availableDays, date]);

  async function submitBooking() {
    if (selectedServices.length === 0) {
      setError(t("booking.selectService"));
      return;
    }
    if (!selectedSlot) {
      setError(t("booking.selectTime"));
      return;
    }
    const nextContactErrors = getContactErrors({ email, name, phone });
    setContactErrors(nextContactErrors);
    const firstInvalidField = (["name", "phone", "email"] as const).find(
      (field) => nextContactErrors[field],
    );
    if (firstInvalidField) {
      setError(null);
      contactInputs.current[firstInvalidField]?.focus();
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      if (isDemoBookingPage()) {
        setConfirmation({
          id: `demo-${Date.now()}`,
          startsAt: selectedSlot.startsAt,
          endsAt: new Date(
            new Date(selectedSlot.startsAt).getTime() +
              selectedServices.reduce(
                (total, service) => total + service.durationMinutes,
                0,
              ) *
                60_000,
          ).toISOString(),
          serviceName: selectedServices
            .map((service) => getLocalizedServiceContent(service, locale).name)
            .join(" + "),
          durationMinutes: selectedServices.reduce(
            (total, service) => total + service.durationMinutes,
            0,
          ),
          priceAmount: selectedServices.reduce(
            (total, service) => total + service.priceAmount,
            0,
          ),
          serviceItems: selectedServices.map((service) => ({
            serviceName: getLocalizedServiceContent(service, locale).name,
            durationMinutes: service.durationMinutes,
            priceAmount: service.priceAmount,
            currency: service.currency,
          })),
          status: "pending",
        });
        analytics.track(analyticsEvents.publicBookingSucceeded, {
          locale,
          mode: "demo",
        });
        return;
      }
      if (!supabase) {
        throw new Error(t("common.error"));
      }
      const slug =
        routeSlug ?? new URLSearchParams(window.location.search).get("slug");
      if (!slug) throw new Error("Booking slug is missing");
      const idempotencyKey = bookingRequestKey.current ?? crypto.randomUUID();
      bookingRequestKey.current = idempotencyKey;
      analytics.track(analyticsEvents.publicBookingSubmitted, { locale });
      const { data, error: bookingError } = await supabase.rpc(
        "create_public_booking_with_services",
        {
          p_customer_note: note || undefined,
          p_email: email.trim(),
          p_idempotency_key: idempotencyKey,
          p_locale: locale,
          p_name: name,
          p_phone: phone.trim(),
          p_service_ids: selectedServiceIds,
          p_slug: slug,
          p_starts_at: selectedSlot.startsAt,
        },
      );
      if (bookingError) {
        if (
          bookingError.message.includes("Selected time is no longer available")
        ) {
          setSelectedSlot(null);
          setSlots((current) =>
            current.filter((slot) => slot.startsAt !== selectedSlot.startsAt),
          );
          setError(t("booking.slotNoLongerAvailable"));
          goBack();
          return;
        }
        if (
          !email.trim() &&
          (bookingError.message.includes("Valid customer email is required") ||
            bookingError.message.includes("phone or email is required"))
        ) {
          // The backend does not accept phone-only requests yet.
          setContactErrors({ email: "booking.emailRequired" });
          contactInputs.current.email?.focus();
          return;
        }
        if (bookingError.message.includes("Too many pending requests")) {
          setError(t("booking.tooManyPendingRequests"));
          return;
        }
        throw new Error(bookingError.message);
      }
      analytics.track(analyticsEvents.publicBookingSucceeded, { locale });
      const bookingResult = data as unknown as PublicBookingResult;
      setConfirmation({
        ...bookingResult,
        serviceName: selectedServices
          .map((service) => getLocalizedServiceContent(service, locale).name)
          .join(" + "),
      });
    } catch {
      analytics.track(analyticsEvents.publicBookingFailed, {
        locale,
        reason: "request_failed",
      });
      setError(t("booking.submitFailed"));
    } finally {
      setIsLoading(false);
    }
  }

  /** Leaves the success screen for a clean booking; contact details stay. */
  function startNewBooking() {
    bookingRequestKey.current = null;
    setConfirmation(null);
    setSelectedServiceIds(getInitialServiceSelection(context?.services ?? []));
    setSelectedSlot(null);
    setNote("");
    setIsNoteOpen(false);
    setError(null);
    setContactErrors({});
    setRequestedStep("services");
    setIsSelectionOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete(stepSearchParam);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    window.scrollTo({ top: 0 });
  }

  function goToStep(next: BookingStep) {
    const url = new URL(window.location.href);
    if (next === "services") url.searchParams.delete(stepSearchParam);
    else url.searchParams.set(stepSearchParam, next);
    window.history.pushState(null, "", `${url.pathname}${url.search}`);
    setRequestedStep(next);
    setIsSelectionOpen(false);
    window.scrollTo({ top: 0 });
  }

  function goBack() {
    const value = new URLSearchParams(window.location.search).get(
      stepSearchParam,
    );
    if (isBookingStep(value)) {
      window.history.back();
      return;
    }
    setRequestedStep(step === "details" ? "time" : "services");
  }

  function toggleService(serviceId: string) {
    setSelectedServiceIds((current) =>
      current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId],
    );
    setSelectedSlot(null);
    bookingRequestKey.current = null;
  }

  function selectDate(value: string) {
    dateChosenByCustomer.current = true;
    setDate(value);
    setSelectedSlot(null);
    bookingRequestKey.current = null;
  }

  if (isLoadingContext) {
    return (
      <main className="booking-page page-shell" aria-busy="true">
        <section className="booking-panel">
          <p className="empty-state" role="status">
            {t("booking.loadingContext")}
          </p>
        </section>
      </main>
    );
  }

  if (managementToken && supabase) {
    return (
      <CustomerAppointmentPage
        client={supabase}
        locale={locale}
        token={managementToken}
      />
    );
  }

  if (!context || contextLoadError) {
    return (
      <main className="booking-page page-shell">
        <section className="booking-panel confirmation-panel">
          <p className="eyebrow">{t("common.appName")}</p>
          <h1>{t("booking.unavailableTitle")}</h1>
          <p className="muted-copy">{t("booking.unavailableDescription")}</p>
          <p className="error-state" role="alert">
            {t("booking.unavailable")}
          </p>
          <button
            className="secondary-button neutral-button"
            onClick={() => window.location.reload()}
            type="button"
          >
            {t("common.retry")}
          </button>
        </section>
      </main>
    );
  }

  if (confirmation) {
    return (
      <main className="booking-page page-shell">
        <BookingConfirmation
          confirmation={confirmation}
          currency={context.services[0]?.currency ?? "CZK"}
          emailsEnabled={bookingEmailsEnabled}
          locale={locale}
          onBookAnother={startNewBooking}
          showTimeZone={showTimeZoneNotice}
          t={t}
          workspace={context.workspace}
        />
      </main>
    );
  }

  const currency =
    selectedServices[0]?.currency ?? context.services[0]?.currency ?? "CZK";
  const totalsLabel =
    selectedServices.length > 0
      ? `${formatDuration(totals.durationMinutes, locale)} · ${formatCurrency(
          totals.priceAmount,
          locale,
          currency,
        )}`
      : undefined;
  const selectedServiceNames = selectedServices
    .map((service) => getLocalizedServiceContent(service, locale).name)
    .join(" + ");
  const selectedSlotLabel = selectedSlot
    ? `${formatDate(new Date(selectedSlot.startsAt), locale, {
        timeZone,
        day: "numeric",
        month: "numeric",
        weekday: "short",
      })} · ${formatTime(new Date(selectedSlot.startsAt), locale, timeFormat)}`
    : null;
  const stepNumber = bookingSteps.indexOf(step) + 1;
  const progressLabel = t("booking.stepOf")
    .replace("{current}", String(stepNumber))
    .replace("{total}", String(bookingSteps.length));
  const availabilityByDate = availableDays
    ? new Map(availableDays.map((day) => [day.date, day.slotCount]))
    : undefined;
  const nearestFree = availableDays
    ? findFirstAvailableDay(availableDays)
    : null;
  const nextFreeDay = availableDays
    ? findNextAvailableDay(availableDays, date)
    : null;
  const nearestFreeStart = nearestFree?.firstStartsAt
    ? new Date(nearestFree.firstStartsAt)
    : null;
  const showNearestFree =
    nearestFreeStart !== null &&
    (!selectedSlot ||
      new Date(selectedSlot.startsAt).getTime() !== nearestFreeStart.getTime());

  function pickNearestFree() {
    if (!nearestFree?.firstStartsAt || !nearestFreeStart) return;
    const sameDaySlot = slots.find(
      (slot) =>
        new Date(slot.startsAt).getTime() === nearestFreeStart.getTime(),
    );
    if (nearestFree.date === date && sameDaySlot) {
      setSelectedSlot(sameDaySlot);
      setError(null);
      bookingRequestKey.current = null;
      return;
    }
    pendingSlotStart.current = nearestFree.firstStartsAt;
    selectDate(nearestFree.date);
  }

  const slotGroups = groupSlotsByDayPart(slots, (slot) =>
    getHourInTimeZone(new Date(slot.startsAt), timeZone),
  );

  return (
    <main className="booking-page page-shell booking-flow">
      <section className="booking-panel">
        {step === "services" ? (
          <>
            <div className="booking-header">
              <div
                className="language-picker"
                aria-label={t("common.language")}
                role="radiogroup"
              >
                {supportedLocales.map((item) => (
                  <button
                    aria-checked={item === locale}
                    className={
                      item === locale
                        ? "language-button selected"
                        : "language-button"
                    }
                    key={item}
                    onClick={() => setLocale(item)}
                    role="radio"
                    type="button"
                  >
                    {localeLabels[item]}
                  </button>
                ))}
              </div>
              <div className="booking-intro">
                <div className="master-title">
                  <span aria-hidden="true" className="master-avatar">
                    {getInitials(context.workspace.name)}
                  </span>
                  <h1>{context.workspace.name}</h1>
                </div>
                <PublicProfileHeader t={t} workspace={context.workspace} />
              </div>
            </div>

            <div className="booking-section services-step">
              <div className="step-title-row">
                <h2>{t("booking.chooseService")}</h2>
                <span className="step-progress-label">{progressLabel}</span>
              </div>
              <PublicServicePicker
                locale={locale}
                onToggleService={toggleService}
                selectedServiceIds={selectedServiceIds}
                services={context.services}
                t={t}
              />
            </div>
          </>
        ) : null}

        {step === "time" ? (
          <>
            <BookingStepHeader
              backLabel={t("booking.back")}
              onBack={goBack}
              progressLabel={progressLabel}
              step={step}
              title={t("booking.chooseSlot")}
            />
            {showTimeZoneNotice && timeZone ? (
              <p className="time-zone-notice">
                {t("booking.timeZoneNotice").replace(
                  "{zone}",
                  getTimeZoneName(timeZone, getIntlLocale(locale)),
                )}
              </p>
            ) : null}
            <div className="selected-services-recap">
              <span className="selected-services-recap-copy">
                <strong>{selectedServiceNames}</strong>
                <small>{totalsLabel}</small>
              </span>
              <button className="link-button" onClick={goBack} type="button">
                {t("booking.change")}
              </button>
            </div>

            <div className="booking-section time-step">
              {showNearestFree && nearestFreeStart ? (
                <button
                  className="nearest-free"
                  onClick={pickNearestFree}
                  type="button"
                >
                  <span className="nearest-free-copy">
                    {t("booking.nearestFree")}
                    <strong>
                      {formatDate(nearestFreeStart, locale, {
                        timeZone,
                        day: "numeric",
                        month: "numeric",
                        weekday: "short",
                      })}
                      {" · "}
                      {formatTime(nearestFreeStart, locale, timeFormat)}
                    </strong>
                  </span>
                  <span className="nearest-free-action">
                    {t("booking.pick")}
                  </span>
                </button>
              ) : null}
              <label htmlFor="booking-date">
                <h3>{t("booking.chooseDate")}</h3>
              </label>
              <BookingDateStrip
                availability={availabilityByDate}
                fullDayLabel={t("booking.dayFull")}
                locale={locale}
                onSelect={selectDate}
                selectedDate={date}
                timeZone={timeZone}
              />
              <div className="other-date">
                <span aria-hidden="true">{t("booking.otherDate")}</span>
                <input
                  id="booking-date"
                  className="date-input"
                  min={getTodayInTimeZone(timeZone)}
                  onChange={(event) => selectDate(event.target.value)}
                  type="date"
                  value={date}
                />
              </div>
              <p className="date-context" aria-live="polite">
                {availabilityForSelectedDate}
              </p>

              {error && (
                <p className="error-state" role="alert">
                  {error}
                </p>
              )}
              {isLoadingSlots && (
                <p className="empty-state" role="status">
                  {t("booking.loadingSlots")}
                </p>
              )}
              {!isLoadingSlots && slots.length === 0 && (
                <div className="empty-state">
                  <p>{noSlotsForSelectedDate}</p>
                  {availabilityByDate?.has(date) && !nextFreeDay ? (
                    <p>{t("booking.noFreeTimeSoon")}</p>
                  ) : (
                    <button
                      className="secondary-button neutral-button"
                      onClick={() =>
                        selectDate(
                          nextFreeDay?.date ?? getFollowingBookableDate(date),
                        )
                      }
                      type="button"
                    >
                      {t(
                        nextFreeDay
                          ? "booking.nextFreeDay"
                          : "booking.chooseAnotherDate",
                      )}
                    </button>
                  )}
                </div>
              )}
              {slotGroups.map((group) => (
                <section
                  aria-label={t(`booking.${group.part}`)}
                  className="slot-group"
                  key={group.part}
                >
                  <h3>{t(`booking.${group.part}`)}</h3>
                  <div className="slot-list">
                    {group.slots.map((slot) => (
                      <button
                        aria-pressed={selectedSlot?.startsAt === slot.startsAt}
                        className={
                          selectedSlot?.startsAt === slot.startsAt
                            ? "slot-option selected"
                            : "slot-option"
                        }
                        key={slot.startsAt}
                        onClick={() => {
                          setSelectedSlot(slot);
                          setError(null);
                          bookingRequestKey.current = null;
                          analytics.track(analyticsEvents.bookingSlotSelected, {
                            locale,
                          });
                        }}
                        type="button"
                      >
                        {formatTime(
                          new Date(slot.startsAt),
                          locale,
                          timeFormat,
                        )}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </>
        ) : null}

        {step === "details" && selectedSlot ? (
          <>
            <BookingStepHeader
              backLabel={t("booking.back")}
              onBack={goBack}
              progressLabel={progressLabel}
              step={step}
              title={t("booking.yourDetails")}
            />
            <div className="booking-recap">
              <div className="booking-recap-when">
                <strong>
                  {formatDate(new Date(selectedSlot.startsAt), locale, {
                    timeZone,
                    day: "numeric",
                    month: "long",
                    weekday: "long",
                  })}
                  {" · "}
                  {formatTime(
                    new Date(selectedSlot.startsAt),
                    locale,
                    timeFormat,
                  )}
                  –
                  {formatTime(
                    new Date(selectedSlot.endsAt),
                    locale,
                    timeFormat,
                  )}
                </strong>
                <button className="link-button" onClick={goBack} type="button">
                  {t("booking.change")}
                </button>
              </div>
              <dl>
                {selectedServices.map((service) => (
                  <div key={service.id}>
                    <dt>{getLocalizedServiceContent(service, locale).name}</dt>
                    <dd>
                      {formatCurrency(
                        service.priceAmount,
                        locale,
                        service.currency,
                      )}
                    </dd>
                  </div>
                ))}
                <div className="booking-recap-total">
                  <dt>
                    {t("booking.totalPrice")} ·{" "}
                    {formatDuration(totals.durationMinutes, locale)}
                  </dt>
                  <dd>
                    {formatCurrency(totals.priceAmount, locale, currency)}
                  </dd>
                </div>
                {context.workspace.address ? (
                  <div>
                    <dt>{t("booking.where")}</dt>
                    <dd>{context.workspace.address}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            <div className="booking-section details-section">
              {bookingEmailsEnabled ? null : (
                <p className="booking-instruction">
                  {t("booking.descriptionNoEmail")}
                </p>
              )}
              <div className="form-grid">
                <ContactInput
                  autoComplete="name"
                  error={contactErrors.name && t(contactErrors.name)}
                  field="name"
                  inputRef={(element) => {
                    contactInputs.current.name = element;
                  }}
                  label={t("booking.name")}
                  onChange={(value) => {
                    setName(value);
                    clearContactError("name");
                  }}
                  value={name}
                />
                <ContactInput
                  autoComplete="tel"
                  error={contactErrors.phone && t(contactErrors.phone)}
                  field="phone"
                  inputMode="tel"
                  inputRef={(element) => {
                    contactInputs.current.phone = element;
                  }}
                  label={t("booking.phone")}
                  onChange={(value) => {
                    setPhone(value);
                    clearContactError("phone");
                  }}
                  type="tel"
                  value={phone}
                />
                <ContactInput
                  autoComplete="email"
                  error={contactErrors.email && t(contactErrors.email)}
                  field="email"
                  hint={t(
                    bookingEmailsEnabled
                      ? "booking.emailNotificationNotice"
                      : "booking.emailNoticeNoEmail",
                  )}
                  inputMode="email"
                  inputRef={(element) => {
                    contactInputs.current.email = element;
                  }}
                  label={t("booking.email")}
                  optionalLabel={
                    bookingEmailsEnabled ? undefined : t("booking.optional")
                  }
                  onChange={(value) => {
                    setEmail(value);
                    clearContactError("email");
                  }}
                  type="email"
                  value={email}
                />
                {isNoteOpen || note ? (
                  <label>
                    <span>
                      {t("booking.note")}{" "}
                      <span className="optional-label">
                        ({t("booking.optional")})
                      </span>
                    </span>
                    <textarea
                      onChange={(event) => setNote(event.target.value)}
                      value={note}
                    />
                  </label>
                ) : (
                  <button
                    className="link-button add-note-button"
                    onClick={() => setIsNoteOpen(true)}
                    type="button"
                  >
                    + {t("booking.addNote")}
                  </button>
                )}
              </div>
              {error && (
                <p className="error-state" role="alert">
                  {error}
                </p>
              )}
            </div>
            <PublicCancellationPolicy t={t} workspace={context.workspace} />
          </>
        ) : null}

        <footer className="booking-footer">
          <Link href="/privacy">{t("booking.privacyPolicy")}</Link>
        </footer>
      </section>

      {step === "services" && context.services.length > 0 ? (
        <BookingActionBar
          actionLabel={t("booking.toTime")}
          details={
            <SelectedServicesSummary
              currency={currency}
              locale={locale}
              onRemove={toggleService}
              services={selectedServices}
              t={t}
            />
          }
          detailsLabel={t("booking.showSelected")}
          detailsOpen={isSelectionOpen && selectedServices.length > 0}
          disabled={!canChooseTime}
          onAction={() => goToStep("time")}
          onToggleDetails={
            selectedServices.length > 0
              ? () => setIsSelectionOpen((open) => !open)
              : undefined
          }
          subtitle={
            canChooseTime
              ? formatDuration(totals.durationMinutes, locale)
              : selectedServices.length > 0
                ? t("booking.addTimedService")
                : undefined
          }
          title={
            selectedServices.length > 0
              ? `${t("booking.selectedCount").replace(
                  "{count}",
                  String(selectedServices.length),
                )} · ${formatCurrency(totals.priceAmount, locale, currency)}`
              : t("booking.chooseService")
          }
        />
      ) : null}
      {step === "time" ? (
        <BookingActionBar
          actionLabel={t("booking.continue")}
          disabled={!selectedSlot}
          onAction={() => goToStep("details")}
          subtitle={totalsLabel}
          title={selectedSlotLabel ?? t("booking.selectTime")}
        />
      ) : null}
      {step === "details" ? (
        <BookingActionBar
          actionLabel={isLoading ? t("common.loading") : t("booking.confirm")}
          busy={isLoading}
          onAction={() => void submitBooking()}
          subtitle={formatDuration(totals.durationMinutes, locale)}
          title={formatCurrency(totals.priceAmount, locale, currency)}
        />
      ) : null}
    </main>
  );
}

function getManagementTokenFromLocation() {
  if (typeof window === "undefined") return null;
  return (
    new URLSearchParams(window.location.hash.slice(1)).get("token")?.trim() ||
    null
  );
}

function hasManagementTokenInLocation() {
  if (getManagementTokenFromLocation()) return true;
  return (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("token")
  );
}
