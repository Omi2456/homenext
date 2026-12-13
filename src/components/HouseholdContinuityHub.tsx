"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { type HomeNeed } from "@/components/MyHomePanel";
import { recordLocalEvent } from "@/lib/localEvents";
import { HouseholdChatAssistant } from "@/components/HouseholdChatAssistant";
import { HouseholdFollowThrough } from "@/components/HouseholdFollowThrough";
import { HouseholdActionPlanner } from "@/components/HouseholdActionPlanner";

const STORAGE_KEY = "homenext.my-home.v1";

function localDateAfter(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function readNeeds(): HomeNeed[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) =>
      item && typeof item.id === "string" && typeof item.title === "string"
    ) as HomeNeed[] : [];
  } catch {
    return [];
  }
}

function daysLabel(days: number | null): string {
  if (days === null) return "Your 90-day home-care journey";
  if (days <= 90) return `Day ${days} of 90`;
  return "Your next chapter";
}

export function HouseholdContinuityHub({
  onOpenMyHome,
  elapsedDays,
  previousServiceLabel,
}: {
  onOpenMyHome: () => void;
  elapsedDays: number | null;
  previousServiceLabel: string | null;
}) {
  const [needs, setNeeds] = useState<HomeNeed[]>([]);
  const [message, setMessage] = useState("");
  const [fineForNow, setFineForNow] = useState(false);

  const notify = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 2800);
  };

  const refresh = useCallback(() => setNeeds(readNeeds()), []);

  useEffect(() => {
    refresh();
    const onStorage = () => refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onStorage);
    window.addEventListener("homenext:needs-updated", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onStorage);
      window.removeEventListener("homenext:needs-updated", onStorage);
    };
  }, [refresh]);

  const openNeeds = useMemo(() => needs.filter((item) => item.status !== "resolved"), [needs]);
  const dueCount = useMemo(() => {
    const today = localDateAfter(0);
    return openNeeds.filter((item) => item.revisitDate && item.revisitDate <= today).length;
  }, [openNeeds]);

  const copyBrief = async (item: HomeNeed) => {
    const brief = [
      "HomeNext service brief",
      `Household need: ${item.title}`,
      `Category: ${item.category}`,
      `Customer note: ${item.nextStep}`,
      "Timing: To be decided by the customer",
      "This is a customer-prepared summary, not a booking or diagnosis.",
    ].join("\n");
    try {
      await navigator.clipboard.writeText(brief);
      recordLocalEvent("service_brief_copied");
      notify("📋 Service brief copied. You can edit it before sharing.");
    } catch {
      notify("Clipboard unavailable. Open My Home to review the task details.");
    }
  };

  const markEverythingFine = () => {
    setFineForNow(true);
    notify("🌿 All good. No task or service has been created.");
    recordLocalEvent("ninety_day_checkin_completed");
  };

  const progress = elapsedDays === null ? 0 : Math.min(100, Math.max(0, (elapsedDays / 90) * 100));
  const stageCopy = elapsedDays === null
    ? "Add an optional previous-service date above to personalise the timeline."
    : elapsedDays <= 7
      ? "Settle in: check whether the last service resolved the original need."
      : elapsedDays <= 30
        ? "Stay aware: capture any other household task you genuinely want to handle."
        : elapsedDays <= 60
          ? "Organise: revisit pending needs when the timing feels right."
          : elapsedDays <= 90
            ? "Your 90-day window is still open. Take action only if a real need exists."
            : "The first 90 days have passed. You can still use HomeNext to organise current needs.";

  return (
    <section aria-labelledby="continuity-hub-title" data-testid="household-continuity-hub" className="hn-continuity-enter rounded-2xl border border-[#DCE5FF] bg-gradient-to-br from-white via-[#FBFCFF] to-[#F5F8FF] p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2F5BEA]">Your home, over time</p>
          <h3 id="continuity-hub-title" className="mt-1 text-xl font-semibold text-[#14171F]">What would you like to take care of?</h3>
          <p className="mt-1 text-sm leading-6 text-[#5D6472]">Keep track of real household needs, pick them up when you're ready, and prepare the details before exploring a service.</p>
        </div>
        <button type="button" onClick={onOpenMyHome} className="rounded-lg border border-[#DCE5FF] bg-[#F4F7FF] px-3 py-2 text-xs font-semibold text-[#2F5BEA]">🏠 My Home · {needs.length} saved</button>
      </div>

      <div className="mt-5 rounded-xl border border-[#BFD0FF] bg-gradient-to-r from-[#EAF0FF] via-[#F4F7FF] to-[#E8F8F2] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#2F5BEA]">{daysLabel(elapsedDays)}</p>
            <p className="mt-1 text-sm font-semibold text-[#14171F]">{previousServiceLabel ? `Last service: ${previousServiceLabel}` : "A simple plan for the days between services"}</p>
          </div>
          {elapsedDays !== null && <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#2F5BEA]">{Math.max(0, 90 - elapsedDays)} days left in window</span>}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
          <div className="hn-progress-fill h-full rounded-full bg-gradient-to-r from-[#2F5BEA] to-[#0E8F7E]" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-2 text-xs leading-5 text-[#5D6472]">{stageCopy}</p>
        <div className="mt-3 grid grid-cols-4 gap-1 text-center text-[10px] font-medium text-[#5D6472]">
          <span className={elapsedDays !== null && elapsedDays <= 7 ? "text-[#2F5BEA]" : ""}>Settle in</span>
          <span className={elapsedDays !== null && elapsedDays > 7 && elapsedDays <= 30 ? "text-[#2F5BEA]" : ""}>Discover</span>
          <span className={elapsedDays !== null && elapsedDays > 30 && elapsedDays <= 60 ? "text-[#2F5BEA]" : ""}>Organise</span>
          <span className={elapsedDays !== null && elapsedDays > 60 && elapsedDays <= 90 ? "text-[#2F5BEA]" : ""}>Take action</span>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={onOpenMyHome} className="hn-choice-card rounded-xl border border-[#B9DCCF] bg-gradient-to-br from-[#EAF8F1] to-[#F7FCF9] px-4 py-3 text-left text-sm font-semibold text-[#155C48] shadow-sm hover:shadow-md">
          <span className="block">🗂️ Open My Home</span><span className="mt-1 block text-xs font-normal text-[#5D6472]">View {openNeeds.length} open · {dueCount} alerts due</span>
        </button>
        <button type="button" onClick={markEverythingFine} className="rounded-xl border border-[#E7D8FF] bg-gradient-to-br from-[#F4EDFF] to-[#FCFAFF] px-4 py-3 text-left text-sm font-semibold text-[#6541A5] shadow-sm hover:shadow-md">
          <span className="block">✓ Everything is fine</span><span className="mt-1 block text-xs font-normal text-[#5D6472]">No task or service needed now</span>
        </button>
      </div>
      {previousServiceLabel && <HouseholdFollowThrough previousServiceLabel={previousServiceLabel} onAddTask={() => document.getElementById("chat-add-task")?.click()} />}
      <HouseholdActionPlanner onOpenMyHome={onOpenMyHome} />
      <HouseholdChatAssistant openTasks={openNeeds.map((item) => item.title)} onBackToMain={() => window.scrollTo({ top: 0, behavior: "smooth" })} />


      {openNeeds.length > 0 && (
        <div className="mt-5 border-t border-[#E3E6EF] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#14171F]">Pick up where you left off</h4>
            <button type="button" onClick={onOpenMyHome} className="text-xs font-semibold text-[#2F5BEA] underline underline-offset-2">See all tasks</button>
          </div>
          <div className="mt-3 space-y-2">
            {openNeeds.slice(0, 2).map((item) => (
              <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E3E6EF] bg-white p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#14171F]">{item.title}</p>
                  <p className="mt-0.5 text-xs text-[#5D6472]">{item.category} · {item.status === "in_progress" ? "In progress" : "Planned"}{item.revisitDate ? ` · Revisit ${item.revisitDate}` : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void copyBrief(item)} className="rounded-lg border border-[#DCE5FF] bg-[#F4F7FF] px-3 py-2 text-xs font-semibold text-[#2F5BEA]">Copy service brief</button>
                  <a href="https://www.urbancompany.com/" target="_blank" rel="noreferrer" onClick={() => recordLocalEvent("urban_company_cta_clicked")} className="rounded-lg bg-[#2F5BEA] px-3 py-2 text-xs font-semibold text-white">Explore Urban Company</a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {message && <p role="status" aria-live="polite" className="hn-toast-pop mt-3 rounded-xl border border-[#BDE9D9] bg-[#EAF8F3] px-3 py-3 text-xs font-semibold leading-5 text-[#116B59] shadow-sm">{message}</p>}
      {fineForNow && <p className="sr-only" aria-live="polite">No action selected. No task was created.</p>}
      <p className="mt-4 text-[11px] leading-5 text-[#7A8190]">Reminders are shown when you return to HomeNext on this device. They are not push notifications. Your task list stays in this browser and can be cleared in My Home.</p>
    </section>
  );
}
