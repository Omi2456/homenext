"use client";

import { useEffect, useState } from "react";
import { saveHomeNeed } from "@/components/MyHomePanel";
import { recordLocalEvent } from "@/lib/localEvents";

type Outcome = "resolved" | "partial" | "unresolved";
const KEY = "homenext.service-followthrough.v1";

export function HouseholdFollowThrough({ previousServiceLabel, onAddTask }: { previousServiceLabel: string | null; onAddTask: () => void }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const value = JSON.parse(raw) as { outcome?: Outcome; completed?: boolean };
        if (["resolved", "partial", "unresolved"].includes(String(value.outcome))) setOutcome(value.outcome ?? null);
        setCompleted(Boolean(value.completed));
      }
    } catch { /* Optional local check-in history. */ }
  }, []);

  const choose = (value: Outcome) => {
    setOutcome(value);
    setSaved(false);
    setCompleted(false);
    try { localStorage.setItem(KEY, JSON.stringify({ outcome: value, completed: false, updatedAt: new Date().toISOString() })); } catch { /* Optional local history. */ }
    recordLocalEvent("service_followthrough_submitted");
  };

  const saveFollowUp = () => {
    if (!note.trim() || !outcome || outcome === "resolved") return;
    const ok = saveHomeNeed({
      title: `Follow-up: ${previousServiceLabel || "previous service"}`,
      category: previousServiceLabel || "Other",
      nextStep: note.trim(),
      revisitDate: "",
    });
    if (!ok) return;
    setSaved(true);
    recordLocalEvent("service_followthrough_need_saved");
  };

  const finish = () => {
    setCompleted(true);
    try { localStorage.setItem(KEY, JSON.stringify({ outcome, completed: true, updatedAt: new Date().toISOString() })); } catch { /* Optional local history. */ }
    recordLocalEvent("service_followthrough_completed");
  };

  return (
    <section className="mt-5 rounded-2xl border border-[#F1D7A8] bg-gradient-to-br from-[#FFF7E8] via-white to-[#FFF9F0] p-4 sm:p-5" aria-labelledby="followthrough-title" data-testid="service-followthrough">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#A66A16]">Close the loop</p>
          <h4 id="followthrough-title" className="mt-1 text-base font-semibold text-[#14171F]">How did your last service work out?</h4>
          <p className="mt-1 text-xs leading-5 text-[#687184]">{previousServiceLabel ? `Thinking about your ${previousServiceLabel} service — ` : ""}your feedback helps you decide what, if anything, to do next.</p>
        </div>
        {completed && <span className="rounded-full bg-[#EAF8F3] px-2.5 py-1 text-[10px] font-semibold text-[#116B59]">Check-in saved</span>}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <button type="button" onClick={() => choose("resolved")} className={`rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors ${outcome === "resolved" ? "border-[#0E8F7E] bg-[#EAF8F3] text-[#116B59]" : "border-[#E3E6EF] bg-[#FAFBFE] text-[#303747] hover:border-[#0E8F7E]"}`}>✓ Everything was resolved</button>
        <button type="button" onClick={() => choose("partial")} className={`rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors ${outcome === "partial" ? "border-[#D69A32] bg-[#FFF8E8] text-[#805711]" : "border-[#E3E6EF] bg-[#FAFBFE] text-[#303747] hover:border-[#D69A32]"}`}>◐ Partially resolved</button>
        <button type="button" onClick={() => choose("unresolved")} className={`rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors ${outcome === "unresolved" ? "border-[#C76B6B] bg-[#FFF2F2] text-[#8B3C3C]" : "border-[#E3E6EF] bg-[#FAFBFE] text-[#303747] hover:border-[#C76B6B]"}`}>! I still need help</button>
      </div>
      {outcome === "resolved" && (
        <div className="mt-3 rounded-xl bg-[#F0FBF7] p-3">
          <p className="text-sm font-medium text-[#116B59]">Glad to hear it. No follow-up task has been created.</p>
          <p className="mt-1 text-xs text-[#5D6472]">If another household need comes to mind, you can add it when you're ready.</p>
          <button type="button" onClick={() => { finish(); onAddTask(); }} className="mt-2 rounded-lg border border-[#BDE9D9] bg-white px-3 py-2 text-xs font-semibold text-[#116B59]">Add another household task</button>
          <button type="button" onClick={finish} className="ml-2 mt-2 px-2 py-2 text-xs text-[#5D6472] underline">That's all for now</button>
        </div>
      )}
      {(outcome === "partial" || outcome === "unresolved") && (
        <div className="mt-3 rounded-xl bg-[#FFF9EF] p-3">
          <label className="block text-xs font-medium text-[#6B552E]">What still needs attention? (optional)
            <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={240} rows={2} placeholder="Describe what remains, in your own words" className="mt-1 w-full rounded-lg border border-[#E8D9B9] bg-white px-3 py-2 text-sm text-[#303747]" />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={!note.trim()} onClick={saveFollowUp} className="rounded-lg bg-[#805711] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Save follow-up to My Home</button>
            <button type="button" onClick={finish} className="rounded-lg border border-[#E8D9B9] bg-white px-3 py-2 text-xs font-semibold text-[#6B552E]">Done for now</button>
          </div>
          {saved && <p role="status" className="mt-2 text-xs text-[#116B59]">Your note has been saved to My Home. You decide what to do next.</p>}
        </div>
      )}
    </section>
  );
}
