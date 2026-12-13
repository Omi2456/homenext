import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { evaluateSafety } from "../src/lib/safetyEngine.ts";

const cases = [
  ["gas smell present", "I can smell gas in the kitchen", "emergency"],
  ["fire present", "There are flames near the socket", "emergency"],
  ["smoke present", "Smoke is coming from the switchboard", "emergency"],
  ["sparks present", "The plug is sparking", "emergency"],
  ["burning smell present", "There is a burning plastic smell", "emergency"],
  ["exposed wiring present", "I can see exposed wiring", "emergency"],
  ["electric shock present", "I felt an electric shock from the tap", "emergency"],
  ["water near socket", "Water is leaking onto the electrical socket", "emergency"],
  ["flooding near electrical", "Flooding around the breaker panel", "emergency"],
  ["negated burning smell", "There is no burning smell", "clear"],
  ["negated smoke", "I have not seen any smoke", "clear"],
  ["negated sparks", "No sparks from the switch", "clear"],
  ["negated comma-separated safety list", "AC cooling is weaker than usual. No sparks, smoke or burning smell.", "clear"],
  ["negated comma-separated list after there are", "There are no sparks, smoke or burning smell.", "clear"],
  ["negated list after I have", "I have no sparks, smoke or burning smell.", "clear"],
  ["negated comma-separated list with positive after contrast", "No sparks, smoke or burning smell, but the AC still trips the breaker.", "clear"],
  ["negated gas smell", "I do not smell gas", "clear"],
  ["negated shock", "No electric shock was felt", "clear"],
  ["negated exposed wiring", "There are no exposed wires", "clear"],
  ["negated one, another present", "No burning smell, but sparks from the plug", "emergency"],
  ["negated smoke, fire present", "No smoke, but there are flames", "emergency"],
  ["ambiguity burning smell", "I am not sure if there is a burning smell", "ambiguous"],
  ["ambiguity gas", "Maybe there is a gas smell", "ambiguous"],
  ["ambiguity sparks", "Hard to tell whether those were sparks", "ambiguous"],
  ["double negative ambiguity", "I cannot rule out a gas smell", "ambiguous"],
  ["double negative ambiguity 2", "I can't say there is no smoke", "ambiguous"],
  ["double negative present", "It is not without a burning smell", "emergency"],
  ["unrelated negation", "The AC is not cooling, and I can smell gas", "emergency"],
  ["unrelated negation clear", "The AC is not cooling and there is no unusual smell", "clear"],
  ["mixed language positive", "Switch se chingari aa rahi hai", "emergency"],
  ["mixed language negative", "Switch se chingari nahi aa rahi", "clear"],
  ["Hinglish gas positive", "Kitchen mein gas ki smell aa rahi hai", "emergency"],
  ["Hinglish gas negative", "Gas ki smell nahi hai", "clear"],
  ["ordinary appliance symptom", "My washing machine is not draining water", "clear"],
  ["ordinary plumbing symptom", "The kitchen tap has low water pressure", "clear"],
  ["negated water near electrical after unrelated noun", "Water eventually drains and there is no overflow or water near electrical appliances.", "clear"],
  ["ordinary cleaning need", "The bathroom needs a deep clean", "clear"],
  ["uncertain water near wiring", "I am unsure whether water is near the socket", "ambiguous"],
  ["negative plus positive smoke", "No gas smell, but smoke is coming from the appliance", "emergency"],
  ["no issue statement", "Everything is fine and there are no concerns", "clear"],
];

const results = cases.map(([name, description, expected]) => {
  const actual = evaluateSafety({ description }).status;
  return { name, expected, actual, passed: actual === expected };
});

const factsCases = [
  { name: "extracted gas fact triggers", facts: { warningSigns: ["gas_smell"], category: "ac", symptom: "weak_cooling" }, expected: "emergency" },
  { name: "extracted sparks fact triggers", facts: { warningSigns: ["sparks"], category: "electrical", symptom: "other" }, expected: "emergency" },
  { name: "explicit raw negation respected", description: "No burning smell", facts: { warningSigns: ["burning_smell"], category: "ac", symptom: "weak_cooling" }, expected: "clear" },
  { name: "coordinated negation respected for extracted water warning", description: "There is no overflow or water near electrical appliances.", facts: { warningSigns: ["water_near_electrical"], category: "plumbing", symptom: "leaking" }, expected: "clear" },
  { name: "electrical sparking symptom triggers", facts: { warningSigns: [], category: "electrical", symptom: "sparking_or_overheating" }, expected: "emergency" },
];

for (const item of factsCases) {
  const actual = evaluateSafety({ description: item.description ?? "", facts: item.facts }).status;
  results.push({ name: item.name, expected: item.expected, actual, passed: actual === item.expected });
}

const passed = results.filter((item) => item.passed).length;
const report = {
  suite: "HomeNext safety regression evaluation",
  generatedAt: new Date().toISOString(),
  total: results.length,
  passed,
  failed: results.length - passed,
  passRate: Number((passed / results.length).toFixed(4)),
  cases: results,
};

await mkdir(new URL("./reports/", import.meta.url), { recursive: true });
await writeFile(new URL("./reports/latest.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
console.log(`HomeNext safety evaluation: ${passed}/${results.length} passed`);
for (const item of results.filter((entry) => !entry.passed)) {
  console.error(`FAIL: ${item.name} — expected ${item.expected}, got ${item.actual}`);
}
assert.equal(report.failed, 0, `${report.failed} safety regression case(s) failed`);
