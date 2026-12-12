import { evaluateDecision } from "@/lib/decisionEngine";
import {
  buildApprovedTemplateExplanation,
  generateExplanation,
} from "@/lib/explanationGenerator";
import type { ExtractRequestInput } from "@/lib/extractionSchema";
import { extractWithGroq } from "@/lib/groqExtract";
import { getKnowledgeBaseEntry } from "@/lib/knowledgeBase";
import { evaluateSafety } from "@/lib/safetyEngine";
import {
  MAX_CLARIFICATION_QUESTIONS,
  type ClarificationQuestion,
  type ExtractedFacts,
  type ExtractSuccessResponse,
} from "@/types/extraction";

function inferEmergencyFacts(
  input: ExtractRequestInput,
  detectedSigns: ExtractedFacts["warningSigns"]
): ExtractedFacts {
  const lower = `${input.description} ${input.clarificationHistory
    .map((t) => t.answer)
    .join(" ")}`.toLowerCase();

  if (/\b(?:ac|air\s*conditioner|split\s*ac|cooling)\b/.test(lower)) {
    return {
      category: "ac",
      symptom: "other",
      duration: "unknown",
      severity: "severe",
      warningSigns: detectedSigns,
      relevantContext: [],
      missingInformation: [],
      confidence: "high",
    };
  }

  if (
    /\b(?:socket|switch|switchboard|breaker|mcb|wire|wiring|plug|spark|shock)\b/.test(
      lower
    )
  ) {
    return {
      category: "electrical",
      symptom: detectedSigns.includes("sparks")
        ? "sparking_or_overheating"
        : detectedSigns.includes("exposed_wiring")
        ? "wiring_concern"
        : "other",
      duration: "unknown",
      severity: "severe",
      warningSigns: detectedSigns,
      relevantContext: [],
      missingInformation: [],
      confidence: "high",
    };
  }

  return {
    category: "other",
    symptom: "other",
    duration: "unknown",
    severity: "severe",
    warningSigns: detectedSigns,
    relevantContext: [],
    missingInformation: [],
    confidence: "high",
  };
}

function pickFallbackKbQuestion(
  facts: ExtractedFacts,
  askedQuestions: string[],
  questionCount: number
): ClarificationQuestion | null {
  if (questionCount >= MAX_CLARIFICATION_QUESTIONS) return null;
  const kb = getKnowledgeBaseEntry(facts.category);
  const askedLower = new Set(askedQuestions.map((q) => q.trim().toLowerCase()));

  for (const q of kb.relevantClarificationQuestions) {
    if (!askedLower.has(q.question.trim().toLowerCase())) {
      return {
        id: q.id,
        question: q.question,
        answerChips: q.answerChips,
      };
    }
  }

  const genericDuration = {
    id: `fallback_duration_${questionCount + 1}`,
    question: "How long has this issue been happening?",
    answerChips: ["Started today", "A few days", "More than a week", "I'm not sure"],
  };
  if (!askedLower.has(genericDuration.question.toLowerCase())) {
    return genericDuration;
  }

  return {
    id: `fallback_severity_${questionCount + 1}`,
    question: "How disruptive or severe is this right now?",
    answerChips: ["Mild", "Moderate", "Severe", "I'm not sure"],
  };
}

function hasExplicitNoHouseholdNeeds(input: ExtractRequestInput): boolean {
  if (input.entryPath !== "not_sure" || input.clarificationHistory.length === 0) {
    return false;
  }

  const lastTurn = input.clarificationHistory[input.clarificationHistory.length - 1];
  const question = lastTurn.question.toLowerCase();
  const answer = lastTurn.answer.trim().toLowerCase().replace(/[.!?]+$/g, "");

  const isBroadHouseholdQuestion =
    /other household systems|anything else|anything at home|anything in your home|household needs|home needs|any concerns/.test(question);
  const isExplicitNegative =
    /^(?:no[, ]*)?(?:everything is fine|everything(?:'s| is) okay|all (?:fine|good)|nothing(?: needs attention)?|no issues(?: right now)?|no concerns(?: right now)?|it's fine|its fine|all clear)$/.test(answer) ||
    /^no[, ]+(?:everything is fine|everything(?:'s| is) okay|all (?:fine|good)|nothing(?: needs attention)?|no issues|no concerns|it's fine|its fine)$/.test(answer);

  return isBroadHouseholdQuestion && isExplicitNegative;
}

function buildNoActionFacts(): ExtractedFacts {
  return {
    category: "unknown",
    symptom: "unknown",
    duration: "unknown",
    severity: "unknown",
    warningSigns: ["none_reported"],
    relevantContext: ["Customer confirmed no current household concerns."],
    missingInformation: [],
    confidence: "high",
  };
}

export async function runAssessmentPipeline(
  input: ExtractRequestInput
): Promise<ExtractSuccessResponse> {
  const clarificationCount = input.clarificationHistory.length;
  const askedQuestions = input.clarificationHistory.map((t) => t.question);

  // 1. Raw-text safety check BEFORE LLM extraction (Section 8)
  const rawSafety = evaluateSafety({
    description: input.description,
    clarificationHistory: input.clarificationHistory,
  });

  if (rawSafety.status === "emergency") {
    const emergencyFacts = inferEmergencyFacts(input, rawSafety.detectedSigns);
    const decision = evaluateDecision({
      facts: emergencyFacts,
      safety: rawSafety,
      anchorContext: input.anchorContext,
      clarificationCount,
      maxQuestions: MAX_CLARIFICATION_QUESTIONS,
    });
    const explanation = buildApprovedTemplateExplanation({
      facts: emergencyFacts,
      decision,
      safety: rawSafety,
      fallbackReason: "safety_bypass",
    });

    return {
      facts: emergencyFacts,
      clarification: {
        question: null,
        questionCount: clarificationCount,
        maxQuestions: MAX_CLARIFICATION_QUESTIONS,
        isComplete: true,
      },
      safety: rawSafety,
      decision,
      explanation,
      meta: {
        model: "safety_bypass",
        attemptCount: 0,
      },
    };
  }

  // Path B starts with a deterministic, category-neutral check-in.
  // The previous booking category must not be treated as evidence of a current need.
  if (
    input.entryPath === "not_sure" &&
    input.description.trim().length === 0 &&
    clarificationCount === 0
  ) {
    const facts: ExtractedFacts = {
      category: "unknown",
      symptom: "unknown",
      duration: "unknown",
      severity: "unknown",
      warningSigns: ["none_reported"],
      relevantContext: [],
      missingInformation: ["current_household_need"],
      confidence: "low",
    };
    const safety = evaluateSafety({
      description: input.description,
      clarificationHistory: input.clarificationHistory,
      facts,
    });
    const decision = evaluateDecision({
      facts,
      safety,
      anchorContext: input.anchorContext,
      clarificationCount,
      maxQuestions: MAX_CLARIFICATION_QUESTIONS,
    });

    return {
      facts,
      clarification: {
        question: {
          id: "path_b_general_checkin",
          question: "Is there anything in your home that you have noticed or would like to check?",
          answerChips: [
            "Something is not working properly",
            "Routine upkeep or cleaning",
            "No concerns right now",
            "I'm not sure",
          ],
          reason: "Start with your current household needs, not your previous booking.",
        },
        questionCount: 0,
        maxQuestions: MAX_CLARIFICATION_QUESTIONS,
        isComplete: false,
      },
      safety,
      decision,
      explanation: null,
      meta: {
        model: "deterministic_path_b_checkin",
        attemptCount: 0,
      },
    };
  }

  // 2. LLM structured fact extraction + Zod validation/normalization
  const extraction = await extractWithGroq(input);

  // 3. Combined raw-text + extracted-facts safety check (Section 8 & A4)
  const safety = evaluateSafety({
    description: input.description,
    clarificationHistory: input.clarificationHistory,
    facts: extraction.facts,
  });

  // Path B: an explicit negative answer to the broad household check-in is a valid outcome.
  // Safety always takes precedence; no-action is only applied when safety is clear.
  const noHouseholdNeedsConfirmed =
    safety.status === "clear" && hasExplicitNoHouseholdNeeds(input);
  const finalFacts = noHouseholdNeedsConfirmed
    ? buildNoActionFacts()
    : extraction.facts;

  // 4. Deterministic TypeScript decision engine (excludes relevantContext)
  const decision = noHouseholdNeedsConfirmed
    ? {
        urgency: "no_action" as const,
        primaryAction: "no_action_needed" as const,
        reasonCodes: ["PATH_B_NO_CURRENT_NEEDS_CONFIRMED"],
        approvedExplanationFacts: [
          "The customer explicitly confirmed that no household system needs attention right now.",
          "No service recommendation is appropriate without a current concern.",
        ],
        needsClarification: false,
        serviceBriefEligible: false,
        urbanCompanyCtaEligible: false,
      }
    : evaluateDecision({
        facts: finalFacts,
        safety,
        anchorContext: input.anchorContext,
        clarificationCount,
        maxQuestions: MAX_CLARIFICATION_QUESTIONS,
      });

  // A confirmed no-need outcome is deterministic and does not require an LLM explanation.
  if (noHouseholdNeedsConfirmed) {
    const explanation = buildApprovedTemplateExplanation({
      facts: finalFacts,
      decision,
      safety,
      fallbackReason: "not_applicable",
      model: extraction.meta.model,
    });
    return {
      facts: finalFacts,
      clarification: {
        question: null,
        questionCount: clarificationCount,
        maxQuestions: MAX_CLARIFICATION_QUESTIONS,
        isComplete: true,
      },
      safety,
      decision,
      explanation,
      meta: extraction.meta,
    };
  }

  // 5. Safety emergency override if extracted facts revealed a hazard
  if (safety.status === "emergency") {
    const explanation = buildApprovedTemplateExplanation({
      facts: finalFacts,
      decision,
      safety,
      fallbackReason: "safety_bypass",
      model: extraction.meta.model,
    });
    return {
      facts: finalFacts,
      clarification: {
        question: null,
        questionCount: clarificationCount,
        maxQuestions: MAX_CLARIFICATION_QUESTIONS,
        isComplete: true,
      },
      safety,
      decision,
      explanation,
      meta: extraction.meta,
    };
  }

  // 6. Ambiguous warning sign (A4: ask confirmation question, withhold ordinary recommendation & UC CTA)
  if (safety.status === "ambiguous") {
    const question =
      clarificationCount < MAX_CLARIFICATION_QUESTIONS
        ? safety.confirmationQuestion
        : null;
    const explanation =
      question === null
        ? buildApprovedTemplateExplanation({
            facts: finalFacts,
            decision,
            safety,
            fallbackReason: "safety_bypass",
            model: extraction.meta.model,
          })
        : null;

    return {
      facts: finalFacts,
      clarification: {
        question,
        questionCount: clarificationCount,
        maxQuestions: MAX_CLARIFICATION_QUESTIONS,
        isComplete: question === null,
      },
      safety,
      decision,
      explanation,
      meta: extraction.meta,
    };
  }

  // 7. Clarification still needed per deterministic decision engine
  if (decision.primaryAction === "ask_more") {
    const nextQuestion =
      extraction.clarification.question ??
      pickFallbackKbQuestion(extraction.facts, askedQuestions, clarificationCount);

    if (nextQuestion) {
      return {
        facts: finalFacts,
        clarification: {
          question: nextQuestion,
          questionCount: clarificationCount,
          maxQuestions: MAX_CLARIFICATION_QUESTIONS,
          isComplete: false,
        },
        safety,
        decision,
        explanation: null,
        meta: extraction.meta,
      };
    }
  }

  // 8. Final decision ready -> LLM explanation with safety & claims post-check + template fallback
  const explanation = await generateExplanation({
    facts: finalFacts,
    decision,
    safety,
  });

  return {
    facts: finalFacts,
    clarification: {
      question: null,
      questionCount: clarificationCount,
      maxQuestions: MAX_CLARIFICATION_QUESTIONS,
      isComplete: true,
    },
    safety,
    decision,
    explanation,
    meta: extraction.meta,
  };
}
