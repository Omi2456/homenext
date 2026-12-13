const STORAGE_KEY = "homenext.events.v1";

export const LOCAL_EVENT_NAMES = [
  "session_started",
  "anchor_skipped",
  "anchor_completed",
  "questions_answered",
  "action_selected",
  "cannot_assess_shown",
  "service_brief_copied",
  "urban_company_cta_clicked",
  "need_saved",
  "assessment_completed",
  "ninety_day_checkin_completed",
  "repeat_booking_self_reported",
  "chat_message_sent",
  "chat_reply_received",
  "service_followthrough_submitted",
  "service_followthrough_need_saved",
  "service_followthrough_completed",
  "action_plan_updated",
] as const;

export type LocalEventName = (typeof LOCAL_EVENT_NAMES)[number];
export type LocalEventCounts = Record<LocalEventName, number>;

export function recordLocalEvent(name: LocalEventName): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const current = parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
    const counts = current[name];
    current[name] = (typeof counts === "number" && Number.isFinite(counts) && counts >= 0 ? counts : 0) + 1;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Aggregate analytics are optional and must never block the product flow.
  }
}

export function getLocalEventCounts(): LocalEventCounts {
  const counts = Object.fromEntries(LOCAL_EVENT_NAMES.map((name) => [name, 0])) as LocalEventCounts;
  if (typeof window === "undefined") return counts;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return counts;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return counts;
    for (const name of LOCAL_EVENT_NAMES) {
      const value = (parsed as Record<string, unknown>)[name];
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) counts[name] = Math.floor(value);
    }
  } catch {
    // Return zeroed counts if browser storage is unavailable or malformed.
  }
  return counts;
}

export function formatLocalEventExport(): string {
  return JSON.stringify({
    exportedAt: new Date().toISOString(),
    scope: "Anonymous aggregate event counts stored only in this browser",
    counts: getLocalEventCounts(),
  }, null, 2);
}
