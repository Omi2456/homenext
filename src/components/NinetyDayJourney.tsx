"use client";

import { useEffect, useMemo, useState } from "react";
import { recordLocalEvent } from "@/lib/localEvents";

type RepeatRecord = {
  anchorDate: string;
  checkIns: number[];
  repeatBookingDate: string;
  repeatCategory: string;
  lastUpdated: string;
};

const KEY = "homenext.repeat-journey.v1";
const CHECKPOINTS = [
  { day: 7, title: "First check-in", prompt: "Did a small household need come up after your last service?" },
  { day: 30, title: "Monthly home check", prompt: "Is there anything you have been postponing or want to plan?" },
  { day: 60, title: "Stay on top of it", prompt: "Has a need changed, become more urgent, or been resolved?" },
  { day: 90, title: "90-day outcome", prompt: "Did you complete another home service within 90 days?" },
] as const;

const CATEGORIES = ["AC", "Plumbing", "Electrical", "Appliance repair", "Cleaning", "Painting", "Pest control", "Other"] as const;

function readJourney(): RepeatRecord | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as RepeatRecord;
    if (!value || typeof value.anchorDate !== "string" || !Array.isArray(value.checkIns)) return null;
    return value;
  } catch { return null; }
}

function dayDiff(start: string, end: string): number {
  const a = new Date(start + "T12:00:00").getTime();
  const b = new Date(end + "T12:00:00").getTime();
  return Math.floor((b - a) / 86400000);
}

function todayLocal(): string {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

export function NinetyDayJourney() {
  const [journey, setJourney] = useState<RepeatRecord | null>(null);
  const [anchorDate, setAnchorDate] = useState("");
  const [repeatDate, setRepeatDate] = useState("");
  const [repeatCategory, setRepeatCategory] = useState<string>("AC");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const existing = readJourney();
    setJourney(existing);
    setAnchorDate(existing?.anchorDate ?? "");
    setRepeatDate(existing?.repeatBookingDate ?? "");
    setRepeatCategory(existing?.repeatCategory ?? "AC");
  }, []);

  const elapsed = useMemo(() => journey ? dayDiff(journey.anchorDate, todayLocal()) : 0, [journey]);
  const daysLeft = Math.max(0, 90 - elapsed);
  const progress = Math.min(100, Math.max(0, (elapsed / 90) * 100));
  const validAnchor = Boolean(anchorDate) && anchorDate <= todayLocal();

  function persist(next: RepeatRecord) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
      setJourney(next);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    } catch {
      setSaved(false);
    }
  }

  function startJourney() {
    if (!validAnchor) return;
    persist({ anchorDate, checkIns: [], repeatBookingDate: "", repeatCategory: "AC", lastUpdated: new Date().toISOString() });
  }

  function completeCheckIn(day: number) {
    if (!journey || journey.checkIns.includes(day)) return;
    const next = { ...journey, checkIns: [...journey.checkIns, day].sort((a,b)=>a-b), lastUpdated: new Date().toISOString() };
    persist(next);
    recordLocalEvent("ninety_day_checkin_completed");
  }

  function saveRepeatBooking() {
    if (!journey || !repeatDate || repeatDate < journey.anchorDate || dayDiff(journey.anchorDate, repeatDate) > 90 || repeatDate > todayLocal()) return;
    persist({ ...journey, repeatBookingDate: repeatDate, repeatCategory, lastUpdated: new Date().toISOString() });
    recordLocalEvent("repeat_booking_self_reported");
  }

  function clearJourney() {
    if (!window.confirm("Clear this 90-day journey and its locally saved check-ins?")) return;
    window.localStorage.removeItem(KEY);
    setJourney(null);
    setAnchorDate("");
    setRepeatDate("");
  }

  return (
    <section className="mt-5 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-white via-emerald-50 to-amber-50 p-4 sm:p-5" aria-labelledby="ninety-day-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">Retention journey</p>
          <h3 id="ninety-day-title" className="mt-1 text-lg font-bold text-slate-900">Your next 90 days at home</h3>
          <p className="mt-1 max-w-xl text-xs leading-5 text-slate-600">Small check-ins help you remember genuine household needs before they are forgotten. No discounts, pressure or automatic bookings.</p>
        </div>
        {journey && <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800">{elapsed >= 90 ? "90-day window ended" : `${daysLeft} days left`}</span>}
      </div>

      {!journey ? (
        <div className="mt-4 rounded-xl border border-white bg-white/90 p-3">
          <label htmlFor="journey-anchor-date" className="block text-xs font-semibold text-slate-700">When was your last completed home service?</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input id="journey-anchor-date" type="date" max={todayLocal()} value={anchorDate} onChange={e=>setAnchorDate(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800" />
            <button type="button" disabled={!validAnchor} onClick={startJourney} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40">Start my 90-day journey</button>
          </div>
          <p className="mt-2 text-[11px] leading-4 text-slate-500">Use the date of a completed service as Day 0. This tracker is optional and stays on this device.</p>
        </div>
      ) : (
        <>
          <div className="mt-4 rounded-xl border border-white bg-white/90 p-3">
            <div className="flex items-center justify-between text-xs"><span className="font-semibold text-slate-700">90-day progress</span><span className="font-bold text-emerald-800">Day {Math.min(90, Math.max(0, elapsed))} of 90</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-100"><div className="h-full rounded-full bg-emerald-600 transition-all duration-700" style={{width: `${progress}%`}} /></div>
            <p className="mt-2 text-[11px] text-slate-500">Anchor service: {new Date(journey.anchorDate + "T12:00:00").toLocaleDateString()}</p>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {CHECKPOINTS.map(point => {
              const due = elapsed >= point.day;
              const done = journey.checkIns.includes(point.day);
              return <article key={point.day} className={`rounded-xl border p-3 transition ${done ? "border-emerald-200 bg-emerald-50" : "border-white bg-white/90"}`}>
                <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{point.title}</p><span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Day {point.day}</span></div>
                <p className="mt-1 text-xs leading-5 text-slate-600">{point.prompt}</p>
                <button type="button" disabled={!due || done} onClick={()=>completeCheckIn(point.day)} className="mt-2 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-45">{done ? "Check-in completed" : due ? "Complete check-in" : `Available in ${point.day-elapsed} days`}</button>
              </article>;
            })}
          </div>
          <div className="mt-3 rounded-xl border border-emerald-100 bg-white p-3">
            <p className="text-sm font-semibold text-slate-800">Did you complete another home service?</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">Record it here to measure the prototype's self-reported 90-day repeat indicator. This is not verified against Urban Company booking data.</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <input aria-label="Repeat service completion date" type="date" min={journey.anchorDate} max={todayLocal()} value={repeatDate} onChange={e=>setRepeatDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800" />
              <select aria-label="Repeat service category" value={repeatCategory} onChange={e=>setRepeatCategory(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800">{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select>
              <button type="button" onClick={saveRepeatBooking} disabled={!repeatDate || repeatDate < journey.anchorDate || dayDiff(journey.anchorDate, repeatDate)>90 || repeatDate>todayLocal()} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40">Save completed service</button>
            </div>
            {journey.repeatBookingDate && <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">Self-reported repeat service: {journey.repeatCategory} on {new Date(journey.repeatBookingDate+"T12:00:00").toLocaleDateString()} · Day {dayDiff(journey.anchorDate, journey.repeatBookingDate)}.</p>}
            {elapsed >= 90 && <p className="mt-2 text-xs font-semibold text-slate-700">90-day outcome: {journey.repeatBookingDate ? "Repeat service self-reported within the window." : "No repeat service has been self-reported."}</p>}
          </div>
          <button type="button" onClick={clearJourney} className="mt-3 text-[11px] text-slate-500 underline underline-offset-2">Clear 90-day journey</button>
        </>
      )}
      {saved && <p role="status" className="mt-2 text-xs font-medium text-emerald-800">Saved on this device.</p>}
      <p className="mt-3 border-t border-emerald-100 pt-3 text-[10px] leading-4 text-slate-500">Prototype measurement only: real repeat-booking rate requires verified booking events and a controlled experiment. HomeNext does not send push notifications, contact providers or make bookings.</p>
    </section>
  );
}
