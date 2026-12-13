import { z } from "zod";
import { getKnowledgeBaseEntry } from "@/lib/knowledgeBase";
import { runExplanationPostCheck } from "@/lib/postCheck";
import type {
  DecisionResult,
  ExplanationContent,
  ExplanationResult,
  FallbackReason,
  FollowUpAnswerResult,
  SafetyCheckResult,
} from "@/types/decision";
import type { ExtractedFacts } from "@/types/extraction";

const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
const EXPLANATION_TIMEOUT_MS = 15_000;

export function normalizeModelStringList(value: unknown): unknown {
  if (typeof value === "string") {
    const cleaned = value.trim();
    return cleaned ? [cleaned] : [];
  }
  return value;
}

const ModelStringListSchema = z.preprocess(
  normalizeModelStringList,
  z.array(z.string().trim().min(3).max(220))
);

const ExplanationContentSchema = z.object({
  summary: z.string().trim().min(10).max(500),
  whatMightBeHappening: z.string().trim().min(10).max(500),
  whyThisStep: z.string().trim().min(10).max(500),
  whyNotAlternatives: z.string().trim().min(5).max(400),
  whatToObserveOrPrepare: z.preprocess(
    normalizeModelStringList,
    z.array(z.string().trim().min(3).max(200)).min(1).max(4)
  ),
  questionsForProvider: z.preprocess(
    normalizeModelStringList,
    z.array(z.string().trim().min(3).max(200)).max(4)
  ),
  cannotDetermineRemotely: ModelStringListSchema.pipe(z.array(z.string().trim().min(3).max(220)).min(1).max(4)),
});

const FollowUpSchema = z.object({
  answer: z.string().trim().min(8).max(700),
});

function formatToken(token: string): string {
  return token
    .split("_")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

export function buildApprovedTemplateExplanation(params: {
  facts: ExtractedFacts;
  decision: DecisionResult;
  safety: SafetyCheckResult;
  fallbackReason?: FallbackReason;
  postCheckViolations?: string[];
  model?: string;
}): ExplanationResult {
  const { facts, decision, safety } = params;
  const kb = getKnowledgeBaseEntry(facts.category);
  const symptomInfo = kb.recognizedSymptoms[facts.symptom];
  const symptomLabel = symptomInfo?.label ?? formatToken(facts.symptom);

  if (safety.status === "emergency" || decision.primaryAction === "emergency_guidance") {
    const hazards =
      safety.detectedSigns.length > 0
        ? safety.detectedSigns.map(formatToken).join(", ")
        : "a potential safety hazard";

    return {
      summary: `We detected a safety warning sign (${hazards}) and stopped ordinary troubleshooting immediately.`,
      whatMightBeHappening:
        "Not a diagnosis: warning signs such as burning odors, sparks, smoke, gas odor, shock, or water near electrical components can indicate an active hazard.",
      whyThisStep:
        "Safety takes priority over appliance troubleshooting or routine service booking until the area is made safe.",
      whyNotAlternatives:
        "Basic checks, monitoring, and routine service suggestions are skipped because safety hazards require immediate caution first.",
      whatToObserveOrPrepare: safety.guidanceSteps,
      questionsForProvider: [],
      cannotDetermineRemotely: [
        "Whether electrical wiring, gas lines, or internal components are actively damaged cannot be checked remotely.",
      ],
      source: "template_fallback",
      fallbackReason: params.fallbackReason ?? "safety_bypass",
      postCheckPassed: true,
      postCheckViolations: params.postCheckViolations,
      model: params.model,
    };
  }

  if (safety.status === "ambiguous") {
    return {
      summary:
        "A possible safety warning sign was mentioned as uncertain, so ordinary recommendations are paused until it is confirmed absent.",
      whatMightBeHappening:
        "Not a diagnosis: until a potential hazard such as a burning odor, sparks, or water near wiring is clearly ruled out, we take a conservative approach.",
      whyThisStep:
        "Confirming whether any warning sign is present ensures we never suggest routine checks when an urgent hazard might exist.",
      whyNotAlternatives:
        "Ordinary service booking or basic DIY checks are withheld until the safety check is resolved.",
      whatToObserveOrPrepare: safety.guidanceSteps,
      questionsForProvider: [],
      cannotDetermineRemotely: kb.limitationsAndUnsupportedClaims,
      source: "template_fallback",
      fallbackReason: params.fallbackReason ?? "safety_bypass",
      postCheckPassed: true,
      postCheckViolations: params.postCheckViolations,
      model: params.model,
    };
  }

  if (decision.primaryAction === "no_action_needed") {
    return {
      summary: "You indicated that nothing in your home needs attention right now. No service action is needed based on what you shared.",
      whatMightBeHappening: "No current household issue was reported, so there is no problem to diagnose.",
      whyThisStep: "Taking no action is the appropriate outcome when you have confirmed that nothing needs attention.",
      whyNotAlternatives: "Arranging a service without a current concern could create unnecessary work.",
      whatToObserveOrPrepare: ["You can return to HomeNext if you notice a new issue or want to check a specific household need later."],
      questionsForProvider: [],
      cannotDetermineRemotely: [],
      source: "template_fallback",
      fallbackReason: params.fallbackReason ?? "not_applicable",
      postCheckPassed: true,
      postCheckViolations: params.postCheckViolations,
      model: params.model,
    };
  }

  const possibilities =
    symptomInfo?.nonDiagnosticPossibilities[0] ??
    "There are several possible mechanical, setting, or upkeep reasons that cannot be confirmed without an on-site check.";

  let whyThisStep =
    "This step fits the reported symptom, duration, severity, and absence of warning signs.";
  let whyNotAlternatives =
    "Other options would either do too little or recommend an unnecessary visit right now.";
  let whatToObserve = kb.safeBasicChecks.slice(0, 3);
  let questionsForProvider: string[] = [];

  switch (decision.primaryAction) {
    case "safe_basic_check":
      whyThisStep =
        "Because the issue appears mild and recent with no safety warning signs, starting with safe basic checks avoids booking a visit before ruling out simple setting or airflow causes.";
      whyNotAlternatives =
        "Booking a technician immediately is not necessary yet before basic settings and safe visual checks are verified.";
      whatToObserve = kb.safeBasicChecks;
      break;
    case "monitor":
      whyThisStep =
        "With mild, short-lived symptoms and no warning signs, observing performance briefly helps confirm whether the issue settles or persists.";
      whyNotAlternatives =
        "Immediate professional intervention is not justified while symptoms remain mild and recent.";
      whatToObserve = kb.monitoringGuidance;
      break;
    case "society_or_landlord":
      whyThisStep =
        kb.alternativeActions.societyOrLandlord ??
        "Checking with building maintenance or your landlord first avoids duplicate or unauthorized work.";
      whyNotAlternatives =
        "Booking an independent technician before checking building-level supply or landlord coverage may be premature.";
      questionsForProvider = [
        "Is this issue affecting multiple units or only this home?",
      ];
      break;
    case "manufacturer_service":
      whyThisStep =
        kb.alternativeActions.manufacturerService ??
        "Brand-authorized service helps protect warranty coverage and handles proprietary error codes.";
      whyNotAlternatives =
        "General third-party servicing may affect active manufacturer warranty terms.";
      questionsForProvider = [
        "Is this issue covered under my active warranty or service plan?",
      ];
      break;
    case "professional":
      whyThisStep =
        "The symptom has persisted or has moderate-to-severe impact without resolving on its own, so scheduling a qualified technician is appropriate.";
      whyNotAlternatives =
        "Simply monitoring or doing basic checks alone is unlikely to resolve a persistent or leaking issue.";
      whatToObserve = [
        "Note when the issue happens most clearly and whether anything changed recently.",
        "Keep the area around the unit or fixture clear and dry before any visit.",
      ];
      questionsForProvider = [
        "What inspection checks will you perform first to find the root cause?",
        "Will you share an estimate and scope before replacing parts or starting extra work?",
      ];
      break;
    case "cannot_assess":
      whyThisStep =
        "There is not enough clear detail (or the topic is outside HomeNext's deep guidance) to recommend a specific technical action responsibly.";
      whyNotAlternatives =
        "Guessing a cause or defaulting to a service booking without sufficient facts would not be reliable.";
      whatToObserve = [
        "Note the exact symptom, how long it has been happening, and any visible changes if you decide to share more later.",
      ];
      break;
    case "ask_more":
      whyThisStep =
        "One or more key details such as duration or severity are still missing.";
      whyNotAlternatives =
        "Deciding before clarifying key facts would risk an inaccurate recommendation.";
      break;
  }

  return {
    summary: `Reported ${kb.displayName.toLowerCase()} concern: ${symptomLabel.toLowerCase()} (${formatToken(
      facts.duration
    ).toLowerCase()}, ${formatToken(facts.severity).toLowerCase()} severity).`,
    whatMightBeHappening: `Not a diagnosis: ${possibilities}`,
    whyThisStep,
    whyNotAlternatives,
    whatToObserveOrPrepare: whatToObserve,
    questionsForProvider,
    cannotDetermineRemotely: kb.limitationsAndUnsupportedClaims,
    source: "template_fallback",
    fallbackReason: params.fallbackReason,
    postCheckPassed: true,
    postCheckViolations: params.postCheckViolations,
    model: params.model,
  };
}

function stripJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

export async function generateExplanation(params: {
  facts: ExtractedFacts;
  decision: DecisionResult;
  safety: SafetyCheckResult;
}): Promise<ExplanationResult> {
  const { facts, decision, safety } = params;

  if (
    safety.status === "emergency" ||
    safety.status === "ambiguous" ||
    decision.primaryAction === "ask_more"
  ) {
    return buildApprovedTemplateExplanation({
      facts,
      decision,
      safety,
      fallbackReason: "safety_bypass",
    });
  }

  const apiKey = process.env.GROQ_API_KEY?.trim();
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const fallback = (params: Parameters<typeof buildApprovedTemplateExplanation>[0]) => {
    console.warn(JSON.stringify({
      event: "explanation_fallback",
      reason: params.fallbackReason ?? "unspecified",
      model,
      postCheckViolations: params.postCheckViolations ?? [],
    }));
    return buildApprovedTemplateExplanation(params);
  };


  if (!apiKey) {
    return fallback({
      facts,
      decision,
      safety,
      fallbackReason: "provider_error",
      model,
    });
  }

  const kb = getKnowledgeBaseEntry(facts.category);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EXPLANATION_TIMEOUT_MS);

  try {
    const systemPrompt = [
      "You are HomeNext's explanation writer.",
      "The deterministic TypeScript engine has ALREADY selected urgency and primaryAction. You MUST explain only that selected decision.",
      "STRICT RULES:",
      "- NEVER change, question, or contradict urgency or primaryAction.",
      "- Use ONLY the provided extracted facts, selected decision, and approved knowledge-base content.",
      "- Frame 'whatMightBeHappening' explicitly as possibilities, NOT a confirmed diagnosis.",
      "- NEVER include dangerous DIY instructions (do not tell users to open electrical panels, touch wires, or refill refrigerant).",
      "- NEVER invent prices, rupee/dollar amounts, discounts, technician availability, appointment slots, or emergency phone numbers.",
      "- Output ONLY valid JSON matching the required shape.",
    ].join("\n");

    const userPrompt = JSON.stringify({
      facts: {
        category: facts.category,
        symptom: facts.symptom,
        duration: facts.duration,
        severity: facts.severity,
        warningSigns: facts.warningSigns,
      },
      selectedDecision: {
        urgency: decision.urgency,
        primaryAction: decision.primaryAction,
        reasonCodes: decision.reasonCodes,
        approvedExplanationFacts: decision.approvedExplanationFacts,
      },
      approvedKnowledgeBase: {
        displayName: kb.displayName,
        symptomGuidance: kb.recognizedSymptoms[facts.symptom] ?? null,
        safeBasicChecks: kb.safeBasicChecks,
        monitoringGuidance: kb.monitoringGuidance,
        professionalServiceConditions: kb.professionalServiceConditions,
        alternativeActions: kb.alternativeActions,
        limitations: kb.limitationsAndUnsupportedClaims,
      },
      requiredShape: {
        summary: "string (1-2 sentences)",
        whatMightBeHappening: "string starting with 'Not a diagnosis:'",
        whyThisStep: "string explaining why primaryAction and urgency fit",
        whyNotAlternatives: "string explaining why closest alternatives were not chosen",
        whatToObserveOrPrepare: ["string"],
        questionsForProvider: ["string (empty array if not professional/landlord/manufacturer)"],
        cannotDetermineRemotely: ["string"],
      },
    });

    const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_completion_tokens: 1800,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      return fallback({
        facts,
        decision,
        safety,
        fallbackReason: "rate_limited",
        model,
      });
    }

    if (!response.ok) {
      console.warn(JSON.stringify({ event: "explanation_provider_http_error", status: response.status, model }));
      return fallback({
        facts,
        decision,
        safety,
        fallbackReason: "provider_error",
        model,
      });
    }

    const rawBody = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const rawContent = rawBody?.choices?.[0]?.message?.content;
    if (!rawContent) {
      return fallback({
        facts,
        decision,
        safety,
        fallbackReason: "provider_error",
        model,
      });
    }

    const parsedJson = JSON.parse(stripJsonFences(rawContent)) as unknown;
    const validated = ExplanationContentSchema.safeParse(parsedJson);
    if (!validated.success) {
      // Log only structural validation metadata; never log model output or user content.
      const schemaIssues = validated.error.issues.slice(0, 12).map((issue) => ({
        path: issue.path.join("."),
        code: issue.code,
      }));
      console.warn(JSON.stringify({
        event: "explanation_schema_validation_failed",
        model,
        issues: schemaIssues,
      }));
      return fallback({
        facts,
        decision,
        safety,
        fallbackReason: "post_check_failed",
        postCheckViolations: schemaIssues.map((issue) => `schema:${issue.path || "root"}:${issue.code}`),
        model,
      });
    }

    const content: ExplanationContent = validated.data;
    const postCheck = runExplanationPostCheck({
      texts: [
        content.summary,
        content.whatMightBeHappening,
        content.whyThisStep,
        content.whyNotAlternatives,
        ...content.whatToObserveOrPrepare,
        ...content.questionsForProvider,
        ...content.cannotDetermineRemotely,
      ],
      decision,
      safetyStatus: safety.status,
    });

    if (!postCheck.passed) {
      return fallback({
        facts,
        decision,
        safety,
        fallbackReason: "post_check_failed",
        postCheckViolations: postCheck.violations,
        model,
      });
    }

    return {
      ...content,
      source: "llm",
      postCheckPassed: true,
      model,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return fallback({
      facts,
      decision,
      safety,
      fallbackReason: isTimeout ? "timeout" : "provider_error",
      model,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function generateFollowUpAnswer(params: {
  facts: ExtractedFacts;
  decision: DecisionResult;
  safetyStatus: SafetyCheckResult["status"];
  question: string;
}): Promise<FollowUpAnswerResult> {
  const { facts, decision, safetyStatus, question } = params;

  // Safety states must never be answered by a generative model.
  if (safetyStatus === "emergency") {
    return {
      answer: "Stay away from the affected appliance and area. Do not attempt repairs. Switch off power only if the main switch is dry, unobstructed, and safe to reach. If there is immediate danger, leave the area and contact local emergency services or your utility provider from a safe location. HomeNext cannot verify local emergency contact details.",
      source: "template_fallback",
      fallbackReason: "safety_bypass",
      postCheckPassed: true,
    };
  }

  if (safetyStatus === "ambiguous") {
    return {
      answer: "A possible safety warning sign has not yet been ruled out. Stay away from the affected area and do not attempt repairs or ordinary checks. Please answer the safety confirmation question. If there is immediate danger, move to safety and contact local emergency services or your utility provider from a safe location.",
      source: "template_fallback",
      fallbackReason: "safety_bypass",
      postCheckPassed: true,
    };
  }

  const kb = getKnowledgeBaseEntry(facts.category);

  const fallback = (
    reason: FallbackReason,
    violations?: string[]
  ): FollowUpAnswerResult => ({
    answer: `Based on the current assessment (${formatToken(
      decision.primaryAction
    )}, urgency: ${formatToken(
      decision.urgency
    )}), we recommend sticking with this next step using the approved observations above. Exact internal causes, repair pricing, and technician availability cannot be confirmed remotely.`,
    source: "template_fallback",
    fallbackReason: reason,
    postCheckPassed: true,
    postCheckViolations: violations,
  });

  const apiKey = process.env.GROQ_API_KEY?.trim();
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  if (!apiKey) {
    return fallback("provider_error");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EXPLANATION_TIMEOUT_MS);

  try {
    const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_completion_tokens: 900,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: [
              "Answer the customer's follow-up question concisely using ONLY extracted facts, the already-selected decision, and approved KB content.",
              "NEVER change urgency or primaryAction, never invent diagnoses, prices, availability, emergency numbers, or unsafe DIY instructions.",
              'Return JSON only: {"answer": "..."}',
            ].join("\n"),
          },
          {
            role: "user",
            content: JSON.stringify({
              question,
              facts: {
                category: facts.category,
                symptom: facts.symptom,
                duration: facts.duration,
                severity: facts.severity,
                warningSigns: facts.warningSigns,
              },
              decision: {
                urgency: decision.urgency,
                primaryAction: decision.primaryAction,
                approvedExplanationFacts: decision.approvedExplanationFacts,
              },
              approvedKB: {
                safeBasicChecks: kb.safeBasicChecks,
                monitoringGuidance: kb.monitoringGuidance,
                professionalServiceConditions: kb.professionalServiceConditions,
                limitations: kb.limitationsAndUnsupportedClaims,
              },
            }),
          },
        ],
      }),
      signal: controller.signal,
    });

    if (response.status === 429) return fallback("rate_limited");
    if (!response.ok) return fallback("provider_error");

    const rawBody = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const rawContent = rawBody?.choices?.[0]?.message?.content;
    if (!rawContent) return fallback("provider_error");

    const parsed = FollowUpSchema.safeParse(JSON.parse(stripJsonFences(rawContent)));
    if (!parsed.success) {
      return fallback("post_check_failed", ["invalid_followup_schema"]);
    }

    const postCheck = runExplanationPostCheck({
      texts: [parsed.data.answer],
      decision,
      safetyStatus,
    });
    if (!postCheck.passed) {
      return fallback("post_check_failed", postCheck.violations);
    }

    return {
      answer: parsed.data.answer,
      source: "llm",
      postCheckPassed: true,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return fallback(isTimeout ? "timeout" : "provider_error");
  } finally {
    clearTimeout(timer);
  }
}
