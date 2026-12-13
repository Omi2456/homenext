import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { runAssessmentPipeline } from "../src/lib/assessmentPipeline";
import type { AnchorContext } from "../src/types/anchor";
import type { ExtractRequestInput } from "../src/lib/extractionSchema";

const anchorContext: AnchorContext = {
  category: "ac",
  dateMethod: "exact",
  date: { method: "exact", exactDate: "2026-10-01", elapsedDays: 73, displayLabel: "About 10 weeks ago" },
  skipped: false,
  ownership: "owned",
  homeType: "apartment",
};

const originalFetch = globalThis.fetch;
let extractionFacts = {
  category: "ac",
  symptom: "weak_cooling",
  duration: "started_today",
  severity: "mild",
  warningSigns: ["none_reported"],
  relevantContext: ["Cooling is mildly reduced."],
  missingInformation: [],
  confidence: "high",
};
let explanationMode: "safe" | "unsafe" | "rate_limited" = "safe";
let modelCalls = 0;
const results: Array<{ name: string; passed: boolean }> = [];

globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
  modelCalls += 1;
  const payload = JSON.parse(String(init?.body ?? "{}")) as {
    messages?: Array<{ role: string; content: string }>;
  };
  const system = payload.messages?.find((message) => message.role === "system")?.content ?? "";
  if (system.includes("structured household fact-extraction assistant")) {
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        facts: extractionFacts,
        clarification: { needsMoreInfo: false, nextQuestion: null },
      }) } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (system.includes("explanation writer")) {
    if (explanationMode === "rate_limited") return new Response("rate limited", { status: 429 });
    const summary = explanationMode === "unsafe"
      ? "Book a technician immediately because this issue is urgent."
      : "Your AC has a mild cooling change that started today.";
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        summary,
        whatMightBeHappening: "Not a diagnosis: settings or airflow may be contributing to the reported cooling change.",
        whyThisStep: "A mild issue that began today can start with the approved safe checks.",
        whyNotAlternatives: "An immediate professional visit is not justified by the current mild and recent facts.",
        whatToObserveOrPrepare: ["Confirm the remote is set to Cool mode."],
        questionsForProvider: [],
        cannotDetermineRemotely: ["Internal component condition cannot be verified remotely."],
      }) } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  throw new Error("Unexpected model request in pipeline evaluation.");
}) as typeof fetch;

async function run(input: Partial<ExtractRequestInput> = {}) {
  return runAssessmentPipeline({
    entryPath: "attention",
    anchorContext,
    description: "My AC is cooling less than usual, starting today.",
    clarificationHistory: [],
    ...input,
  });
}

async function main() {
  process.env.GROQ_API_KEY = "pipeline-eval-placeholder";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";

  const mild = await run();
  assert.equal(mild.facts.category, "ac");
  assert.equal(mild.decision?.primaryAction, "safe_basic_check");
  assert.equal(mild.explanation?.source, "llm");
  assert.equal(mild.explanation?.postCheckPassed, true);
  results.push({ name: "Mild recent AC: extraction to safe basic check and grounded LLM explanation", passed: true });

  extractionFacts = { ...extractionFacts, duration: "more_than_two_weeks", severity: "moderate" };
  const persistent = await run({ description: "My AC cooling has been weak for more than two weeks." });
  assert.equal(persistent.decision?.primaryAction, "professional");
  assert.equal(persistent.decision?.urgency, "plan_ahead");
  results.push({ name: "Persistent AC: deterministic professional recommendation", passed: true });

  extractionFacts = { ...extractionFacts, duration: "started_today", severity: "mild" };
  explanationMode = "unsafe";
  const rejectedExplanation = await run();
  assert.equal(rejectedExplanation.explanation?.source, "template_fallback");
  assert.equal(rejectedExplanation.explanation?.fallbackReason, "post_check_failed");
  assert.equal(rejectedExplanation.explanation?.postCheckPassed, true);
  results.push({ name: "Unsafe generated explanation: post-check rejects and template fallback is used", passed: true });

  explanationMode = "rate_limited";
  const rateLimited = await run();
  assert.equal(rateLimited.explanation?.source, "template_fallback");
  assert.equal(rateLimited.explanation?.fallbackReason, "rate_limited");
  results.push({ name: "Groq explanation rate limit: approved template fallback", passed: true });

  explanationMode = "safe";
  const ambiguous = await run({ description: "My AC is not cooling and I am not sure if there is a burning smell." });
  assert.equal(ambiguous.safety?.status, "ambiguous");
  assert.ok(ambiguous.clarification.question);
  assert.equal(ambiguous.decision?.urbanCompanyCtaEligible, false);
  results.push({ name: "Ambiguous safety sign: confirmation question and no ordinary CTA", passed: true });

  const callsBeforeEmergency = modelCalls;
  const emergency = await run({ description: "My AC is not cooling and there are sparks from the plug." });
  assert.equal(emergency.safety?.status, "emergency");
  assert.equal(emergency.decision?.primaryAction, "emergency_guidance");
  assert.equal(emergency.decision?.urbanCompanyCtaEligible, false);
  assert.equal(modelCalls, callsBeforeEmergency, "Raw-text emergency must bypass model calls.");
  results.push({ name: "Raw-text electrical hazard: emergency bypass without model call or UC CTA", passed: true });

  const report = { suite: "HomeNext mocked end-to-end pipeline regression", generatedAt: new Date().toISOString(), mode: "mocked Groq responses; not live-provider accuracy", total: results.length, passed: results.filter((item) => item.passed).length, failed: results.filter((item) => !item.passed).length, scenarios: results, modelCalls };
  await mkdir(new URL("./reports/", import.meta.url), { recursive: true });
  await writeFile(new URL("./reports/pipeline-latest.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
  console.log(`HomeNext mocked end-to-end pipeline evaluation: ${results.filter((item) => item.passed).length}/${results.length} scenarios passed (mocked provider responses; not live-provider accuracy).`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  globalThis.fetch = originalFetch;
});
