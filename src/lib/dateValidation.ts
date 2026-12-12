import type { ApproximateDateInput } from "@/types/anchor";

export interface LocalCalendarDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MS_PER_DAY = 86_400_000;

/**
 * Reads the user's current local calendar date (year, month, day) rather than
 * UTC timestamps so midnight boundaries match the user's local clock.
 */
export function getTodayLocalCalendarDate(now: Date = new Date()): LocalCalendarDate {
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function toUtcDayNumber(date: LocalCalendarDate): number {
  return Math.floor(Date.UTC(date.year, date.month - 1, date.day) / MS_PER_DAY);
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

export function formatIsoCalendarDate(date: LocalCalendarDate): string {
  const yyyy = String(date.year).padStart(4, "0");
  const mm = String(date.month).padStart(2, "0");
  const dd = String(date.day).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function formatElapsedDaysLabel(elapsedDays: number): string {
  const safeDays = Math.max(0, elapsedDays);
  if (safeDays === 0) {
    return "Today (0 days)";
  }
  if (safeDays === 1) {
    return "1 day ago";
  }
  return `${safeDays} days ago`;
}

function parseStrictPositiveInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

export type ExactDateValidationResult =
  | {
      valid: true;
      isoDate: string;
      elapsedDays: number;
      displayLabel: string;
    }
  | {
      valid: false;
      error: string;
    };

export function validateExactDateInput(
  input: { day: string; month: string; year: string },
  today: LocalCalendarDate = getTodayLocalCalendarDate()
): ExactDateValidationResult {
  if (!input.day.trim() || !input.month.trim() || !input.year.trim()) {
    return {
      valid: false,
      error: "Please enter day, month, and year, or choose one of the options below.",
    };
  }

  const day = parseStrictPositiveInt(input.day);
  const month = parseStrictPositiveInt(input.month);
  const year = parseStrictPositiveInt(input.year);

  if (day === null || month === null || year === null) {
    return {
      valid: false,
      error: "Please enter a valid numeric day, month, and 4-digit year.",
    };
  }

  if (year < 1950 || input.year.trim().length !== 4) {
    return {
      valid: false,
      error: "Please enter a valid 4-digit year (1950 or later).",
    };
  }

  if (month < 1 || month > 12) {
    return {
      valid: false,
      error: "Please select a valid month.",
    };
  }

  if (!isValidCalendarDate(year, month, day)) {
    const maxDays = getDaysInMonth(year, month);
    const monthName = MONTH_NAMES[month - 1];
    return {
      valid: false,
      error: `${day} ${monthName} ${year} is not a valid calendar date (${monthName} ${year} has ${maxDays} days).`,
    };
  }

  const candidateDayNumber = toUtcDayNumber({ year, month, day });
  const todayDayNumber = toUtcDayNumber(today);

  if (candidateDayNumber > todayDayNumber) {
    return {
      valid: false,
      error: "Future dates are not allowed. Please enter today or an earlier date.",
    };
  }

  const elapsedDays = Math.max(0, todayDayNumber - candidateDayNumber);

  return {
    valid: true,
    isoDate: formatIsoCalendarDate({ year, month, day }),
    elapsedDays,
    displayLabel: formatElapsedDaysLabel(elapsedDays),
  };
}

export type ApproximateDateValidationResult =
  | {
      valid: true;
      approximate: ApproximateDateInput;
      displayLabel: string;
    }
  | {
      valid: false;
      error: string;
    };

export function validateApproximateWeeksInput(
  weeksRaw: string
): ApproximateDateValidationResult {
  if (!weeksRaw.trim()) {
    return {
      valid: false,
      error: "Please enter approximately how many weeks ago.",
    };
  }

  const weeksAgo = parseStrictPositiveInt(weeksRaw);
  if (weeksAgo === null || weeksAgo < 1 || weeksAgo > 520) {
    return {
      valid: false,
      error: "Enter a whole number of weeks between 1 and 520.",
    };
  }

  return {
    valid: true,
    approximate: { kind: "weeks_ago", weeksAgo },
    displayLabel: weeksAgo === 1 ? "About 1 week ago" : `About ${weeksAgo} weeks ago`,
  };
}

export function validateApproximateMonthYearInput(
  input: { month: string; year: string },
  today: LocalCalendarDate = getTodayLocalCalendarDate()
): ApproximateDateValidationResult {
  if (!input.month.trim() || !input.year.trim()) {
    return {
      valid: false,
      error: "Please choose both month and year.",
    };
  }

  const month = parseStrictPositiveInt(input.month);
  const year = parseStrictPositiveInt(input.year);

  if (month === null || month < 1 || month > 12) {
    return {
      valid: false,
      error: "Please select a valid month.",
    };
  }

  if (year === null || input.year.trim().length !== 4 || year < 1950) {
    return {
      valid: false,
      error: "Please enter a valid 4-digit year (1950 or later).",
    };
  }

  if (year > today.year || (year === today.year && month > today.month)) {
    return {
      valid: false,
      error: "Future month and year cannot be selected.",
    };
  }

  return {
    valid: true,
    approximate: { kind: "month_year", month, year },
    displayLabel: `Around ${MONTH_NAMES[month - 1]} ${year}`,
  };
}
