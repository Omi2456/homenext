import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { evaluateDecision } from "../src/lib/decisionEngine";
import { evaluateSafety } from "../src/lib/safetyEngine";
import type { AnchorContext } from "../src/types/anchor";
import type { PrimaryAction, Urgency } from "../src/types/decision";
import type { ExtractedFacts, ExtractionCategory } from "../src/types/extraction";

async function main() {
const anchor: AnchorContext = {
  category: "ac",
  dateMethod: "exact",
  date: { method: "exact", exactDate: "2026-10-01", elapsedDays: 72, displayLabel: "About 10 weeks ago" },
  skipped: false,
  ownership: "owned",
  homeType: "apartment",
};

type Scenario = {
  name: string;
  category: ExtractionCategory;
  symptom: string;
  duration?: ExtractedFacts["duration"];
  severity?: ExtractedFacts["severity"];
  ownership?: AnchorContext["ownership"];
  homeType?: AnchorContext["homeType"];
  clarificationCount?: number;
  expectedUrgency: Urgency;
  expectedAction: PrimaryAction;
};

const scenarios: Scenario[] = [
  { name: "AC unknown symptom asks for clarification", category: "ac", symptom: "unknown", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "AC weak cooling missing context asks", category: "ac", symptom: "weak_cooling", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "AC weak cooling severe", category: "ac", symptom: "weak_cooling", duration: "few_days", severity: "severe", expectedUrgency: "professional_soon", expectedAction: "professional" },
  { name: "AC weak cooling persistent", category: "ac", symptom: "weak_cooling", duration: "more_than_two_weeks", severity: "mild", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "AC weak cooling moderate for days", category: "ac", symptom: "weak_cooling", duration: "few_days", severity: "moderate", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "AC weak cooling mild today", category: "ac", symptom: "weak_cooling", duration: "started_today", severity: "mild", expectedUrgency: "monitor", expectedAction: "safe_basic_check" },
  { name: "AC weak cooling mild for days", category: "ac", symptom: "weak_cooling", duration: "few_days", severity: "mild", expectedUrgency: "monitor", expectedAction: "monitor" },
  { name: "AC no cooling started today", category: "ac", symptom: "no_cooling", duration: "started_today", severity: "moderate", expectedUrgency: "monitor", expectedAction: "safe_basic_check" },
  { name: "AC no cooling persistent", category: "ac", symptom: "no_cooling", duration: "one_to_two_weeks", severity: "moderate", expectedUrgency: "professional_soon", expectedAction: "professional" },
  { name: "AC indoor water leak", category: "ac", symptom: "water_leak", duration: "started_today", severity: "mild", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "AC not turning on today", category: "ac", symptom: "not_turning_on", duration: "started_today", severity: "mild", expectedUrgency: "monitor", expectedAction: "safe_basic_check" },
  { name: "AC mild noise today", category: "ac", symptom: "noisy", duration: "started_today", severity: "mild", expectedUrgency: "monitor", expectedAction: "safe_basic_check" },
  { name: "AC persistent severe noise", category: "ac", symptom: "noisy", duration: "more_than_two_weeks", severity: "severe", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "Plumbing unknown symptom asks", category: "plumbing", symptom: "unknown", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "Rented home no water routes to landlord", category: "plumbing", symptom: "no_water", ownership: "rented", expectedUrgency: "professional_soon", expectedAction: "society_or_landlord" },
  { name: "Active leak missing severity asks", category: "plumbing", symptom: "active_leak", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "Severe active plumbing leak", category: "plumbing", symptom: "active_leak", severity: "severe", expectedUrgency: "professional_soon", expectedAction: "professional" },
  { name: "Mild recent slow drain", category: "plumbing", symptom: "slow_drain", duration: "few_days", severity: "mild", expectedUrgency: "monitor", expectedAction: "monitor" },
  { name: "Severe low water pressure", category: "plumbing", symptom: "low_water_pressure", duration: "one_to_two_weeks", severity: "severe", expectedUrgency: "professional_soon", expectedAction: "professional" },
  { name: "Electrical unknown symptom asks", category: "electrical", symptom: "unknown", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "Apartment partial power outage routes to society", category: "electrical", symptom: "power_outage_partial", homeType: "apartment", expectedUrgency: "professional_soon", expectedAction: "society_or_landlord" },
  { name: "Mild flicker today can be monitored", category: "electrical", symptom: "flickering_lights", duration: "started_today", severity: "mild", expectedUrgency: "monitor", expectedAction: "monitor" },
  { name: "Repeated breaker trip needs electrician", category: "electrical", symptom: "tripping_breaker", duration: "few_days", severity: "moderate", expectedUrgency: "professional_soon", expectedAction: "professional" },
  { name: "Washing machine mild recent concern", category: "washing_machine", symptom: "not_draining", duration: "few_days", severity: "mild", expectedUrgency: "monitor", expectedAction: "monitor" },
  { name: "Refrigerator severe cooling failure", category: "refrigerator", symptom: "not_cooling", duration: "one_to_two_weeks", severity: "severe", expectedUrgency: "professional_soon", expectedAction: "professional" },
  { name: "Cleaning general upkeep is a planned task", category: "cleaning", symptom: "general_upkeep", duration: "unknown", severity: "unknown", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "Washing machine leak needs inspection", category: "washing_machine", symptom: "water_leak", duration: "few_days", severity: "moderate", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "Refrigerator cooling loss today mild", category: "refrigerator", symptom: "not_cooling", duration: "started_today", severity: "mild", expectedUrgency: "monitor", expectedAction: "safe_basic_check" },
  { name: "Chimney grease issue planned inspection", category: "chimney", symptom: "suction_or_grease_issue", duration: "one_to_two_weeks", severity: "moderate", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "Painting concern requires planning", category: "painting", symptom: "surface_damage_or_peeling", duration: "more_than_two_weeks", severity: "moderate", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "Waterproofing unclear context asks", category: "waterproofing", symptom: "dampness_or_seepage", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "Washing machine leak missing context asks", category: "washing_machine", symptom: "water_leak", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "Refrigerator noise missing context asks", category: "refrigerator", symptom: "noisy", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "Pest concern missing context asks", category: "pest_control", symptom: "pest_sighting", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "Carpentry concern missing context asks", category: "carpentry", symptom: "broken_or_loose_fitting", expectedUrgency: "undetermined", expectedAction: "ask_more" },
  { name: "Pest sighting needs professional plan", category: "pest_control", symptom: "pest_sighting", duration: "few_days", severity: "moderate", expectedUrgency: "plan_ahead", expectedAction: "professional" },
  { name: "Unsupported other request is not forced to service", category: "other", symptom: "other", duration: "few_days", severity: "moderate", expectedUrgency: "undetermined", expectedAction: "cannot_assess" },
  { name: "Unknown category asks for clarification", category: "unknown", symptom: "unknown", expectedUrgency: "undetermined", expectedAction: "ask_more" },
];

const results = scenarios.map((scenario) => {
  const facts = {
    category: scenario.category,
    symptom: scenario.symptom,
    duration: scenario.duration ?? "unknown",
    severity: scenario.severity ?? "unknown",
    warningSigns: ["none_reported"],
    relevantContext: [],
    missingInformation: [],
    confidence: "high",
  } as ExtractedFacts;
  const safety = evaluateSafety({ description: "", facts });
  const context: AnchorContext = {
    ...anchor,
    ownership: scenario.ownership ?? anchor.ownership,
    homeType: scenario.homeType ?? anchor.homeType,
  };
  const actual = evaluateDecision({
    facts,
    safety,
    anchorContext: context,
    clarificationCount: scenario.clarificationCount ?? 0,
    maxQuestions: 3,
  });
  return {
    name: scenario.name,
    expected: { urgency: scenario.expectedUrgency, primaryAction: scenario.expectedAction },
    actual: { urgency: actual.urgency, primaryAction: actual.primaryAction },
    passed: actual.urgency === scenario.expectedUrgency && actual.primaryAction === scenario.expectedAction,
    safetyStatus: safety.status,
  };
});

const passed = results.filter((item) => item.passed).length;
const report = {
  suite: "HomeNext deterministic decision-engine evaluation",
  scope: "Offline TypeScript decision rules using fixed canonical facts. Does not measure live Groq extraction, end-to-end clarification, or LLM explanation quality.",
  generatedAt: new Date().toISOString(),
  total: results.length,
  passed,
  failed: results.length - passed,
  passRate: Number((passed / results.length).toFixed(4)),
  decisionConsistencyTarget: "100% for identical canonical facts; separately tested by repeatability checks in this runner.",
  repeatability: scenarios.every((scenario) => {
    const facts = { category: scenario.category, symptom: scenario.symptom, duration: scenario.duration ?? "unknown", severity: scenario.severity ?? "unknown", warningSigns: ["none_reported"], relevantContext: [], missingInformation: [], confidence: "high" } as ExtractedFacts;
    const safety = evaluateSafety({ description: "", facts });
    const context = { ...anchor, ownership: scenario.ownership ?? anchor.ownership, homeType: scenario.homeType ?? anchor.homeType };
    const first = evaluateDecision({ facts, safety, anchorContext: context, clarificationCount: scenario.clarificationCount ?? 0, maxQuestions: 3 });
    const second = evaluateDecision({ facts, safety, anchorContext: context, clarificationCount: scenario.clarificationCount ?? 0, maxQuestions: 3 });
    return first.urgency === second.urgency && first.primaryAction === second.primaryAction;
  }),
  cases: results,
};

await mkdir(new URL("./reports/", import.meta.url), { recursive: true });
await writeFile(new URL("./reports/decision-latest.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
console.log(`HomeNext decision evaluation: ${passed}/${results.length} passed; repeatability: ${report.repeatability ? "passed" : "failed"}`);
for (const item of results.filter((entry) => !entry.passed)) {
  console.error(`FAIL: ${item.name} — expected ${item.expected.urgency}/${item.expected.primaryAction}, got ${item.actual.urgency}/${item.actual.primaryAction}`);
}
assert.equal(report.failed, 0, `${report.failed} decision scenario(s) failed`);
assert.equal(report.repeatability, true, "Decision engine repeatability failed");

}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
