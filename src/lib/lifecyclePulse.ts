import type { AnchorDateInfo, ServiceCategory } from "@/types/anchor";

export type LifecycleStage = "recent" | "preventive" | "momentum" | "reconnect";

export interface HomePulseItem {
  category: string;
  title: string;
  description: string;
}

export interface PostServicePulse {
  elapsedDays: number;
  stage: LifecycleStage;
  eyebrow: string;
  title: string;
  description: string;
  items: HomePulseItem[];
}

const PULSE_ITEMS: Record<ServiceCategory, HomePulseItem[]> = {
  ac: [
    { category: "Plumbing", title: "Look for small leaks", description: "Check visible areas under sinks for new dampness or dripping. Do not dismantle fittings." },
    { category: "Kitchen upkeep", title: "Notice grease build-up", description: "See whether cooking surfaces or the chimney's visible exterior need routine cleaning." },
    { category: "Waterproofing", title: "Watch for damp patches", description: "Notice any new marks near windows or ceilings, especially after rain." },
  ],
  plumbing: [
    { category: "Cleaning", title: "Check high-use areas", description: "Notice recurring scale, stains or build-up around sinks and bathroom surfaces." },
    { category: "Waterproofing", title: "Look for persistent dampness", description: "Check whether any damp patch remains or returns after the area is dry." },
    { category: "Electrical safety", title: "Keep water away from electrical points", description: "If you notice water near a switch, socket or appliance, keep away and seek qualified help." },
  ],
  electrical: [
    { category: "Appliance care", title: "Notice repeat power interruptions", description: "If an appliance repeatedly trips a breaker, stop using it and arrange a qualified inspection." },
    { category: "Plumbing", title: "Watch for nearby dampness", description: "Notice visible leaks near electrical fittings; never touch wet electrical equipment." },
    { category: "Home upkeep", title: "Keep access clear", description: "Keep the area around switches and electrical panels unobstructed." },
  ],
  appliance_repair: [
    { category: "Cleaning", title: "Check accessible surfaces", description: "Notice dust, lint or grease around the appliance exterior and its surrounding area." },
    { category: "Electrical safety", title: "Notice unusual power behaviour", description: "If a plug, socket or appliance becomes hot, sparks or smells burnt, stop using it and seek qualified help." },
    { category: "Plumbing", title: "Look for visible water marks", description: "For water-connected appliances, notice any new dampness around visible hose connections without adjusting them." },
  ],
  cleaning: [
    { category: "Plumbing", title: "Check sink drainage", description: "Notice whether water drains more slowly than usual or whether a leak appears under the sink." },
    { category: "Waterproofing", title: "Look for damp grout or patches", description: "Notice recurring dampness or peeling around bathroom and kitchen surfaces." },
    { category: "Pest control", title: "Notice recurring pest activity", description: "Record where and when you see pests; a single sighting does not automatically mean treatment is needed." },
  ],
  painting: [
    { category: "Waterproofing", title: "Check for returning damp patches", description: "Notice whether peeling or staining appears alongside dampness." },
    { category: "Plumbing", title: "Look for nearby leaks", description: "Check visible taps and pipes near the affected wall for signs of dripping." },
    { category: "Cleaning", title: "Review high-use surfaces", description: "Notice whether kitchen or bathroom surfaces need routine upkeep." },
  ],
  salon_beauty: [
    { category: "Bathroom upkeep", title: "Check frequently used surfaces", description: "Notice whether bathroom surfaces need routine cleaning or descaling." },
    { category: "Plumbing", title: "Notice slow drainage", description: "Check whether visible sinks or drains are taking longer than usual." },
    { category: "Home upkeep", title: "Capture one pending task", description: "Add a small household task to My Home if there is something you keep postponing." },
  ],
  other: [
    { category: "Plumbing", title: "Look for visible drips", description: "Notice any new dampness under sinks or around visible taps." },
    { category: "Cleaning", title: "Review high-use areas", description: "Notice whether kitchen or bathroom surfaces need routine upkeep." },
    { category: "Waterproofing", title: "Watch for damp patches", description: "Notice new or recurring damp marks after rain or cleaning." },
  ],
};

function elapsedDaysFromDate(date: AnchorDateInfo): number | null {
  if (date.method === "exact" && typeof date.elapsedDays === "number") {
    return date.elapsedDays;
  }
  if (date.method === "approximate" && date.approximate?.kind === "weeks_ago") {
    return date.approximate.weeksAgo * 7;
  }
  return null;
}

export function getPostServicePulse(
  category: ServiceCategory | null,
  date: AnchorDateInfo | null | undefined
): PostServicePulse | null {
  if (!category || !date) return null;
  const elapsedDays = elapsedDaysFromDate(date);
  if (elapsedDays === null || elapsedDays < 0) return null;

  let stage: LifecycleStage;
  let eyebrow: string;
  let title: string;
  let description: string;

  if (elapsedDays <= 30) {
    stage = "recent";
    eyebrow = "DAYS 0–30 · SETTLE-IN";
    title = "How is everything working after the service?";
    description = "A light check-in helps confirm whether the original need was resolved. No new service is assumed.";
  } else if (elapsedDays <= 60) {
    stage = "preventive";
    eyebrow = "DAYS 31–60 · PREVENTIVE PULSE";
    title = "A few small things worth noticing";
    description = "Use these optional observations to spot a household need early, before it gets forgotten.";
  } else if (elapsedDays <= 90) {
    stage = "momentum";
    eyebrow = "DAYS 61–90 · 90-DAY MOMENTUM";
    title = "Keep your home-care momentum going";
    description = "You are still within the first 90 days after this service. A relevant check-in can help surface another need—only if one exists.";
  } else {
    stage = "reconnect";
    eyebrow = "90+ DAYS · RECONNECT";
    title = "Let's reconnect with what your home needs now";
    description = "The previous service is outside the first 90 days. You can still use these optional checks to identify a current need; nothing is automatically due.";
  }

  return {
    elapsedDays,
    stage,
    eyebrow,
    title,
    description,
    items: PULSE_ITEMS[category],
  };
}

export const DEMO_SCENARIOS = [
  {
    id: "ac-day-68",
    label: "Day 68 · AC follow-up",
    category: "ac" as const,
    daysAgo: 68,
    description: "My AC is still cooling, but it takes longer than usual to cool the room. This has been happening for a few days. There is no burning smell, no unusual noise, and no water leakage.",
  },
  {
    id: "kitchen-day-42",
    label: "Day 42 · Kitchen check",
    category: "cleaning" as const,
    daysAgo: 42,
    description: "The kitchen sink is draining more slowly than usual. I noticed it over the past few days. Water eventually drains and there is no overflow or water near electrical appliances.",
  },
  {
    id: "electrical-safety",
    label: "Safety · Burning smell",
    category: "electrical" as const,
    daysAgo: 18,
    description: "There is a burning smell near a wall switch. I have stopped using it and moved away. I am not touching the switch or trying to inspect the wiring.",
  },
] as const;
