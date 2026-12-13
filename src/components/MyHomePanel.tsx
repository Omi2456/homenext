"use client";

import { useEffect, useMemo, useState } from "react";
import { getHomeOverviewCounts } from "@/lib/homeOverview";

export type HomeNeedStatus = "pending" | "in_progress" | "resolved";

export interface HomeNeed {
  id: string;
  title: string;
  category: string;
  nextStep: string;
  status: HomeNeedStatus;
  createdAt: string;
  revisitDate: string;
}

const STORAGE_KEY = "homenext.my-home.v1";
const LAST_ADDED_KEY = "homenext.my-home.last-added";

function readItems(): HomeNeed[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) =>
      item && typeof item.id === "string" && typeof item.title === "string"
    ) as HomeNeed[] : [];
  } catch {
    return [];
  }
}

function writeItems(items: HomeNeed[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    // Storage may be unavailable or full; do not claim the item was saved.
    return false;
  }
}

export function saveHomeNeed(input: Pick<HomeNeed, "title" | "category" | "nextStep"> & { revisitDate?: string }): boolean {
  if (typeof window === "undefined") return false;
  const items = readItems();
  const duplicate = items.some((item) =>
    item.title === input.title && item.status !== "resolved"
  );
  if (duplicate) return true;
  const next: HomeNeed = {
    ...input,
    id: typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    status: "pending",
    createdAt: new Date().toISOString(),
    revisitDate: input.revisitDate ?? "",
  };
  const saved = writeItems([next, ...items]);
  if (saved) {
    window.localStorage.setItem(LAST_ADDED_KEY, next.id);
    window.dispatchEvent(new Event("homenext:needs-updated"));
  }
  return saved;
}

function localToday(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isDue(item: HomeNeed): boolean {
  return Boolean(item.revisitDate) && item.revisitDate <= localToday();
}

export function MyHomePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<HomeNeed[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState("");
  const [highlightId, setHighlightId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const latestId = window.localStorage.getItem(LAST_ADDED_KEY);
      setItems(readItems());
      setHighlightId(latestId);
      if (latestId) {
        setToast("🔔 New household task added to My Home");
        window.localStorage.removeItem(LAST_ADDED_KEY);
        window.setTimeout(() => setHighlightId(null), 2600);
        window.setTimeout(() => setToast(""), 2800);
      }
      setReady(true);
    }
  }, [open]);

  const notify = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(""), 2600);
  };

  const persist = (next: HomeNeed[], message = "Changes saved") => {
    const saved = writeItems(next);
    if (!saved) {
      notify("Could not save changes on this device.");
      return;
    }
    setItems(next);
    window.dispatchEvent(new Event("homenext:needs-updated"));
    notify(message);
  };

  const dueCount = useMemo(() => items.filter((item) => item.status !== "resolved" && isDue(item)).length, [items]);
  const overview = useMemo(
    () => getHomeOverviewCounts(items, localToday()),
    [items]
  );

  if (!open) return null;

  const update = (id: string, patch: Partial<HomeNeed>, message = "🔔 Revisit alert updated") =>
    persist(items.map((item) => item.id === id ? { ...item, ...patch } : item), message);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#14171F]/45 p-0 sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-labelledby="my-home-title">
      <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-gradient-to-br from-[#F7F9FF] via-white to-[#F0FBF7] p-5 shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">Your home, over time</p>
            <h2 id="my-home-title" className="mt-1 text-2xl font-semibold text-slate-900">My Home</h2>
            <p className="mt-1 text-sm text-slate-600">Keep track of needs you choose to revisit. Your list stays on this device.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">Close</button>
        </div>

        {ready && (
          <section aria-label="Home overview" data-testid="home-overview" className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-[#DCE5FF] bg-gradient-to-br from-[#EEF2FF] to-white p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4964B8]">🏠 Tracked</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{overview.tracked}</p>
              <p className="text-[11px] text-slate-500">household needs</p>
            </div>
            <div className="rounded-xl border border-[#F5E4C3] bg-gradient-to-br from-[#FFF8E8] to-white p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9A6415]">📝 To do</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{overview.pending}</p>
              <p className="text-[11px] text-slate-500">not started</p>
            </div>
            <div className="rounded-xl border border-[#CDEDE5] bg-gradient-to-br from-[#EAF8F3] to-white p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#116B59]">⚙️ In progress</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{overview.inProgress}</p>
              <p className="text-[11px] text-slate-500">being handled</p>
            </div>
            <div className="rounded-xl border border-[#E9DFFF] bg-gradient-to-br from-[#F5F0FF] to-white p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6D4BE0]">🔔 Due to revisit</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{overview.due}</p>
              <p className="text-[11px] text-slate-500">open items only</p>
            </div>
          </section>
        )}

        {ready && items.length > 0 && (
          <section aria-label="Household progress" className="mt-4 rounded-2xl border border-[#CDEDE5] bg-gradient-to-r from-[#EAF8F3] via-white to-[#EEF2FF] p-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#116B59]">Your household progress</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">{overview.resolved} of {overview.tracked} tasks completed</p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-[#116B59]">{Math.round((overview.resolved / overview.tracked) * 100)}%</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-gradient-to-r from-[#0E8F7E] to-[#2F5BEA] transition-all duration-700" style={{ width: `${(overview.resolved / overview.tracked) * 100}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-600">{overview.pending} to do · {overview.inProgress} in progress · {overview.due} due to revisit</p>
          </section>
        )}

        {ready && items.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#C8D2E8] bg-white p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2F5BEA]/10 text-xl text-[#2F5BEA]">⌂</div>
            <h3 className="mt-3 font-semibold text-slate-900">Your home list is clear</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">When an assessment suggests something worth tracking, save it here. You can also choose to do nothing.</p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {dueCount > 0 && <p className="rounded-xl border border-[#E6C98C] bg-[#FFF8E8] px-3 py-2 text-sm text-[#72521A]">{dueCount} item{dueCount === 1 ? "" : "s"} due for a revisit</p>}
            {items.map((item) => (
              <article key={item.id} className={`rounded-2xl border bg-white p-4 transition-all duration-500 ${highlightId === item.id ? "hn-task-added border-[#0E8F7E] shadow-[0_0_0_3px_rgba(14,143,126,0.14)]" : "border-slate-200"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900">{item.revisitDate ? "🔔 " : "🏡 "}{item.title}</h3>
                    <p className="mt-1 text-[11px] font-medium text-[#0E8F7E]">{item.revisitDate ? "🔔 In-app revisit alert set" : "📌 Saved to your home list · No alert set"}</p>
                    <p className="mt-1 text-xs text-slate-600">{item.category} · Added {new Date(item.createdAt).toLocaleDateString()}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.status === "resolved" ? "bg-[#EAF0FF] text-[#2450C5]" : item.status === "in_progress" ? "bg-blue-50 text-blue-700" : "bg-[#F1F2EF] text-slate-600"}`}>{item.status === "in_progress" ? "In progress" : item.status === "resolved" ? "Resolved" : "To do"}</span>
                </div>
                <p className="mt-3 text-sm text-slate-600">{item.nextStep}</p>
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
                  <label className="text-xs text-slate-600">Revisit date
                    <input aria-label={`Revisit date for ${item.title}`} type="date" value={item.revisitDate} onChange={(event) => update(item.id, { revisitDate: event.target.value }, event.target.value ? "🔔 Revisit alert date saved" : "Revisit alert removed")} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900" />
                  </label>
                  <label className="text-xs text-slate-600">Status
                    <select aria-label={`Status for ${item.title}`} value={item.status} onChange={(event) => update(item.id, { status: event.target.value as HomeNeedStatus }, event.target.value === "resolved" ? "🎉 Household task completed!" : "✅ Task status updated") } className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900">
                      <option value="pending">To do</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
                    </select>
                  </label>
                  <button type="button" onClick={() => persist(items.filter((entry) => entry.id !== item.id), "Task deleted from My Home")} className="self-end rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:border-red-300 hover:text-red-700">Delete</button>
                </div>
                {item.status !== "resolved" && isDue(item) && <p className="mt-2 rounded-lg bg-[#FFF8E8] px-3 py-2 text-xs font-semibold text-[#9A6415]">🔔 Due now · Revisit this household need</p>}
              </article>
            ))}
            <button type="button" onClick={() => { if (window.confirm("Clear every saved item from My Home on this device?")) persist([], "My Home list cleared"); }} className="text-sm text-[#9B3D3D] underline underline-offset-2">Clear all saved items</button>
          </div>
        )}
        {toast && <div role="status" aria-live="polite" className="hn-toast-pop mt-4 rounded-xl border border-[#BDE9D9] bg-[#EAF8F3] px-4 py-3 text-sm font-semibold text-[#116B59] shadow-md">{toast}</div>}
        <p className="mt-5 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">My Home is optional and device-local. It does not create reminders, contact a provider, or book a service. Clearing browser data may remove this list.</p>
      </section>
    </div>
  );
}
