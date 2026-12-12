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

  // 2. LLM structured fact extraction + Zod validation/normalization
  const extraction = await extractWithGroq(input);

  // 3. Combined raw-text + extracted-facts safety check (Section 8 & A4)
  const safety = evaluateSafety({
    description: input.description,
    clarificationHistory: input.clarificationHistory,
    facts: extraction.facts,
  });

  // 4. Deterministic TypeScript decision engine (excludes relevantContext)
  const decision = evaluateDecision({
    facts: extraction.facts,
    safety,
    anchorContext: input.anchorContext,
    clarificationCount,
    maxQuestions: MAX_CLARIFICATION_QUESTIONS,
  });

  // 5. Safety emergency override if extracted facts revealed a hazard
  if (safety.status === "emergency") {
    const explanation = buildApprovedTemplateExplanation({
      facts: extraction.facts,
      decision,
      safety,
      fallbackReason: "safety_bypass",
      model: extraction.meta.model,
    });
    return {
      facts: extraction.facts,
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
            facts: extraction.facts,
            decision,
            safety,
            fallbackReason: "safety_bypass",
            model: extraction.meta.model,
          })
        : null;

    return {
      facts: extraction.facts,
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
        facts: extraction.facts,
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
    facts: extraction.facts,
    decision,
    safety,
  });

  return {
    facts: extraction.facts,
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
