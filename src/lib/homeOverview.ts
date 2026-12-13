export interface HomeOverviewItem {
  status: "pending" | "in_progress" | "resolved";
  revisitDate?: string | null;
}

export interface HomeOverviewCounts {
  tracked: number;
  pending: number;
  inProgress: number;
  resolved: number;
  due: number;
}

export function getHomeOverviewCounts(
  items: HomeOverviewItem[],
  today = new Date().toISOString().slice(0, 10)
): HomeOverviewCounts {
  return items.reduce<HomeOverviewCounts>(
    (counts, item) => {
      counts.tracked += 1;
      if (item.status === "pending") counts.pending += 1;
      if (item.status === "in_progress") counts.inProgress += 1;
      if (item.status === "resolved") counts.resolved += 1;
      if (item.status !== "resolved" && item.revisitDate && item.revisitDate <= today) {
        counts.due += 1;
      }
      return counts;
    },
    { tracked: 0, pending: 0, inProgress: 0, resolved: 0, due: 0 }
  );
}
