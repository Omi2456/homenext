"use client";

import { useEffect, useMemo, useState } from "react";
import { type HomeNeed } from "@/components/MyHomePanel";
import { recordLocalEvent } from "@/lib/localEvents";

const NEEDS_KEY = "homenext.my-home.v1";
const PLAN_KEY = "homenext.action-plan.v1";
type Plan = Record<string, number>;

function readNeeds(): HomeNeed[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(NEEDS_KEY) || "[]");
    return Array.isArray(value) ? value.filter((item) => item && typeof item.id === "string" && typeof item.title === "string") as HomeNeed[] : [];
  } catch { return []; }
}
function readPlan(): Plan {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PLAN_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value as Plan : {};
  } catch { return {}; }
}

export function HouseholdActionPlanner({ onOpenMyHome }: { onOpenMyHome: () => void }) {
  const [needs, setNeeds] = useState<HomeNeed[]>([]);
  const [plan, setPlan] = useState<Plan>({});
  const [expanded, setExpanded] = useState(false);

  const refresh = () => {
    setNeeds(readNeeds().filter((item) => item.status !== "resolved"));
    setPlan(readPlan());
  };
  useEffect(() => {
    refresh();
    const update = () => refresh();
    window.addEventListener("focus", update);
    window.addEventListener("storage", update);
    window.addEventListener("homenext:needs-updated", update);
    return () => {
      window.removeEventListener("focus", update);
      window.removeEventListener("storage", update);
      window.removeEventListener("homenext:needs-updated", update);
    };
  }, []);

  const arranged = useMemo(() => [...needs].sort((a,b) => (plan[a.id] ?? 0) - (plan[b.id] ?? 0)), [needs, plan]);
  const setWeek = (id: string, week: number) => {
    const next = { ...plan, [id]: week };
    setPlan(next);
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(next)); } catch { /* Optional planning view. */ }
    recordLocalEvent("action_plan_updated");
  };

  return (
    <section className="mt-5 rounded-2xl border border-[#D9C9FF] bg-gradient-to-br from-[#F4EEFF] via-[#F9F7FF] to-[#EEF7FF] p-4 sm:p-5" data-testid="household-action-planner">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#7450C8]">Make a gentle plan</p>
          <h4 className="mt-1 text-base font-semibold text-[#14171F]">Organise my next 30 days</h4>
          <p className="mt-1 text-xs leading-5 text-[#687184]">Arrange only the tasks you've saved. You choose the timing, and empty weeks are perfectly fine.</p>
        </div>
        <button type="button" onClick={() => setExpanded((value) => !value)} className="rounded-lg border border-[#D9C9FF] bg-white px-3 py-2 text-xs font-semibold text-[#7450C8]">{expanded ? "Hide planner" : "Open planner"}</button>
      </div>
      {expanded && (
        <div className="mt-4 space-y-3">
          {arranged.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#C8D2E8] bg-white p-4 text-center">
              <p className="text-sm font-medium text-[#303747]">No open tasks to plan yet.</p>
              <p className="mt-1 text-xs text-[#687184]">Add a genuine household need or leave your plan empty.</p>
              <button type="button" onClick={onOpenMyHome} className="mt-2 text-xs font-semibold text-[#2F5BEA] underline">Open My Home</button>
            </div>
          ) : (
            <>
              {arranged.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E1E7F2] bg-white p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#303747]">{item.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#687184]">{item.category}</p>
                  </div>
                  <label className="text-xs text-[#5D6472]">Plan for
                    <select value={plan[item.id] ?? 0} onChange={(event) => setWeek(item.id, Number(event.target.value))} className="ml-2 rounded-lg border border-[#DCE5FF] bg-white px-2 py-2 text-xs text-[#303747]">
                      <option value={0}>Not scheduled</option><option value={1}>Week 1</option><option value={2}>Week 2</option><option value={3}>Week 3</option><option value={4}>Week 4</option>
                    </select>
                  </label>
                </div>
              ))}
              <div className="grid gap-2 sm:grid-cols-4">
                {[1,2,3,4].map((week) => {
                  const count = arranged.filter((item) => plan[item.id] === week).length;
                  return <div key={week} className="rounded-xl border border-[#D9C9FF] bg-gradient-to-br from-[#F8F3FF] to-white p-3"><p className="text-[10px] font-semibold uppercase text-[#7450C8]">Week {week}</p><p className="mt-1 text-xl font-semibold text-[#14171F]">{count}</p><p className="text-[10px] text-[#687184]">{count === 1 ? "task planned" : "tasks planned"}</p></div>;
                })}
              </div>
              <p className="text-[10px] leading-4 text-[#7A8190]">This is a personal organiser, not a maintenance schedule or booking calendar. Your plan stays on this device.</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
