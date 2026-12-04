import process from "node:process";
import BookingPageTagManager from "@calcom/app-store/BookingPageTagManager";
import { useIsPlatformBookerEmbed } from "@calcom/atoms/hooks/useIsPlatformBookerEmbed";
import dayjs from "@calcom/dayjs";
import { useEmbedUiConfig } from "@calcom/embed-core/embed-iframe";
import { updateEmbedBookerState } from "@calcom/embed-core/src/embed-iframe";
import { useBookerStoreContext } from "@calcom/features/bookings/Booker/BookerStoreProvider";
import {
  fadeInLeft,
  getBookerSizeClassNames,
  useBookerResizeAnimation,
} from "@calcom/features/bookings/Booker/config";
import framerFeatures from "@calcom/features/bookings/Booker/framer-features";
import { useBookerTime } from "@calcom/features/bookings/Booker/hooks/useBookerTime";
import type { BookerProps } from "@calcom/features/bookings/Booker/types";
import {
  getReschedulingStartMs,
  withoutCurrentSlotInSchedule,
} from "@calcom/features/bookings/Booker/utils/currentBookingSlot";
import { isBookingDryRun } from "@calcom/features/bookings/Booker/utils/isBookingDryRun";
import { isTimeSlotAvailable } from "@calcom/features/bookings/Booker/utils/isTimeslotAvailable";
import { getQueryParam, updateQueryParam } from "@calcom/features/bookings/Booker/utils/query-param";
import { isTwoDayViewEvent } from "@calcom/features/bookings/Booker/utils/twoDayView";
import { Header } from "@calcom/features/bookings/components/Header";
import { BookerSection } from "@calcom/features/bookings/components/Section";
import { timePreferencesStore, useTimePreferences } from "@calcom/features/bookings/lib/timePreferences";
import { Dialog } from "@calcom/features/components/controlled-dialog";
import { scrollIntoViewSmooth } from "@calcom/lib/browser/browser.utils";
import {
  CLOUDFLARE_SITE_ID,
  CLOUDFLARE_USE_TURNSTILE_IN_BOOKER,
  PUBLIC_INVALIDATE_AVAILABLE_SLOTS_ON_BOOKING_FORM,
} from "@calcom/lib/constants";
import { useCompatSearchParams } from "@calcom/lib/hooks/useCompatSearchParams";
import { TimeFormat } from "@calcom/lib/timeFormat";
import { BookerLayouts } from "@calcom/prisma/zod-utils";
import classNames from "@calcom/ui/classNames";
import { DialogContent } from "@calcom/ui/components/dialog";
import { UnpublishedEntity } from "@calcom/ui/components/unpublished-entity";
import TurnstileCaptcha from "@calcom/web/modules/auth/components/Turnstile";
import { useSkipConfirmStep } from "@calcom/web/modules/bookings/hooks/useSkipConfirmStep";
import { useNonEmptyScheduleDays } from "@calcom/web/modules/schedules/hooks/useNonEmptyScheduleDays";
import { AnimatePresence, LazyMotion, m } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import StickyBox from "react-sticky-box";
import { Toaster } from "sonner";
import { shallow } from "zustand/shallow";
import { useIsQuickAvailabilityCheckFeatureEnabled } from "../hooks/useIsQuickAvailabilityCheckFeatureEnabled";
import { TWO_DAY_THEME_CLASS } from "../lib/two-day-theme";
import type { WrappedBookerProps } from "../types";
import { AvailableTimeSlots } from "./AvailableTimeSlots";
import { BookEventForm } from "./BookEventForm";
import { BookFormAsModal } from "./BookEventForm/BookFormAsModal";
import { BookingHeader } from "./BookingHeader";
import { DatePicker } from "./DatePicker";
import { DryRunMessage } from "./DryRunMessage";
import { EventMeta } from "./EventMeta";
import { HavingTroubleFindingTime } from "./HavingTroubleFindingTime";
import { LargeCalendar } from "./LargeCalendar";
import { OverlayCalendar } from "./OverlayCalendar/OverlayCalendar";
import { SlotSelectionModalHeader } from "./SlotSelectionModalHeader";
import { TimezoneModal } from "./TimezoneModal";
import { TwoDayPicker } from "./TwoDayPicker";
import { NotFound } from "./Unavailable";
import { VerifyCodeDialog } from "./VerifyCodeDialog";

const BookerComponent = ({
  username,
  eventSlug,
  hideBranding = false,
  entity,
  onOverlayClickNoCalendar,
  onClickOverlayContinue,
  onOverlaySwitchStateChange,
  sessionUsername,
  rescheduleUid,
  hasSession,
  extraOptions,
  bookings,
  verifyEmail,
  slots,
  calendars,
  bookerForm,
  event,
  bookerLayout,
  schedule,
  verifyCode,
  isPlatform,
  orgBannerUrl,
  customClassNames,
  userLocale,
  hasValidLicense,
  isBookingDryRun: isBookingDryRunProp,
  renderCaptcha,
  hashedLink,
  confirmButtonDisabled,
  timeZones,
  eventMetaChildren,
  roundRobinHideOrgAndTeam,
  hideOrgTeamAvatar,
  showNoAvailabilityDialog,
}: BookerProps & WrappedBookerProps): JSX.Element | null => {
  const searchParams = useCompatSearchParams();
  const isPlatformBookerEmbed = useIsPlatformBookerEmbed();
  const [bookerState, setBookerState] = useBookerStoreContext(
    (state) => [state.state, state.setState],
    shallow
  );

  // OnceHub-style timezone modal: shown on load for the web booker when the
  // shared link doesn't already pin a timezone via the cal.tz query param.
  // Skipped for platform/embed consumers, who own their own booking UX.
  const { timezone: effectiveTimezone } = useBookerTime();
  const [setTimePreferencesTimezone] = useTimePreferences((state) => [state.setTimezone], shallow);
  const [setBookerStoreContextTimezone] = useBookerStoreContext((state) => [state.setTimezone], shallow);
  // Opened via the effect below once the event has loaded, rather than eagerly on mount:
  // eager opening flashed the modal open then closed for timezone-locked events (whose
  // lock flag isn't known until event.data resolves).
  const [isTimezoneModalOpen, setIsTimezoneModalOpen] = useState(false);
  const hasAutoOpenedTimezoneModalRef = useRef(false);
  // AIM: zone the modal shows when it opens on its own. The stored preference (localStorage
  // timeOption.preferredTimeZone) is shared with the advisor app on the same domain and is
  // written on every confirm or dismiss, so one earlier choice (often Central) stuck for every
  // later visit. The auto-open now starts from the visitor's browser zone, like OnceHub
  // (cal sandbox finding, Mariana #17). Opening the modal by hand still shows the current zone.
  const [autoOpenTimezone, setAutoOpenTimezone] = useState<string | null>(null);

  const handleTimezoneConfirm = (iana: string) => {
    // Defense in depth: the modal is already gated off for timezone-locked events (see
    // the TimezoneModal render below), but guard here too in case this handler is ever
    // wired to another entry point.
    if (event.data?.lockTimeZoneToggleOnBookingPage) return;
    // Mirrors EventMeta's own timezone change handler: both stores must be
    // set together (see EventMeta.tsx globe/timezone block).
    setTimePreferencesTimezone(iana);
    setBookerStoreContextTimezone(iana);
    updateQueryParam("cal.tz", iana);
    setAutoOpenTimezone(null);
    setIsTimezoneModalOpen(false);
  };

  const selectedDate = useBookerStoreContext((state) => state.selectedDate);

  const [isSlotSelectionModalVisible, setIsSlotSelectionModalVisible] = useBookerStoreContext(
    (state) => [state.isSlotSelectionModalVisible, state.setIsSlotSelectionModalVisible],
    shallow
  );

  const {
    shouldShowFormInDialog,
    hasDarkBackground,
    extraDays,
    columnViewExtraDays,
    isMobile,
    layout,
    hideEventTypeDetails,
    isEmbed,
    bookerLayouts,
    slotsViewOnSmallScreen,
  } = bookerLayout;

  const [seatedEventData, setSeatedEventData] = useBookerStoreContext(
    (state) => [state.seatedEventData, state.setSeatedEventData],
    shallow
  );
  const { selectedTimeslot, setSelectedTimeslot, allSelectedTimeslots } = slots;
  const [dayCount, setDayCount] = useBookerStoreContext(
    (state) => [state.dayCount, state.setDayCount],
    shallow
  );

  // AIM: on reschedule, drop the slot the lead already holds from every slot consumer below
  // (two-day picker, date pickers, week view, column view day count). Fork #19 only filtered the stock time
  // list (AvailableTimes), so the two-day picker, which every advisor's `annuity-evaluation` uses,
  // still offered it (cal sandbox finding, Mariana #7, Dec 3 retest). The stock list keeps its
  // own filter because AvailableTimeSlots reads `scheduleData` (used for other checks) unfiltered.
  const [storeRescheduleUid, rescheduleBookingStartTime] = useBookerStoreContext(
    (state) => [state.rescheduleUid, state.bookingData?.startTime],
    shallow
  );
  const reschedulingStartMs = getReschedulingStartMs(storeRescheduleUid, rescheduleBookingStartTime);
  const scheduleSlots = schedule?.data?.slots;
  const bookerSlots = useMemo(
    () => withoutCurrentSlotInSchedule(scheduleSlots, reschedulingStartMs),
    [scheduleSlots, reschedulingStartMs]
  );
  // Week view (LargeCalendar) takes the whole schedule object, not just the slots.
  const scheduleData = schedule?.data;
  const bookerScheduleData = useMemo(
    () => (scheduleData && bookerSlots ? { ...scheduleData, slots: bookerSlots } : scheduleData),
    [scheduleData, bookerSlots]
  );

  const nonEmptyScheduleDays = useNonEmptyScheduleDays(bookerSlots).filter(
    (slot) => dayjs(selectedDate).diff(slot, "day") <= 0
  );

  const totalWeekDays = 7;
  const addonDays =
    nonEmptyScheduleDays.length < extraDays
      ? (extraDays - nonEmptyScheduleDays.length + 1) * totalWeekDays
      : 0;
  // Taking one more available slot(extraDays + 1) to calculate the no of days in between, that next and prev button need to shift.
  const availableSlots = nonEmptyScheduleDays.slice(0, extraDays + 1);
  if (nonEmptyScheduleDays.length !== 0) {
    const slotIndex =
      availableSlots.length === extraDays + 1 ? availableSlots.length - 2 : availableSlots.length - 1;
    columnViewExtraDays.current =
      Math.abs(dayjs(selectedDate).diff(availableSlots[slotIndex], "day")) + addonDays;
  }

  const nextSlots =
    Math.abs(dayjs(selectedDate).diff(availableSlots[availableSlots.length - 1], "day")) + addonDays;

  // OnceHub-style month view: no meta sidebar, plain-text header above the grid instead.
  // Web (non-platform) only - platform/atoms keep the classic meta-sidebar month view.
  const isOnceHubMonthView = !isPlatform && layout === BookerLayouts.MONTH_VIEW;
  // The white/bordered card look is kept for the calendar+slots step, but dropped for
  // the OnceHub confirmation-form step, which is meant to sit flat on the page.
  const showCard = !(isOnceHubMonthView && bookerState === "booking");
  // AIM two-day view: replaces every layout (mobile included) with TwoDayPicker, then reuses
  // the OnceHub confirmation form.
  const isTwoDayView = !isPlatform && isTwoDayViewEvent(event.data);
  // Embeds never change the timezone (the month view's modal is gated the same way).
  const canChangeTimezone = !isEmbed && !event.data?.lockTimeZoneToggleOnBookingPage;
  const useOnceHubForm = isOnceHubMonthView || isTwoDayView;

  // Deselects the current timeslot to go back to the calendar/slots step. Shared by the
  // confirmation form's own onCancel and the OnceHub "Change selection"/"(Change)" links,
  // which all need to do exactly the same thing.
  // `schedule` is a fresh object literal every render (useScheduleForEvent returns a new
  // object), so keep it in a ref rather than a useCallback dep - otherwise
  // handleChangeSelection (and the EventBooker memo that depends on it) would be
  // recreated on every render, defeating the memo.
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;

  const handleChangeSelection = useCallback(() => {
    setSelectedTimeslot(null);
    // Temporarily allow disabling it, till we are sure that it doesn't cause any significant load on the system
    if (PUBLIC_INVALIDATE_AVAILABLE_SLOTS_ON_BOOKING_FORM) {
      // Ensures that user has latest available slots when they want to re-choose from the slots
      scheduleRef.current?.invalidate();
    }
    if (seatedEventData.bookingUid) {
      setSeatedEventData({
        ...seatedEventData,
        bookingUid: undefined,
        attendees: undefined,
      });
    }
  }, [setSelectedTimeslot, seatedEventData, setSeatedEventData]);

  // EventMeta applies an event's locked timezone, but the OnceHub month view and the two-day
  // view don't render EventMeta, so apply it here for them (same rule as EventMeta).
  const rendersEventMeta = !isOnceHubMonthView && !isTwoDayView;
  useEffect(() => {
    if (rendersEventMeta || !event.data?.lockTimeZoneToggleOnBookingPage) return;
    const lockedTimezone = event.data.lockedTimeZone || event.data.schedule?.timeZone;
    if (lockedTimezone) setTimePreferencesTimezone(lockedTimezone);
  }, [rendersEventMeta, event.data, setTimePreferencesTimezone]);

  // AIM: leads always see 12-hour (AM/PM) times, like OnceHub (cal sandbox finding, Mariana #8).
  // The 12h/24h toggle is hidden in AvailableTimesHeader, so pin the booker store to 12h here;
  // otherwise a browser with a 24h locale would be stuck on 24h with no way to switch.
  // setState (not setTimeFormat) so we don't write the 24h flag the advisor app also reads.
  useEffect(() => {
    if (isPlatform) return;
    timePreferencesStore.setState({ timeFormat: TimeFormat.TWELVE_HOUR });
  }, [isPlatform]);

  // Auto-open the timezone modal once - only after the event has loaded, so we know
  // whether the timezone is locked, and skip embeds/pre-pinned cal.tz links.
  useEffect(() => {
    if (hasAutoOpenedTimezoneModalRef.current) return;
    // The two-day view shows the timezone inline with its own "Change" link instead.
    if (!isOnceHubMonthView || isTwoDayView || isEmbed) return;
    if (searchParams?.get("cal.tz")) return;
    if (!event.data) return;
    hasAutoOpenedTimezoneModalRef.current = true;
    if (!event.data.lockTimeZoneToggleOnBookingPage) {
      let browserTimezone: string | null = null;
      try {
        browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
      } catch {
        browserTimezone = null;
      }
      setAutoOpenTimezone(browserTimezone);
      setIsTimezoneModalOpen(true);
    }
  }, [event.data, isOnceHubMonthView, isTwoDayView, isEmbed, searchParams]);

  const animationScope = useBookerResizeAnimation(layout, bookerState, isOnceHubMonthView);

  const timeslotsRef = useRef<HTMLDivElement>(null);
  const isQuickAvailabilityCheckFeatureEnabled = useIsQuickAvailabilityCheckFeatureEnabled();

  const StickyOnDesktop = isMobile ? "div" : StickyBox;

  const { bookerFormErrorRef, key, formEmail, bookingForm, errors: formErrors } = bookerForm;

  const { handleBookEvent, errors, loadingStates } = bookings;

  const watchedCfToken = bookingForm.watch("cfToken");

  const {
    isEmailVerificationModalVisible,
    setEmailVerificationModalVisible,
    handleVerifyEmail,
    renderConfirmNotVerifyEmailButtonCond,
    isVerificationCodeSending,
  } = verifyEmail;

  const { overlayBusyDates, isOverlayCalendarEnabled, connectedCalendars, onToggleCalendar } = calendars;

  const scrolledToTimeslotsOnce = useRef(false);
  const embedUiConfig = useEmbedUiConfig();
  const scrollToTimeSlots = () => {
    // Don't scroll if slots view on small screen is enabled
    if (slotsViewOnSmallScreen) {
      return;
    }

    if (
      isMobile &&
      !scrolledToTimeslotsOnce.current &&
      timeslotsRef.current &&
      !embedUiConfig.disableAutoScroll
    ) {
      // eslint-disable-next-line @calcom/eslint/no-scroll-into-view-embed -- We are allowing it here because scrollToTimeSlots is called on explicit user action where it makes sense to scroll, remember that the goal is to not do auto-scroll on embed load because that ends up scrolling the embedding webpage too
      scrollIntoViewSmooth(timeslotsRef.current, isEmbed);
      scrolledToTimeslotsOnce.current = true;
    }
  };

  const skipConfirmStep = useSkipConfirmStep(
    bookingForm,
    bookerState,
    layout == BookerLayouts.WEEK_VIEW,
    event?.data?.bookingFields,
    event?.data?.locations
  );

  // Cloudflare Turnstile Captcha
  // Note: process.env may be undefined in embed contexts, so we safely check it
  const isE2E = typeof process !== "undefined" && process.env?.NEXT_PUBLIC_IS_E2E;
  const shouldRenderCaptcha = !!(
    !isE2E &&
    renderCaptcha &&
    CLOUDFLARE_SITE_ID &&
    CLOUDFLARE_USE_TURNSTILE_IN_BOOKER === "1" &&
    (bookerState === "booking" || (bookerState === "selecting_time" && skipConfirmStep))
  );

  const onAvailableTimeSlotSelect = (time: string) => {
    setSelectedTimeslot(time);

    if (!skipConfirmStep) {
      setIsSlotSelectionModalVisible(false);
    }
  };

  updateEmbedBookerState({ bookerState, slotsQuery: schedule });

  useEffect(() => {
    if (event.isPending) return setBookerState("loading");
    if (!selectedDate) return setBookerState("selecting_date");
    if (!selectedTimeslot) return setBookerState("selecting_time");
    const isSkipConfirmStepSupported = layout !== BookerLayouts.WEEK_VIEW;
    if (selectedTimeslot && skipConfirmStep && isSkipConfirmStepSupported)
      return setBookerState("selecting_time");
    return setBookerState("booking");
  }, [event.isPending, selectedDate, selectedTimeslot, setBookerState, skipConfirmStep, layout]);

  const unavailableTimeSlots = isQuickAvailabilityCheckFeatureEnabled
    ? allSelectedTimeslots.filter((slot) => {
        return !isTimeSlotAvailable({
          scheduleData: schedule?.data ?? null,
          slotToCheckInIso: slot,
          quickAvailabilityChecks: slots.quickAvailabilityChecks,
        });
      })
    : [];

  const slot = getQueryParam("slot");

  useEffect(() => {
    setSelectedTimeslot(slot || null);
  }, [slot, setSelectedTimeslot]);

  const onSubmit = (timeSlot?: string) =>
    renderConfirmNotVerifyEmailButtonCond ? handleBookEvent(timeSlot) : handleVerifyEmail();

  const EventBooker = useMemo(() => {
    if (bookerState !== "booking") {
      return null;
    }

    return (
      <BookEventForm
        key={key}
        timeslot={selectedTimeslot}
        shouldRenderCaptcha={shouldRenderCaptcha}
        onCancel={handleChangeSelection}
        onSubmit={() => (renderConfirmNotVerifyEmailButtonCond ? handleBookEvent() : handleVerifyEmail())}
        errorRef={bookerFormErrorRef}
        errors={{ ...formErrors, ...errors }}
        isTimeslotUnavailable={unavailableTimeSlots.includes(selectedTimeslot || "")}
        loadingStates={loadingStates}
        renderConfirmNotVerifyEmailButtonCond={renderConfirmNotVerifyEmailButtonCond}
        bookingForm={bookingForm}
        eventQuery={event}
        extraOptions={extraOptions}
        isVerificationCodeSending={isVerificationCodeSending}
        confirmButtonDisabled={confirmButtonDisabled}
        classNames={{
          confirmButton: customClassNames?.confirmStep?.confirmButton,
          backButton: customClassNames?.confirmStep?.backButton,
        }}
        isPlatform={isPlatform}
        oncehubStyle={useOnceHubForm}
        onOpenTimezoneModal={() => setIsTimezoneModalOpen(true)}
        onChangeTimezone={isTwoDayView && canChangeTimezone ? handleTimezoneConfirm : undefined}
        twoDayStyle={isTwoDayView}
      />
    );
  }, [
    bookerFormErrorRef,
    bookerState,
    bookingForm,
    errors,
    event,
    extraOptions,
    formErrors,
    handleBookEvent,
    handleVerifyEmail,
    key,
    loadingStates,
    renderConfirmNotVerifyEmailButtonCond,
    seatedEventData,
    setSeatedEventData,
    setSelectedTimeslot,
    isPlatform,
    shouldRenderCaptcha,
    isVerificationCodeSending,
    unavailableTimeSlots,
    useOnceHubForm,
    isTwoDayView,
    canChangeTimezone,
    handleChangeSelection,
    setIsTimezoneModalOpen,
  ]);

  /**
   * Unpublished organization handling - Below
   * - Reschedule links in email are of the organization event for an unpublished org, so we need to allow rescheduling unpublished event
   * - Ideally, we should allow rescheduling only for the event that has an old link(non-org link) but that's a bit complex and we are fine showing all reschedule links on unpublished organization
   */
  const considerUnpublished = entity.considerUnpublished && !rescheduleUid;

  if (considerUnpublished) {
    return <UnpublishedEntity {...entity} />;
  }

  if (event.isSuccess && !event.data) {
    return <NotFound />;
  }

  if (bookerState === "loading") {
    return null;
  }

  const timezoneModal = isOnceHubMonthView && canChangeTimezone && (
    <TimezoneModal
      open={isTimezoneModalOpen}
      currentTimezone={autoOpenTimezone ?? effectiveTimezone}
      onConfirm={handleTimezoneConfirm}
      // Dismiss keeps the zone the modal was showing, so what the lead saw is what applies.
      onDismiss={() => handleTimezoneConfirm(autoOpenTimezone ?? effectiveTimezone)}
    />
  );
  const captcha = shouldRenderCaptcha && (
    <div className="mb-6 mt-auto pt-6">
      <TurnstileCaptcha
        appearance="interaction-only"
        onVerify={(token) => {
          bookingForm.setValue("cfToken", token);
        }}
      />
    </div>
  );
  const verifyCodeDialog =
    verifyCode && formEmail ? (
      <VerifyCodeDialog
        isOpenDialog={isEmailVerificationModalVisible}
        setIsOpenDialog={setEmailVerificationModalVisible}
        email={formEmail}
        isUserSessionRequiredToVerify={false}
        verifyCodeWithSessionNotRequired={verifyCode.verifyCodeWithSessionNotRequired}
        verifyCodeWithSessionRequired={verifyCode.verifyCodeWithSessionRequired}
        error={verifyCode.error}
        resetErrors={verifyCode.resetErrors}
        isPending={verifyCode.isPending}
        setIsPending={verifyCode.setIsPending}
      />
    ) : null;

  if (isTwoDayView) {
    return (
      <>
        {event.data ? <BookingPageTagManager eventType={event.data} /> : null}
        {(isBookingDryRunProp || isBookingDryRun(searchParams)) && <DryRunMessage isEmbed={isEmbed} />}
        <div
          // "main": in a popup embed, a click outside the main element closes the embed.
          className={classNames(
            "main text-default mx-auto flex min-h-full w-full max-w-[640px] flex-col px-4",
            TWO_DAY_THEME_CLASS,
            isEmbed ? "py-6" : "py-10 md:py-20",
            customClassNames?.bookerWrapper
          )}
          data-testid="booker-container">
          <div className="mb-6">
            <BookingHeader
              event={event.data}
              hideTimezone
              twoDayStyle
              onOpenTimezoneModal={() => setIsTimezoneModalOpen(true)}
              onChangeSelection={bookerState === "booking" ? handleChangeSelection : undefined}
            />
          </div>
          {bookerState === "booking" ? (
            <div>{EventBooker}</div>
          ) : (
            <TwoDayPicker
              slots={bookerSlots}
              isLoading={schedule.isPending}
              isError={schedule.isError}
              onRetry={() => schedule.invalidate()}
              onSelectTime={onAvailableTimeSlotSelect}
              onChangeTimezone={canChangeTimezone ? handleTimezoneConfirm : undefined}
              skipConfirmStep={skipConfirmStep}
              onConfirm={onSubmit}
              isBooking={
                !!loadingStates?.creatingBooking ||
                !!loadingStates?.creatingRecurringBooking ||
                isVerificationCodeSending ||
                (skipConfirmStep && shouldRenderCaptcha && !watchedCfToken)
              }
            />
          )}
          {captcha}
        </div>
        {verifyCodeDialog}
        <Toaster position="bottom-right" />
      </>
    );
  }

  return (
    <>
      {event.data && !isPlatform ? <BookingPageTagManager eventType={event.data} /> : <></>}
      {(isBookingDryRunProp || isBookingDryRun(searchParams)) && <DryRunMessage isEmbed={isEmbed} />}
      <div
        className={classNames(
          // In a popup embed, if someone clicks outside the main(having main class or main tag), it closes the embed
          "main",
          "text-default flex min-h-full w-full flex-col items-center",
          layout === BookerLayouts.MONTH_VIEW && !isEmbed && "my-20 ",
          layout === BookerLayouts.MONTH_VIEW ? "overflow-visible" : "overflow-clip",
          `${customClassNames?.bookerWrapper}`
        )}>
        {isOnceHubMonthView && (
          <div
            className={classNames(
              ...getBookerSizeClassNames(layout, bookerState, hideEventTypeDetails, isOnceHubMonthView),
              "mb-6 w-full",
              // Match the grid card's own current width (it's wider once the timeslots
              // column is showing) so both boxes are centered identically and their left
              // edges line up, instead of drifting apart whenever the card's width changes.
              bookerState === "selecting_time"
                ? "max-w-[calc(var(--booker-main-width)+var(--booker-timeslots-width))]"
                : "max-w-(--booker-main-width)"
            )}>
            <BookingHeader
              event={event.data}
              onOpenTimezoneModal={() => setIsTimezoneModalOpen(true)}
              onChangeSelection={bookerState === "booking" ? handleChangeSelection : undefined}
            />
          </div>
        )}
        <div
          ref={animationScope}
          data-testid="booker-container"
          className={classNames(
            ...getBookerSizeClassNames(layout, bookerState, hideEventTypeDetails, isOnceHubMonthView),
            "grid max-w-full items-start dark:scheme-dark sm:transition-[width] sm:duration-300 sm:motion-reduce:transition-none md:flex-row",
            // OnceHub confirmation-form step: flat page, no card - same background as the
            // page instead of the white/bordered card the calendar+slots step uses.
            showCard ? "bg-default dark:bg-cal-muted" : "bg-transparent",
            // We remove border only when the content covers entire viewport. Because in embed, it can almost never be the case that it covers entire viewport, we show the border there
            showCard &&
              (layout === BookerLayouts.MONTH_VIEW || isEmbed) &&
              // OnceHub reference uses square card corners.
              (isOnceHubMonthView ? "border-subtle" : "border-subtle rounded-md"),
            !isEmbed && "sm:transition-[width] sm:duration-300",
            isEmbed && layout === BookerLayouts.MONTH_VIEW && "border-booker sm:border-booker-width",
            showCard && !isEmbed && layout === BookerLayouts.MONTH_VIEW && `border-subtle border`,
            `${customClassNames?.bookerContainer}`
          )}>
          <AnimatePresence>
            <BookerSection
              area="header"
              className={classNames(
                layout === BookerLayouts.MONTH_VIEW && "fixed top-4 z-10 ltr:right-4 rtl:left-4",
                (layout === BookerLayouts.COLUMN_VIEW || layout === BookerLayouts.WEEK_VIEW) &&
                  "bg-default dark:bg-cal-muted sticky top-0 z-10"
              )}>
              {(isPlatform && layout === BookerLayouts.MONTH_VIEW) || isOnceHubMonthView ? (
                <></>
              ) : (
                <Header
                  isMyLink={Boolean(username === sessionUsername)}
                  eventSlug={eventSlug}
                  enabledLayouts={bookerLayouts.enabledLayouts}
                  extraDays={layout === BookerLayouts.COLUMN_VIEW ? columnViewExtraDays.current : extraDays}
                  isMobile={isMobile}
                  nextSlots={nextSlots}
                  renderOverlay={() => {
                    if (isEmbed) return null;
                    return (
                      <OverlayCalendar
                        isOverlayCalendarEnabled={isOverlayCalendarEnabled}
                        connectedCalendars={connectedCalendars}
                        overlayBusyDates={overlayBusyDates}
                        onToggleCalendar={onToggleCalendar}
                        hasSession={hasSession}
                        handleClickContinue={onClickOverlayContinue}
                        handleSwitchStateChange={onOverlaySwitchStateChange}
                        handleClickNoCalendar={() => {
                          onOverlayClickNoCalendar();
                        }}
                      />
                    );
                  }}
                />
              )}
            </BookerSection>
            {!isOnceHubMonthView && (
              <StickyOnDesktop key="meta" className={classNames("relative z-10 flex [grid-area:meta]")}>
                <BookerSection
                  area="meta"
                  className="max-w-screen flex w-full flex-col md:w-(--booker-meta-width)">
                  {!hideEventTypeDetails && orgBannerUrl && (
                    <img
                      loading="eager"
                      className="-mb-9 h-auto w-full object-contain object-top ltr:rounded-tl-md rtl:rounded-tr-md sm:h-16 sm:object-cover"
                      alt="org banner"
                      src={orgBannerUrl}
                    />
                  )}
                  {!hideEventTypeDetails && (
                    <EventMeta
                      selectedTimeslot={selectedTimeslot}
                      classNames={{
                        eventMetaContainer: customClassNames?.eventMetaCustomClassNames?.eventMetaContainer,
                        eventMetaTitle: customClassNames?.eventMetaCustomClassNames?.eventMetaTitle,
                        eventMetaTimezoneSelect:
                          customClassNames?.eventMetaCustomClassNames?.eventMetaTimezoneSelect,
                      }}
                      event={event.data}
                      isPending={event.isPending}
                      isPlatform={isPlatform}
                      isPrivateLink={!!hashedLink}
                      locale={userLocale}
                      timeZones={timeZones}
                      roundRobinHideOrgAndTeam={roundRobinHideOrgAndTeam}
                      hideOrgTeamAvatar={hideOrgTeamAvatar}
                      hideEventTypeDetails={hideEventTypeDetails}>
                      {eventMetaChildren}
                    </EventMeta>
                  )}
                  {layout !== BookerLayouts.MONTH_VIEW &&
                    !(layout === "mobile" && bookerState === "booking") && (
                      <div className="mt-auto px-5 py-3">
                        <DatePicker
                          classNames={customClassNames?.datePickerCustomClassNames}
                          event={event}
                          slots={bookerSlots}
                          isLoading={schedule.isPending}
                          scrollToTimeSlots={scrollToTimeSlots}
                          showNoAvailabilityDialog={showNoAvailabilityDialog}
                          onDateChange={() => {
                            if (slotsViewOnSmallScreen) {
                              setIsSlotSelectionModalVisible(true);
                            }
                          }}
                        />
                      </div>
                    )}
                </BookerSection>
              </StickyOnDesktop>
            )}

            <BookerSection
              key="book-event-form"
              area="main"
              className={classNames(
                "sticky top-0 -ml-px h-full p-6 md:w-(--booker-main-width)",
                !isOnceHubMonthView && "md:border-l"
              )}
              {...fadeInLeft}
              visible={bookerState === "booking" && !shouldShowFormInDialog}>
              {EventBooker}
            </BookerSection>

            <BookerSection
              key="datepicker"
              area="main"
              visible={bookerState !== "booking" && layout === BookerLayouts.MONTH_VIEW}
              {...fadeInLeft}
              initial="visible"
              className={classNames(
                "md:border-subtle -ml-px h-full shrink px-5 py-3  lg:w-(--booker-main-width)",
                hideEventTypeDetails || isOnceHubMonthView ? "" : "md:border-l"
              )}>
              <DatePicker
                classNames={customClassNames?.datePickerCustomClassNames}
                event={event}
                slots={bookerSlots}
                isLoading={schedule.isPending}
                scrollToTimeSlots={scrollToTimeSlots}
                showNoAvailabilityDialog={showNoAvailabilityDialog}
                oncehubStyle={isOnceHubMonthView}
              />
            </BookerSection>

            <BookerSection
              key="enable-calendar"
              area="main"
              visible={layout === BookerLayouts.WEEK_VIEW}
              className="border-subtle sticky top-0 -ml-px h-full md:border-l"
              {...fadeInLeft}>
              <LargeCalendar
                extraDays={extraDays}
                schedule={bookerScheduleData}
                isLoading={schedule.isPending}
                event={event}
              />
            </BookerSection>

            <BookerSection
              key="timeslots"
              area={{ default: "main", month_view: "timeslots" }}
              visible={
                !(slotsViewOnSmallScreen && isMobile) &&
                ((layout !== BookerLayouts.WEEK_VIEW && bookerState === "selecting_time") ||
                  layout === BookerLayouts.COLUMN_VIEW)
              }
              className={classNames(
                "border-subtle rtl:border-default flex h-full w-full flex-col overflow-x-auto px-5 py-3 pb-0 rtl:border-r ltr:md:border-l",
                layout === BookerLayouts.MONTH_VIEW &&
                  "h-full overflow-hidden md:w-(--booker-timeslots-width)",
                layout !== BookerLayouts.MONTH_VIEW && "sticky top-0"
              )}
              ref={timeslotsRef}
              {...fadeInLeft}>
              <AvailableTimeSlots
                onAvailableTimeSlotSelect={onAvailableTimeSlotSelect}
                customClassNames={customClassNames?.availableTimeSlotsCustomClassNames}
                extraDays={extraDays}
                limitHeight={layout === BookerLayouts.MONTH_VIEW}
                schedule={schedule}
                isLoading={schedule.isPending}
                seatsPerTimeSlot={event.data?.seatsPerTimeSlot}
                unavailableTimeSlots={unavailableTimeSlots}
                showAvailableSeatsCount={event.data?.seatsShowAvailabilityCount}
                event={event}
                loadingStates={loadingStates}
                renderConfirmNotVerifyEmailButtonCond={renderConfirmNotVerifyEmailButtonCond}
                isVerificationCodeSending={isVerificationCodeSending}
                onSubmit={onSubmit}
                skipConfirmStep={skipConfirmStep}
                shouldRenderCaptcha={shouldRenderCaptcha}
                watchedCfToken={watchedCfToken}
                confirmButtonDisabled={confirmButtonDisabled}
                confirmStepClassNames={customClassNames?.confirmStep}
                oncehubStyle={isOnceHubMonthView}
              />
            </BookerSection>
          </AnimatePresence>
        </div>
        <HavingTroubleFindingTime
          visible={bookerState !== "booking" && layout === BookerLayouts.MONTH_VIEW && !isMobile}
          dayCount={dayCount}
          isScheduleLoading={schedule.isLoading}
          onButtonClick={() => {
            setDayCount(null);
          }}
        />

        {captcha}

        {!hideBranding && (!isPlatform || isPlatformBookerEmbed) && !shouldRenderCaptcha && (
          <m.span
            key="logo"
            className={classNames(
              "mb-6 mt-auto pt-6 [&_img]:h-[15px]",
              hasDarkBackground ? "dark" : "",
              layout === BookerLayouts.MONTH_VIEW ? "block" : "hidden"
            )}>
            {null}
          </m.span>
        )}
      </div>
      {verifyCodeDialog}
      <BookFormAsModal
        onCancel={() => setSelectedTimeslot(null)}
        visible={bookerState === "booking" && shouldShowFormInDialog}>
        {EventBooker}
      </BookFormAsModal>
      <Dialog open={isMobile && isSlotSelectionModalVisible}>
        <DialogContent
          type={undefined}
          enableOverflow
          className="fixed! inset-0! top-0! left-0! h-screen! max-h-screen! w-screen! max-w-none! translate-x-0! translate-y-0! rounded-none! m-0! px-8 pt-0 pb-8">
          <SlotSelectionModalHeader
            onClick={() => setIsSlotSelectionModalVisible(false)}
            event={event.data}
            isPlatform={isPlatform}
            timeZones={timeZones}
            selectedDate={selectedDate}
          />
          <AvailableTimeSlots
            onAvailableTimeSlotSelect={onAvailableTimeSlotSelect}
            customClassNames={customClassNames?.availableTimeSlotsCustomClassNames}
            extraDays={extraDays}
            limitHeight={layout === BookerLayouts.MONTH_VIEW}
            schedule={schedule}
            isLoading={schedule.isPending}
            seatsPerTimeSlot={event.data?.seatsPerTimeSlot}
            unavailableTimeSlots={unavailableTimeSlots}
            showAvailableSeatsCount={event.data?.seatsShowAvailabilityCount}
            event={event}
            loadingStates={loadingStates}
            renderConfirmNotVerifyEmailButtonCond={renderConfirmNotVerifyEmailButtonCond}
            isVerificationCodeSending={isVerificationCodeSending}
            onSubmit={onSubmit}
            skipConfirmStep={skipConfirmStep}
            shouldRenderCaptcha={shouldRenderCaptcha}
            watchedCfToken={watchedCfToken}
            confirmButtonDisabled={confirmButtonDisabled}
            confirmStepClassNames={customClassNames?.confirmStep}
            hideAvailableTimesHeader
          />
        </DialogContent>
      </Dialog>
      {timezoneModal}
      <Toaster position="bottom-right" />
    </>
  );
};

export const Booker = (props: BookerProps & WrappedBookerProps) => {
  return (
    <LazyMotion strict features={framerFeatures}>
      <BookerComponent {...props} />
    </LazyMotion>
  );
};
