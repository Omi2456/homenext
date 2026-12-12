export type EntryPath = "attention" | "not_sure";

export type ServiceCategory =
  | "ac"
  | "plumbing"
  | "electrical"
  | "appliance_repair"
  | "cleaning"
  | "painting"
  | "salon_beauty"
  | "other";

export type Category = ServiceCategory;

export type DateMethod = "exact" | "approximate" | "unknown" | "not_recent";

export type OwnershipType = "owned" | "rented";

export type HomeType = "apartment" | "independent_house";

export type ApproximateDateInput =
  | {
      kind: "weeks_ago";
      weeksAgo: number;
    }
  | {
      kind: "month_year";
      month: number;
      year: number;
    };

export interface AnchorDateInfo {
  method: DateMethod;
  /** Local calendar date formatted as YYYY-MM-DD when method is "exact". */
  exactDate?: string;
  /** Whole local calendar days elapsed (0 for today) when method is "exact". */
  elapsedDays?: number;
  /** Approximate timeframe when method is "approximate". */
  approximate?: ApproximateDateInput;
  /** Human-readable representation without false precision. */
  displayLabel: string;
}

export interface AnchorContext {
  category: ServiceCategory | null;
  dateMethod: DateMethod;
  date: AnchorDateInfo;
  skipped: boolean;
  ownership?: OwnershipType;
  homeType?: HomeType;
}
