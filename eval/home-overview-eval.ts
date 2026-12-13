import assert from "node:assert/strict";
import { getHomeOverviewCounts } from "@/lib/homeOverview";

const summary = getHomeOverviewCounts([
  { status: "pending", revisitDate: "2026-12-12" },
  { status: "in_progress", revisitDate: "2026-12-13" },
  { status: "resolved", revisitDate: "2026-12-01" },
  { status: "pending", revisitDate: "" },
], "2026-12-13");

assert.deepEqual(summary, {
  tracked: 4,
  pending: 2,
  inProgress: 1,
  resolved: 1,
  due: 2,
});

assert.deepEqual(getHomeOverviewCounts([], "2026-12-13"), {
  tracked: 0,
  pending: 0,
  inProgress: 0,
  resolved: 0,
  due: 0,
});

console.log("My Home overview count checks passed.");
