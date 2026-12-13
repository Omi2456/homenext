"use client";

import { useEffect, useMemo, useState } from "react";
import { NinetyDayJourney } from "@/components/NinetyDayJourney";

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

export function saveHomeNeed(input: Pick<HomeNeed, "title" | "category" | "nextStep">): boolean {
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
    revisitDate: "",
  };
  return writeItems([next, ...items]);
}

function isDue(item: HomeNeed): boolean {
  return Boolean(item.revisitDate) && item.revisitDate <= new Date().toISOString().slice(0, 10);
}

export function MyHomePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<HomeNeed[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (open) {
      setItems(readItems());
      setReady(true);
    }
  }, [open]);

  const persist = (next: HomeNeed[]) => {
    setItems(next);
    writeItems(next);
  };

  const dueCount = useMemo(() => items.filter((item) => item.status !== "resolved" && isDue(item)).length, [items]);

  if (!open) return null;

  const update = (id: string, patch: Partial<HomeNeed>) =>
    persist(items.map((item) => item.id === id ? { ...item, ...patch } : item));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#14171F]/45 p-0 sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-labelledby="my-home-title">
      <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-[#F5F7F5] p-5 shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F7B5A]">Your home, over time</p>
            <h2 id="my-home-title" className="mt-1 text-2xl font-semibold text-[#14171F]">My Home</h2>
            <p className="mt-1 text-sm text-[#5D6472]">Keep track of needs you choose to revisit. Your list stays on this device.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm">Close</button>
        </div>

        <NinetyDayJourney />

        {ready && items.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#B9C0B5] bg-white p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F7B5A]/10 text-xl text-[#0F7B5A]">⌂</div>
            <h3 className="mt-3 font-semibold text-[#14171F]">Your home list is clear</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-[#5D6472]">When an assessment suggests something worth tracking, save it here. You can also choose to do nothing.</p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {dueCount > 0 && <p className="rounded-xl border border-[#E6C98C] bg-[#FFF8E8] px-3 py-2 text-sm text-[#72521A]">{dueCount} item{dueCount === 1 ? "" : "s"} due for a revisit</p>}
            {items.map((item) => (
              <article key={item.id} className="rounded-2xl border border-[#DCE5DF] bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-[#14171F]">{item.title}</h3>
                    <p className="mt-1 text-xs text-[#5D6472]">{item.category} · Added {new Date(item.createdAt).toLocaleDateString()}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.status === "resolved" ? "bg-[#E8F3EA] text-[#28643A]" : item.status === "in_progress" ? "bg-[#EAF0FF] text-[#0F7B5A]" : "bg-[#F1F2EF] text-[#5D6472]"}`}>{item.status === "in_progress" ? "In progress" : item.status === "resolved" ? "Resolved" : "To do"}</span>
                </div>
                <p className="mt-3 text-sm text-[#5D6472]">{item.nextStep}</p>
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
                  <label className="text-xs text-[#5D6472]">Revisit date
                    <input aria-label={`Revisit date for ${item.title}`} type="date" value={item.revisitDate} onChange={(event) => update(item.id, { revisitDate: event.target.value })} className="mt-1 block w-full rounded-lg border border-[#DCE5DF] bg-white px-2.5 py-2 text-sm text-[#14171F]" />
                  </label>
                  <label className="text-xs text-[#5D6472]">Status
                    <select aria-label={`Status for ${item.title}`} value={item.status} onChange={(event) => update(item.id, { status: event.target.value as HomeNeedStatus })} className="mt-1 block w-full rounded-lg border border-[#DCE5DF] bg-white px-2.5 py-2 text-sm text-[#14171F]">
                      <option value="pending">To do</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
                    </select>
                  </label>
                  <button type="button" onClick={() => persist(items.filter((entry) => entry.id !== item.id))} className="self-end rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm text-[#5D6472] hover:border-red-300 hover:text-red-700">Delete</button>
                </div>
                {item.status !== "resolved" && isDue(item) && <p className="mt-2 text-xs font-medium text-[#9A6415]">Due now · Revisit this household need</p>}
              </article>
            ))}
            <button type="button" onClick={() => { if (window.confirm("Clear every saved item from My Home on this device?")) persist([]); }} className="text-sm text-[#9B3D3D] underline underline-offset-2">Clear all saved items</button>
          </div>
        )}
        <p className="mt-5 border-t border-[#DCE5DF] pt-4 text-xs leading-relaxed text-[#737B88]">My Home is optional and device-local. It does not create reminders, contact a provider, or book a service. Clearing browser data may remove this list.</p>
      </section>
    </div>
  );
}
