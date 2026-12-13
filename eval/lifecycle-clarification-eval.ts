import assert from "node:assert/strict";
import { getPostServicePulse, DEMO_SCENARIOS } from "@/lib/lifecyclePulse";
import { getClarificationSemanticSlot, normalizeAnswerChips } from "@/lib/extractionSchema";

const exactDate = (elapsedDays: number) => ({
  method: "exact" as const,
  elapsedDays,
  displayLabel: `${elapsedDays} days ago`,
});

assert.equal(getPostServicePulse("ac", exactDate(15))?.stage, "recent");
assert.equal(getPostServicePulse("ac", exactDate(45))?.stage, "preventive");
assert.equal(getPostServicePulse("cleaning", exactDate(68))?.stage, "momentum");
assert.equal(getPostServicePulse("plumbing", exactDate(122))?.stage, "reconnect");
assert.equal(getPostServicePulse("ac", { method: "unknown", displayLabel: "Unknown" }), null);
assert.equal(getPostServicePulse(null, exactDate(45)), null);
assert.equal(getPostServicePulse("ac", {
  method: "approximate",
  approximate: { kind: "weeks_ago", weeksAgo: 6 },
  displayLabel: "About 6 weeks ago",
})?.elapsedDays, 42);
assert.equal(DEMO_SCENARIOS.length, 3);
assert.equal(DEMO_SCENARIOS[0].daysAgo, 68);
assert.equal(DEMO_SCENARIOS[1].daysAgo, 42);
assert.match(DEMO_SCENARIOS[2].description, /burning smell/i);

assert.equal(
  getClarificationSemanticSlot("How long have you noticed this issue?"),
  "duration"
);
assert.equal(
  getClarificationSemanticSlot("How long have you noticed this AC issue?"),
  "duration"
);
assert.equal(
  getClarificationSemanticSlot("How noticeable is the impact right now?"),
  "severity"
);

const weakCoolingSeverityChips = normalizeAnswerChips([], {
  questionText: "How noticeable is the impact right now?",
  category: "ac",
  symptom: "weak_cooling",
});
assert.deepEqual(weakCoolingSeverityChips, [
  "A little less effective than usual",
  "Cooling is noticeably reduced",
  "Barely cooling at all",
  "I'm not sure",
]);
assert.ok(!weakCoolingSeverityChips.some((chip) => /not working at all|completely dead/i.test(chip)));

console.log("Lifecycle pulse and clarification regression checks passed.");
