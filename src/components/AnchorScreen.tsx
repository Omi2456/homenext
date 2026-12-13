"use client";

import { useEffect, useMemo, useState } from "react";
import { AboutPrivacyModal } from "@/components/AboutPrivacyModal";
import { DiscoveryScreen } from "@/components/DiscoveryScreen";
import { MyHomePanel } from "@/components/MyHomePanel";
import { HouseholdContinuityHub } from "@/components/HouseholdContinuityHub";
import { recordLocalEvent } from "@/lib/localEvents";
import { DEMO_SCENARIOS, getPostServicePulse } from "@/lib/lifecyclePulse";
import {
  MONTH_NAMES,
  getTodayLocalCalendarDate,
  validateApproximateMonthYearInput,
  validateApproximateWeeksInput,
  validateExactDateInput,
} from "@/lib/dateValidation";
import type {
  AnchorContext,
  DateMethod,
  EntryPath,
  HomeType,
  OwnershipType,
  ServiceCategory,
} from "@/types/anchor";

const CATEGORY_OPTIONS: ReadonlyArray<{ value: ServiceCategory; label: string }> = [
  { value: "ac", label: "AC" },
  { value: "plumbing", label: "Plumbing" },
  { value: "electrical", label: "Electrical" },
  { value: "appliance_repair", label: "Appliance repair" },
  { value: "cleaning", label: "Cleaning" },
  { value: "painting", label: "Painting" },
  { value: "salon_beauty", label: "Salon/Beauty" },
  { value: "other", label: "Other" },
];

const DATE_METHOD_OPTIONS: ReadonlyArray<{
  value: DateMethod;
  label: string;
  helper: string;
}> = [
  {
    value: "exact",
    label: "Exact date",
    helper: "Enter the service date",
  },
  {
    value: "approximate",
    label: "Approximate date",
    helper: "About N weeks ago or month/year",
  },
  {
    value: "unknown",
    label: "I don't remember",
    helper: "Skip date and continue",
  },
  {
    value: "not_recent",
    label: "I haven't used Urban Company recently",
    helper: "Continue without a recent booking",
  },
];

const OWNERSHIP_OPTIONS: ReadonlyArray<{ value: OwnershipType; label: string }> = [
  { value: "owned", label: "Owned" },
  { value: "rented", label: "Rented" },
];

const HOME_TYPE_OPTIONS: ReadonlyArray<{ value: HomeType; label: string }> = [
  { value: "apartment", label: "Apartment" },
  { value: "independent_house", label: "Independent house" },
];

const ENTRY_PATH_OPTIONS: ReadonlyArray<{
  value: EntryPath;
  title: string;
  subtitle: string;
}> = [
  {
    value: "attention",
    title: "Something at home needs attention.",
    subtitle: "Start with an issue, repair, or check you already have in mind.",
  },
  {
    value: "not_sure",
    title: "I'm not sure what my home needs next.",
    subtitle: "Start from your home context without a specific task yet.",
  },
];

function getCategoryLabel(category: ServiceCategory | null): string {
  if (!category) return "Not specified";
  return CATEGORY_OPTIONS.find((item) => item.value === category)?.label ?? category;
}

function getOwnershipLabel(ownership?: OwnershipType): string {
  if (!ownership) return "Not specified";
  return OWNERSHIP_OPTIONS.find((item) => item.value === ownership)?.label ?? ownership;
}

function getHomeTypeLabel(homeType?: HomeType): string {
  if (!homeType) return "Not specified";
  return HOME_TYPE_OPTIONS.find((item) => item.value === homeType)?.label ?? homeType;
}

export function AnchorScreen() {
  useEffect(() => {
    recordLocalEvent("session_started");
  }, []);

  const [aboutOpen, setAboutOpen] = useState(false);
  const [myHomeOpen, setMyHomeOpen] = useState(false);

  const [category, setCategory] = useState<ServiceCategory | null>(null);
  const [dateMethod, setDateMethod] = useState<DateMethod>("exact");

  const [exactDay, setExactDay] = useState("");
  const [exactMonth, setExactMonth] = useState("");
  const [exactYear, setExactYear] = useState("");

  const [approxKind, setApproxKind] = useState<"weeks_ago" | "month_year">("weeks_ago");
  const [approxWeeks, setApproxWeeks] = useState("");
  const [approxMonth, setApproxMonth] = useState("");
  const [approxYear, setApproxYear] = useState("");

  const [ownership, setOwnership] = useState<OwnershipType | undefined>(undefined);
  const [homeType, setHomeType] = useState<HomeType | undefined>(undefined);

  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [selectedEntryPath, setSelectedEntryPath] = useState<EntryPath | null>(null);
  const [step, setStep] = useState<"anchor" | "discovery">("anchor");
  const [demoDescription, setDemoDescription] = useState("");

  const exactValidation = useMemo(() => {
    if (dateMethod !== "exact") return null;
    const anyFilled = Boolean(exactDay.trim() || exactMonth.trim() || exactYear.trim());
    const allFilled = Boolean(exactDay.trim() && exactMonth.trim() && exactYear.trim());
    if (!allFilled && !submitAttempted && !anyFilled) {
      return null;
    }
    if (!allFilled && !submitAttempted) {
      return null;
    }
    return validateExactDateInput({
      day: exactDay,
      month: exactMonth,
      year: exactYear,
    });
  }, [dateMethod, exactDay, exactMonth, exactYear, submitAttempted]);

  const approximateValidation = useMemo(() => {
    if (dateMethod !== "approximate") return null;
    if (approxKind === "weeks_ago") {
      if (!approxWeeks.trim() && !submitAttempted) {
        return null;
      }
      return validateApproximateWeeksInput(approxWeeks);
    }

    const allFilled = Boolean(approxMonth.trim() && approxYear.trim());
    if (!allFilled && !submitAttempted) {
      return null;
    }
    return validateApproximateMonthYearInput({
      month: approxMonth,
      year: approxYear,
    });
  }, [dateMethod, approxKind, approxWeeks, approxMonth, approxYear, submitAttempted]);

  const buildValidatedContext = (): AnchorContext | null => {
    if (dateMethod === "exact") {
      const result = validateExactDateInput({
        day: exactDay,
        month: exactMonth,
        year: exactYear,
      });
      if (!result.valid) {
        return null;
      }
      return {
        category,
        dateMethod: "exact",
        date: {
          method: "exact",
          exactDate: result.isoDate,
          elapsedDays: result.elapsedDays,
          displayLabel: result.displayLabel,
        },
        skipped: false,
        ownership,
        homeType,
      };
    }

    if (dateMethod === "approximate") {
      const result =
        approxKind === "weeks_ago"
          ? validateApproximateWeeksInput(approxWeeks)
          : validateApproximateMonthYearInput({
              month: approxMonth,
              year: approxYear,
            });
      if (!result.valid) {
        return null;
      }
      return {
        category,
        dateMethod: "approximate",
        date: {
          method: "approximate",
          approximate: result.approximate,
          displayLabel: result.displayLabel,
        },
        skipped: false,
        ownership,
        homeType,
      };
    }

    if (dateMethod === "unknown") {
      return {
        category,
        dateMethod: "unknown",
        date: {
          method: "unknown",
          displayLabel: "I don't remember",
        },
        skipped: true,
        ownership,
        homeType,
      };
    }

    return {
      category,
      dateMethod: "not_recent",
      date: {
        method: "not_recent",
        displayLabel: "Haven't used Urban Company recently",
      },
      skipped: true,
      ownership,
      homeType,
    };
  };

  const liveContext = buildValidatedContext();
  const activeContext = selectedEntryPath ? liveContext : null;
  const lifecyclePulse = getPostServicePulse(category, liveContext?.date);

  const handleSelectDateMethod = (nextMethod: DateMethod) => {
    setDateMethod(nextMethod);
    setSubmitAttempted(false);
    if (nextMethod === "exact" || nextMethod === "approximate") {
      setSelectedEntryPath(null);
    }
  };

  const handleUseToday = () => {
    const today = getTodayLocalCalendarDate();
    setExactDay(String(today.day));
    setExactMonth(String(today.month));
    setExactYear(String(today.year));
    setSubmitAttempted(false);
  };

  const handleClearExactDate = () => {
    setExactDay("");
    setExactMonth("");
    setExactYear("");
    setSubmitAttempted(false);
    setSelectedEntryPath(null);
  };

  const handleEntryClick = (path: EntryPath) => {
    setSubmitAttempted(true);
    const context = buildValidatedContext();
    if (!context) {
      setSelectedEntryPath(null);
      return;
    }
    setDemoDescription("");
    setSelectedEntryPath(path);
    recordLocalEvent(context.skipped ? "anchor_skipped" : "anchor_completed");
    setStep("discovery");
  };

  const handleDemoScenario = (scenario: (typeof DEMO_SCENARIOS)[number]) => {
    const today = getTodayLocalCalendarDate();
    const serviceDate = new Date(today.year, today.month - 1, today.day - scenario.daysAgo);
    setCategory(scenario.category);
    setDateMethod("exact");
    setExactDay(String(serviceDate.getDate()));
    setExactMonth(String(serviceDate.getMonth() + 1));
    setExactYear(String(serviceDate.getFullYear()));
    setSubmitAttempted(false);
    setDemoDescription(scenario.description);
    setSelectedEntryPath("attention");
    setStep("discovery");
  };

  return (
    <div className="min-h-screen bg-[#F4F7FF] text-[#14171F]">
      <div className="mx-auto flex w-full max-w-3xl flex-col px-4 py-6 sm:px-6 sm:py-10">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 pb-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2F5BEA] text-sm font-semibold text-white"
              >
                H
              </span>
              <h1 className="text-xl font-semibold tracking-tight text-[#14171F] sm:text-2xl">
                HomeNext
              </h1>
            </div>
            <p className="mt-1.5 text-sm text-[#5D6472]">
              Your home, taken care of. One decision at a time.
            </p>
          </div>

          <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMyHomeOpen(true)}
            className="shrink-0 rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#14171F] transition-colors hover:border-[#2F5BEA] hover:text-[#2F5BEA]"
          >
            🏠 My Home
          </button>
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="shrink-0 rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#14171F] transition-colors hover:border-[#2F5BEA] hover:text-[#2F5BEA]"
          >
            About &amp; Privacy
          </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="space-y-6">
                    {step === "discovery" && selectedEntryPath && activeContext ? (
            <DiscoveryScreen
              anchorContext={activeContext}
              entryPath={selectedEntryPath}
              initialDescription={demoDescription}
              onEditContext={() => {
                setDemoDescription("");
                setStep("anchor");
              }}
            />
          ) : (
            <>
              <section className="relative overflow-hidden rounded-[1.5rem] border border-[#E3E6EF] bg-gradient-to-br from-[#243F9B] via-[#315CEB] to-[#0E8F7E] p-6 text-white shadow-lg sm:p-8">
                <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full border border-white/15" />
                <div className="pointer-events-none absolute -right-2 -top-8 h-36 w-36 rounded-full border border-white/15" />
                <div className="relative max-w-xl">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/90">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F2C66D]" />
                    Your personal home guide
                  </span>
                  <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                    A little more care<br className="hidden sm:block" /> between service bookings.
                  </h2>
                  <p className="mt-3 max-w-lg text-sm leading-6 text-white/85 sm:text-base">
                    Stay aware of what your home may need next. Check in after a service, notice emerging needs, and get grounded guidance when something needs attention.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-2 text-xs font-medium">
                    <span className="rounded-full bg-white/15 px-3 py-1.5">01 · Understand</span>
                    <span className="rounded-full bg-white/15 px-3 py-1.5">02 · Decide</span>
                    <span className="rounded-full bg-white/15 px-3 py-1.5">03 · Take action</span>
                  </div>
                </div>
              </section>
              <HouseholdContinuityHub
                onOpenMyHome={() => setMyHomeOpen(true)}
                elapsedDays={lifecyclePulse?.elapsedDays ?? null}
                previousServiceLabel={category ? getCategoryLabel(category) : null}
              />
              <section
                aria-labelledby="demo-scenarios-heading"
                className="rounded-2xl border border-[#DCE5FF] bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">Try HomeNext in seconds</p>
                    <h3 id="demo-scenarios-heading" className="mt-1 text-base font-semibold text-[#14171F]">One-click demo scenarios</h3>
                    <p className="mt-1 text-xs leading-5 text-[#5D6472]">Each scenario preloads a previous-service timeline and a customer description. These are illustrative examples, not real customer records.</p>
                  </div>
                  <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold text-[#2F5BEA]">DEMO MODE</span>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  {DEMO_SCENARIOS.map((scenario) => (
                    <button
                      key={scenario.id}
                      type="button"
                      onClick={() => handleDemoScenario(scenario)}
                      className="rounded-xl border border-[#E3E6EF] bg-[#F8FAFF] p-3 text-left transition hover:border-[#2F5BEA] hover:bg-[#EEF2FF] focus:outline-none focus:ring-2 focus:ring-[#2F5BEA]"
                    >
                      <span className="block text-sm font-semibold text-[#14171F]">{scenario.label}</span>
                      <span className="mt-1 block text-xs leading-5 text-[#5D6472]">
                        {scenario.id === "electrical-safety" ? "Test the safety-first flow." : "Explore a proactive post-service check-in."}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
              <section
            aria-labelledby="anchor-heading"
            className="rounded-2xl border border-[#E3E6EF] bg-[#FFFFFF] p-5 shadow-xs sm:p-7"
          >
            <div className="border-b border-[#E3E6EF] pb-4">
              <h2
                id="anchor-heading"
                className="text-lg font-semibold text-[#14171F]"
              >
                Let’s start with your home
              </h2>
              <p
                data-testid="booking-disclaimer"
                className="mt-2 rounded-xl border border-[#E3E6EF] bg-[#F4F7FF]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#5D6472]"
              >
                Your previous booking can help add context, but it is optional. HomeNext is an independent prototype and is not connected to your Urban Company account.
              </p>
            </div>

            {/* 1. Service Category */}
            <div className="mt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-[#14171F]">
                  Previous service category
                </span>
                <span className="text-xs text-[#5D6472]">
                  {dateMethod === "not_recent"
                    ? "Optional when no recent booking"
                    : "Choose one if applicable"}
                </span>
              </div>

              <div
                role="group"
                aria-label="Previous service category"
                className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
              >
                {CATEGORY_OPTIONS.map((option) => {
                  const isSelected = category === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setCategory((prev) =>
                          prev === option.value ? null : option.value
                        )
                      }
                      className={`min-w-0 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                        isSelected
                          ? "border-[#2F5BEA] bg-[#2F5BEA]/[0.08] text-[#2F5BEA]"
                          : "border-[#E3E6EF] bg-[#FFFFFF] text-[#14171F] hover:border-[#5D6472]"
                      }`}
                    >
                      <span className="block truncate">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Date Options */}
            <div className="mt-7 border-t border-[#E3E6EF] pt-6">
              <span className="text-sm font-medium text-[#14171F]">
                When was this service?
              </span>

              <div
                role="group"
                aria-label="Service date options"
                className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              >
                {DATE_METHOD_OPTIONS.map((option) => {
                  const isSelected = dateMethod === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectDateMethod(option.value)}
                      className={`min-w-0 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                        isSelected
                          ? "border-[#2F5BEA] bg-[#2F5BEA]/[0.08]"
                          : "border-[#E3E6EF] bg-[#FFFFFF] hover:border-[#5D6472]"
                      }`}
                    >
                      <span
                        className={`block text-sm font-medium ${
                          isSelected ? "text-[#2F5BEA]" : "text-[#14171F]"
                        }`}
                      >
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#5D6472]">
                        {option.helper}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Exact Date Panel */}
              {dateMethod === "exact" && (
                <div className="mt-4 rounded-xl border border-[#E3E6EF] bg-[#F4F7FF]/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#5D6472]">
                      Enter local calendar date
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleUseToday}
                        className="rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#2F5BEA] transition-colors hover:border-[#2F5BEA]"
                      >
                        Use today
                      </button>
                      {(exactDay || exactMonth || exactYear) && (
                        <button
                          type="button"
                          onClick={handleClearExactDate}
                          className="rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#5D6472] transition-colors hover:text-[#14171F]"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="min-w-0">
                      <label
                        htmlFor="exact-day"
                        className="block text-xs font-medium text-[#5D6472]"
                      >
                        Day
                      </label>
                      <input
                        id="exact-day"
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        placeholder="DD"
                        value={exactDay}
                        onChange={(event) => setExactDay(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-2 text-sm text-[#14171F] placeholder:text-[#5D6472]/60 focus:border-[#2F5BEA] focus:outline-none"
                      />
                    </div>

                    <div className="min-w-0">
                      <label
                        htmlFor="exact-month"
                        className="block text-xs font-medium text-[#5D6472]"
                      >
                        Month
                      </label>
                      <select
                        id="exact-month"
                        value={exactMonth}
                        onChange={(event) => setExactMonth(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-2 text-sm text-[#14171F] focus:border-[#2F5BEA] focus:outline-none"
                      >
                        <option value="">Select month</option>
                        {MONTH_NAMES.map((name, index) => (
                          <option key={name} value={String(index + 1)}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="min-w-0">
                      <label
                        htmlFor="exact-year"
                        className="block text-xs font-medium text-[#5D6472]"
                      >
                        Year
                      </label>
                      <input
                        id="exact-year"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="YYYY"
                        value={exactYear}
                        onChange={(event) => setExactYear(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-2 text-sm text-[#14171F] placeholder:text-[#5D6472]/60 focus:border-[#2F5BEA] focus:outline-none"
                      />
                    </div>
                  </div>

                  {exactValidation && exactValidation.valid && (
                    <p
                      data-testid="exact-date-feedback"
                      className="mt-3 text-sm font-medium text-[#2F5BEA]"
                    >
                      Elapsed time: {exactValidation.displayLabel}
                    </p>
                  )}

                  {exactValidation && !exactValidation.valid && (
                    <p
                      role="alert"
                      data-testid="date-error"
                      className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                    >
                      {exactValidation.error}
                    </p>
                  )}
                </div>
              )}

              {/* Approximate Date Panel */}
              {dateMethod === "approximate" && (
                <div className="mt-4 rounded-xl border border-[#E3E6EF] bg-[#F4F7FF]/50 p-4">
                  <div
                    role="group"
                    aria-label="Approximate date format"
                    className="inline-flex w-full rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] p-1 sm:w-auto"
                  >
                    <button
                      type="button"
                      aria-pressed={approxKind === "weeks_ago"}
                      onClick={() => {
                        setApproxKind("weeks_ago");
                        setSubmitAttempted(false);
                      }}
                      className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-none ${
                        approxKind === "weeks_ago"
                          ? "bg-[#2F5BEA] text-white"
                          : "text-[#5D6472] hover:text-[#14171F]"
                      }`}
                    >
                      About N weeks ago
                    </button>
                    <button
                      type="button"
                      aria-pressed={approxKind === "month_year"}
                      onClick={() => {
                        setApproxKind("month_year");
                        setSubmitAttempted(false);
                      }}
                      className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-none ${
                        approxKind === "month_year"
                          ? "bg-[#2F5BEA] text-white"
                          : "text-[#5D6472] hover:text-[#14171F]"
                      }`}
                    >
                      Month / Year
                    </button>
                  </div>

                  {approxKind === "weeks_ago" ? (
                    <div className="mt-3">
                      <label
                        htmlFor="approx-weeks"
                        className="block text-xs font-medium text-[#5D6472]"
                      >
                        Approximately how many weeks ago?
                      </label>
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          id="approx-weeks"
                          type="text"
                          inputMode="numeric"
                          maxLength={3}
                          placeholder="e.g. 3"
                          value={approxWeeks}
                          onChange={(event) => setApproxWeeks(event.target.value)}
                          className="w-28 rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-2 text-sm text-[#14171F] placeholder:text-[#5D6472]/60 focus:border-[#2F5BEA] focus:outline-none"
                        />
                        <span className="text-sm text-[#5D6472]">weeks ago</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="min-w-0">
                        <label
                          htmlFor="approx-month"
                          className="block text-xs font-medium text-[#5D6472]"
                        >
                          Month
                        </label>
                        <select
                          id="approx-month"
                          value={approxMonth}
                          onChange={(event) => setApproxMonth(event.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-2 text-sm text-[#14171F] focus:border-[#2F5BEA] focus:outline-none"
                        >
                          <option value="">Select month</option>
                          {MONTH_NAMES.map((name, index) => (
                            <option key={name} value={String(index + 1)}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="approx-year"
                          className="block text-xs font-medium text-[#5D6472]"
                        >
                          Year
                        </label>
                        <input
                          id="approx-year"
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          placeholder="YYYY"
                          value={approxYear}
                          onChange={(event) => setApproxYear(event.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-2 text-sm text-[#14171F] placeholder:text-[#5D6472]/60 focus:border-[#2F5BEA] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {approximateValidation && approximateValidation.valid && (
                    <p
                      data-testid="approx-date-feedback"
                      className="mt-3 text-sm font-medium text-[#2F5BEA]"
                    >
                      Timeframe: {approximateValidation.displayLabel}
                    </p>
                  )}

                  {approximateValidation && !approximateValidation.valid && (
                    <p
                      role="alert"
                      data-testid="date-error"
                      className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                    >
                      {approximateValidation.error}
                    </p>
                  )}
                </div>
              )}

              {/* Skip options note */}
              {(dateMethod === "unknown" || dateMethod === "not_recent") && (
                <p
                  data-testid="skip-date-feedback"
                  className="mt-4 rounded-xl border border-[#E3E6EF] bg-[#F4F7FF]/50 px-4 py-3 text-sm text-[#5D6472]"
                >
                  {dateMethod === "unknown"
                    ? "No problem — you can continue without remembering the exact service date."
                    : "Got it — you can continue without a recent Urban Company booking."}
                </p>
              )}
            </div>

            {/* 90-day post-service lifecycle pulse */}
            {lifecyclePulse && (
              <section
                aria-labelledby="post-service-pulse-heading"
                data-testid="post-service-pulse"
                className="mt-7 rounded-2xl border border-[#BFE7DC] bg-gradient-to-br from-[#F0FBF7] to-[#F7FAFF] p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#DDF5ED] px-3 py-1 text-[10px] font-bold tracking-wider text-[#116B59]">{lifecyclePulse.eyebrow}</span>
                  <span className="text-xs font-semibold text-[#116B59]">{lifecyclePulse.elapsedDays} days since service</span>
                </div>
                <h3 id="post-service-pulse-heading" className="mt-3 text-base font-semibold text-[#14171F]">{lifecyclePulse.title}</h3>
                <p className="mt-1 text-sm leading-6 text-[#5D6472]">{lifecyclePulse.description}</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  {lifecyclePulse.items.map((item) => (
                    <article key={item.title} className="rounded-xl border border-[#DCEDE7] bg-white/90 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#116B59]">{item.category}</p>
                      <h4 className="mt-1 text-sm font-semibold text-[#14171F]">{item.title}</h4>
                      <p className="mt-1 text-xs leading-5 text-[#5D6472]">{item.description}</p>
                    </article>
                  ))}
                </div>
                <p className="mt-3 text-[11px] leading-5 text-[#5D6472]">Optional observations only. HomeNext does not infer that a service is due, create a booking, or recommend work without a current need.</p>
              </section>
            )}

            {/* 3. Optional Home Details */}
            <div className="mt-7 border-t border-[#E3E6EF] pt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-[#14171F]">
                  About your home{" "}
                  <span className="font-normal text-[#5D6472]">(Optional)</span>
                </span>
                <span className="text-xs text-[#5D6472]">
                  Click again to clear
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <span className="block text-xs font-medium text-[#5D6472]">
                    Ownership
                  </span>
                  <div
                    role="group"
                    aria-label="Ownership (optional)"
                    className="mt-2 grid grid-cols-2 gap-2"
                  >
                    {OWNERSHIP_OPTIONS.map((option) => {
                      const isSelected = ownership === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            setOwnership((prev) =>
                              prev === option.value ? undefined : option.value
                            )
                          }
                          className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                            isSelected
                              ? "border-[#2F5BEA] bg-[#2F5BEA]/[0.08] text-[#2F5BEA]"
                              : "border-[#E3E6EF] bg-[#FFFFFF] text-[#14171F] hover:border-[#5D6472]"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#5D6472]">
                    Home type
                  </span>
                  <div
                    role="group"
                    aria-label="Home type (optional)"
                    className="mt-2 grid grid-cols-2 gap-2"
                  >
                    {HOME_TYPE_OPTIONS.map((option) => {
                      const isSelected = homeType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            setHomeType((prev) =>
                              prev === option.value ? undefined : option.value
                            )
                          }
                          className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                            isSelected
                              ? "border-[#2F5BEA] bg-[#2F5BEA]/[0.08] text-[#2F5BEA]"
                              : "border-[#E3E6EF] bg-[#FFFFFF] text-[#14171F] hover:border-[#5D6472]"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Entry Path Selection */}
            <div className="mt-7 border-t border-[#E3E6EF] pt-6">
              <span className="text-sm font-medium text-[#14171F]">
                How would you like to begin?
              </span>

              <div
                role="group"
                aria-label="Choose how to continue"
                className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {ENTRY_PATH_OPTIONS.map((option) => {
                  const isSelected =
                    selectedEntryPath === option.value && activeContext !== null;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      data-testid={`entry-${option.value}`}
                      onClick={() => handleEntryClick(option.value)}
                      className={`flex min-w-0 flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                        isSelected
                          ? "border-[#2F5BEA] bg-[#2F5BEA]/[0.08] ring-1 ring-[#2F5BEA]"
                          : "border-[#E3E6EF] bg-[#FFFFFF] hover:border-[#2F5BEA]"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              isSelected ? "text-[#2F5BEA]" : "text-[#14171F]"
                            }`}
                          >
                            {option.title}
                          </span>
                          {isSelected && (
                            <span className="shrink-0 rounded-full bg-[#2F5BEA] px-2 py-0.5 text-[11px] font-medium text-white">
                              Selected
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#5D6472]">
                          {option.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Slice 1 Selected State Readout (strictly factual AnchorContext + EntryPath, no AI/recommendations) */}
          {selectedEntryPath && activeContext && (
            <section
              aria-live="polite"
              data-testid="selected-anchor-summary"
              className="rounded-2xl border border-[#2F5BEA]/40 bg-[#FFFFFF] p-5 shadow-xs sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">
                    Context ready
                  </p>
                  <h3 className="mt-0.5 text-base font-semibold text-[#14171F]">
                    {selectedEntryPath === "attention"
                      ? "Something at home needs attention."
                      : "I'm not sure what my home needs next."}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep("discovery")}
                    className="rounded-lg bg-[#2F5BEA] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2448C4]"
                  >
                    Continue to Discovery
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEntryPath(null)}
                    className="rounded-lg border border-[#E3E6EF] px-3 py-1.5 text-xs font-medium text-[#5D6472] transition-colors hover:border-[#14171F] hover:text-[#14171F]"
                  >
                    Clear selection
                  </button>
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E3E6EF] pt-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#5D6472]">Entry path</dt>
                  <dd className="mt-0.5 font-medium text-[#14171F]">
                    {selectedEntryPath}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5D6472]">Service category</dt>
                  <dd className="mt-0.5 font-medium text-[#14171F]">
                    {getCategoryLabel(activeContext.category)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5D6472]">Timing</dt>
                  <dd className="mt-0.5 font-medium text-[#14171F]">
                    {activeContext.date.displayLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5D6472]">Anchor step</dt>
                  <dd className="mt-0.5 font-medium text-[#14171F]">
                    {activeContext.skipped
                      ? `Skipped (${activeContext.dateMethod})`
                      : `Provided (${activeContext.dateMethod})`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5D6472]">Ownership</dt>
                  <dd className="mt-0.5 font-medium text-[#14171F]">
                    {getOwnershipLabel(activeContext.ownership)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5D6472]">Home type</dt>
                  <dd className="mt-0.5 font-medium text-[#14171F]">
                    {getHomeTypeLabel(activeContext.homeType)}
                  </dd>
                </div>
              </dl>
            </section>
          )}
            </>
          )}
        </main>
      </div>

      <AboutPrivacyModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <MyHomePanel open={myHomeOpen} onClose={() => setMyHomeOpen(false)} />
    </div>
  );
}
