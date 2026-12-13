import { evaluateDecision } from "@/lib/decisionEngine";
import type { AnchorContext } from "@/types/anchor";
import {
  buildApprovedTemplateExplanation,
  generateExplanation,
} from "@/lib/explanationGenerator";
import { getClarificationSemanticSlot, normalizeAnswerChips, type ExtractRequestInput } from "@/lib/extractionSchema";
import { extractWithGroq } from "@/lib/groqExtract";
import { getKnowledgeBaseEntry } from "@/lib/knowledgeBase";
import { evaluateSafety } from "@/lib/safetyEngine";
import {
  MAX_CLARIFICATION_QUESTIONS,
  type ClarificationQuestion,
  type ExtractedFacts,
  type ExtractSuccessResponse,
} from "@/types/extraction";

type PathBCandidate = "ac" | "plumbing" | "electrical" | "washing_machine" | "refrigerator" | "cleaning" | "painting" | "waterproofing" | "pest_control" | "chimney" | "carpentry" | "water_purifier";

const PATH_B_CANDIDATE_CHOICES: Array<{ category: PathBCandidate; labels: string[] }> = [
  { category: "ac", labels: ["ac", "air conditioner", "cooling"] },
  { category: "plumbing", labels: ["plumbing", "tap", "pipe", "drain", "water leak"] },
  { category: "electrical", labels: ["electrical", "switch", "socket", "wiring", "power"] },
  { category: "washing_machine", labels: ["washing machine", "washer"] },
  { category: "refrigerator", labels: ["refrigerator", "fridge"] },
  { category: "cleaning", labels: ["cleaning", "bathroom", "kitchen", "deep clean", "upkeep"] },
  { category: "painting", labels: ["painting", "paint"] },
  { category: "waterproofing", labels: ["waterproofing", "damp", "seepage"] },
  { category: "pest_control", labels: ["pest", "insects", "cockroach", "termite"] },
  { category: "chimney", labels: ["chimney"] },
  { category: "carpentry", labels: ["carpentry", "furniture", "woodwork"] },
  { category: "water_purifier", labels: ["water purifier", "purifier", "ro"] },
];

function anchorCategoryToPathB(anchorContext: AnchorContext): PathBCandidate | null {
  const category = anchorContext.category;
  if (!category) return null;
  if (category === "ac" || category === "plumbing" || category === "electrical" || category === "cleaning") return category;
  if (category === "appliance_repair") return null;
  if (category === "painting") return "painting";
  return null;
}

function selectPathBCandidate(answer: string, anchorContext?: AnchorContext): PathBCandidate | null {
  const normalized = answer.trim().toLowerCase();
  if (/same as (?:my )?(?:last|previous) service|check my last service area|last service area|previous booking area/.test(normalized)) {
    return anchorContext ? anchorCategoryToPathB(anchorContext) : null;
  }
  const words = new Set(normalized.split(/[^a-z0-9]+/).filter(Boolean));
  for (const candidate of PATH_B_CANDIDATE_CHOICES) {
    if (
      candidate.labels.some((label) =>
        label.length <= 3
          ? words.has(label)
          : normalized === label || normalized.includes(label)
      )
    ) {
      return candidate.category;
    }
  }
  return null;
}

function selectPathBCandidates(answer: string, anchorContext?: AnchorContext): PathBCandidate[] {
  const normalized = answer.trim().toLowerCase();
  if (/same as (?:my )?(?:last|previous) service|last service area|previous booking area/.test(normalized)) {
    const anchored = anchorContext ? anchorCategoryToPathB(anchorContext) : null;
    return anchored ? [anchored] : [];
  }
  const words = new Set(normalized.split(/[^a-z0-9]+/).filter(Boolean));
  const matches = PATH_B_CANDIDATE_CHOICES.filter((candidate) =>
    candidate.labels.some((label) =>
      label.length <= 3
        ? words.has(label)
        : normalized.includes(label)
    )
  ).map((candidate) => candidate.category);
  return [...new Set(matches)].slice(0, 3);
}

const PATH_B_CATEGORY_LABELS: Record<PathBCandidate, string> = {
  ac: "AC",
  plumbing: "Plumbing",
  electrical: "Electrical",
  washing_machine: "Washing machine",
  refrigerator: "Refrigerator",
  cleaning: "Cleaning",
  painting: "Painting",
  waterproofing: "Waterproofing",
  pest_control: "Pest control",
  chimney: "Chimney",
  carpentry: "Carpentry",
  water_purifier: "Water purifier",
};

function buildPathBMultiNeedQuestion(categories: PathBCandidate[]): ClarificationQuestion {
  const labels = categories.map((category) => PATH_B_CATEGORY_LABELS[category]);
  return {
    id: "path_b_describe_selected_areas",
    question: `Briefly describe what you noticed in each selected area: ${labels.join(", ")}. Include how long it has been happening if you know.`,
    answerChips: ["No specific issue, routine check only", "A problem has started recently", "It has been happening for a while"],
    reason: "Describe only what you have actually noticed. HomeNext will assess each selected area separately and may return fewer than three needs.",
  };
}

function unknownFactsForCategory(category: PathBCandidate): ExtractedFacts {
  const base = {
    duration: "unknown" as const,
    severity: "unknown" as const,
    warningSigns: ["none_reported"] as ExtractedFacts["warningSigns"],
    relevantContext: ["The customer selected this household area but did not provide enough category-specific detail to extract a symptom."],
    missingInformation: ["specific_symptom"],
    confidence: "low" as const,
  };
  return { ...base, category, symptom: "unknown" } as ExtractedFacts;
}

function buildPathBCategoryQuestion(anchorContext: AnchorContext): ClarificationQuestion {
  const anchoredCategory = anchorCategoryToPathB(anchorContext);
  const elapsed = anchorContext.date.method === "exact" && typeof anchorContext.date.elapsedDays === "number"
    ? ` Your last ${anchorContext.category?.replaceAll("_", " ") ?? "service"} was ${anchorContext.date.elapsedDays} days ago.`
    : anchorContext.date.method === "approximate"
      ? ` Your last service timing is approximate (${anchorContext.date.displayLabel}).`
      : "";
  const sameServiceChip = anchoredCategory
    ? [`Check my last service area (${anchorContext.category?.replaceAll("_", " ")})`]
    : [];
  const homeContext = anchorContext.homeType
    ? ` Home type: ${anchorContext.homeType === "apartment" ? "apartment" : "independent house"}.`
    : "";
  return {
    id: "path_b_choose_area",
    question: `Which areas would you like to check? You can list up to three, separated by commas.${elapsed}${homeContext}`,
    answerChips: [...sameServiceChip, "AC", "Plumbing", "Electrical", "Washing machine", "Refrigerator", "Cleaning", "Painting", "Waterproofing", "Pest control", "Chimney", "Carpentry", "Water purifier"],
    reason: "Choose only areas where you have a current concern or a planned task. The previous service is shown only as context; it is never treated as proof that work is needed.",
  };
}

function buildPathBConcernQuestion(category: PathBCandidate): ClarificationQuestion {
  const questions: Record<PathBCandidate, ClarificationQuestion> = {
    ac: { id: "path_b_ac_concern", question: "What would you like to check about your AC?", answerChips: ["Cooling", "Water leakage", "Noise or smell", "Not turning on", "Routine service"] },
    plumbing: { id: "path_b_plumbing_concern", question: "What have you noticed with your plumbing?", answerChips: ["Leak or dripping", "Slow or blocked drain", "Low water pressure", "No water", "Routine check"] },
    electrical: { id: "path_b_electrical_concern", question: "What have you noticed with the electrical fitting?", answerChips: ["Breaker trips", "Flickering lights", "Socket or switch issue", "Wiring concern", "Routine check"] },
    washing_machine: { id: "path_b_washer_concern", question: "What would you like to check about your washing machine?", answerChips: ["Not draining", "Not spinning", "Water leak", "Noise or vibration", "Routine check"] },
    refrigerator: { id: "path_b_fridge_concern", question: "What would you like to check about your refrigerator?", answerChips: ["Not cooling", "Frost buildup", "Water leak", "Noise", "Routine check"] },
    cleaning: { id: "path_b_cleaning_concern", question: "Which cleaning or upkeep need do you have in mind?", answerChips: ["Bathroom deep clean", "Kitchen cleaning", "Stain or scale removal", "General upkeep", "No cleaning needed"] },
    painting: { id: "path_b_painting_concern", question: "What would you like to check about the paintwork?", answerChips: ["Peeling or damaged paint", "Fresh painting", "Inspection only"] },
    waterproofing: { id: "path_b_waterproofing_concern", question: "What have you noticed on the wall or ceiling?", answerChips: ["Damp patch", "Seepage", "Peeling paint", "Inspection only"] },
    pest_control: { id: "path_b_pest_concern", question: "What pest-related concern have you noticed?", answerChips: ["Insects seen", "Recurring pests", "Preventive check"] },
    chimney: { id: "path_b_chimney_concern", question: "What would you like to check about the chimney?", answerChips: ["Reduced suction", "Grease buildup", "Routine cleaning"] },
    carpentry: { id: "path_b_carpentry_concern", question: "What would you like to check around furniture or fittings?", answerChips: ["Loose or broken fitting", "Door or drawer issue", "Furniture repair"] },
    water_purifier: { id: "path_b_purifier_concern", question: "What would you like to check about the water purifier?", answerChips: ["Water taste or flow", "Filter concern", "Routine service"] },
  };
  return questions[category];
}

function factsFromPathBConcern(category: PathBCandidate, answer: string): ExtractedFacts | null {
  const value = answer.trim().toLowerCase();
  const base = {
    duration: "unknown" as const,
    severity: "unknown" as const,
    warningSigns: ["none_reported"] as ExtractedFacts["warningSigns"],
    relevantContext: ["Path B concern selected explicitly by the customer."],
    missingInformation: [],
    confidence: "high" as const,
  };
  const make = (symptom: string, duration: ExtractedFacts["duration"] = base.duration, severity: ExtractedFacts["severity"] = base.severity) =>
    ({ ...base, category, symptom, duration, severity }) as ExtractedFacts;

  if (category === "ac") {
    if (/mild cooling.*today/.test(value)) return make("weak_cooling", "started_today", "mild");
    if (/weak.*several days|cooling.*few days/.test(value)) return make("weak_cooling", "few_days", "moderate");
    if (/^no cooling$/.test(value)) return make("no_cooling", "unknown", "unknown");
    if (/water leak/.test(value)) return make("water_leak");
    if (/routine service/.test(value)) return make("unknown", "unknown", "unknown");
  }
  if (category === "plumbing") {
    if (/leak|dripping/.test(value)) return make("active_leak");
    if (/drain/.test(value)) return make("blocked_drain");
    if (/low water pressure/.test(value)) return make("low_water_pressure", "unknown", "unknown");
    if (/no water/.test(value)) return make("no_water", "unknown", "unknown");
  }
  if (category === "electrical") {
    if (/breaker/.test(value)) return make("tripping_breaker");
    if (/flickering/.test(value)) return make("flickering_lights", "unknown", "unknown");
    if (/socket|switch/.test(value)) return make("socket_or_switch_not_working");
    if (/wiring/.test(value)) return make("wiring_concern");
  }
  if (category === "washing_machine") {
    if (/drain/.test(value)) return make("not_draining");
    if (/spin/.test(value)) return make("not_spinning");
    if (/water leak/.test(value)) return make("water_leak");
    if (/noise|vibration/.test(value)) return make("excessive_vibration_or_noise");
  }
  if (category === "refrigerator") {
    if (/not cooling/.test(value)) return make("not_cooling");
    if (/frost/.test(value)) return make("freezer_too_cold_or_frost");
    if (/water leak/.test(value)) return make("water_leak");
    if (/noise/.test(value)) return make("noisy");
  }
  if (category === "cleaning") {
    if (/no cleaning needed/.test(value)) return null;
    if (/bathroom/.test(value)) return make("bathroom_deep_clean", "unknown", "unknown");
    if (/kitchen/.test(value)) return make("kitchen_grease_buildup", "unknown", "unknown");
    if (/stain|scale/.test(value)) return make("stain_or_scale_removal", "unknown", "unknown");
    if (/general upkeep/.test(value)) return make("general_upkeep", "unknown", "unknown");
  }
  if (category === "painting" && /peeling|paint/.test(value)) return make("surface_damage_or_peeling");
  if (category === "waterproofing" && /damp|seepage/.test(value)) return make("dampness_or_seepage");
  if (category === "pest_control" && /pest|insect/.test(value)) return make("pest_sighting");
  if (category === "chimney" && /suction|grease/.test(value)) return make("suction_or_grease_issue");
  if (category === "carpentry" && /fitting|door|drawer|furniture/.test(value)) return make("broken_or_loose_fitting");
  if (category === "water_purifier" && /taste|flow|filter/.test(value)) return make("filter_or_water_taste_issue");
  return null;
}

function factsForPathBCandidate(category: PathBCandidate): ExtractedFacts {
  return {
    category,
    symptom: "unknown",
    duration: "unknown",
    severity: "unknown",
    warningSigns: ["none_reported"],
    relevantContext: ["Path B candidate selected explicitly by the customer."],
    missingInformation: ["specific_symptom"],
    confidence: "high",
  } as ExtractedFacts;
}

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
  const askedSlots = new Set(askedQuestions.map(getClarificationSemanticSlot));

  for (const q of kb.relevantClarificationQuestions) {
    const slot = getClarificationSemanticSlot(`${q.id} ${q.question}`);
    const slotAlreadyAsked = slot !== "other" && askedSlots.has(slot);
    const factAlreadyKnown =
      (slot === "duration" && facts.duration !== "unknown") ||
      (slot === "severity" && facts.severity !== "unknown") ||
      (slot === "warning_signs" && !facts.warningSigns.includes("unknown"));
    if (!askedLower.has(q.question.trim().toLowerCase()) && !slotAlreadyAsked && !factAlreadyKnown) {
      return {
        id: q.id,
        question: q.question,
        answerChips: normalizeAnswerChips(q.answerChips, {
          questionText: q.question,
          category: facts.category,
          symptom: facts.symptom,
        }),
      };
    }
  }

  if (facts.duration === "unknown" && !askedSlots.has("duration")) {
    return {
      id: `fallback_duration_${questionCount + 1}`,
      question: "How long has this issue been happening?",
      answerChips: ["Started today", "A few days", "More than a week", "I'm not sure"],
    };
  }

  if (facts.severity === "unknown" && !askedSlots.has("severity")) {
    const question = "How noticeable is the impact right now?";
    return {
      id: `fallback_severity_${questionCount + 1}`,
      question,
      answerChips: normalizeAnswerChips([], {
        questionText: question,
        category: facts.category,
        symptom: facts.symptom,
      }),
    };
  }

  return null;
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
    /^(?:no concerns?(?: right now)?|no issues?(?: right now)?|no[, ]+(?:everything is fine|everything(?:'s| is) okay|all (?:fine|good)|nothing(?: needs attention)?|it's fine|its fine)|everything is fine|everything(?:'s| is) okay|all (?:fine|good)|nothing(?: needs attention)?|it's fine|its fine|all clear)$/.test(answer);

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

  // Path B uses a fixed, deterministic candidate list. The LLM cannot invent or reorder candidates.
  if (input.entryPath === "not_sure" && input.description.trim().length === 0 && clarificationCount === 1 && rawSafety.status === "clear") {
    const firstAnswer = input.clarificationHistory[0].answer.trim().toLowerCase();
    const broadQuestion = input.clarificationHistory[0].question.toLowerCase();
    if (/anything in your home|anything.*noticed|household/i.test(broadQuestion) &&
        /^(no concerns?( right now)?|no issues?( right now)?|nothing( needs attention)?|everything is fine|all clear)$/i.test(firstAnswer)) {
      const facts = buildNoActionFacts();
      const safety = evaluateSafety({ description: input.description, clarificationHistory: input.clarificationHistory, facts });
      const decision = {
        urgency: "no_action" as const,
        primaryAction: "no_action_needed" as const,
        reasonCodes: ["PATH_B_NO_CURRENT_NEEDS_CONFIRMED"],
        approvedExplanationFacts: ["The customer explicitly confirmed no current household concern."],
        needsClarification: false,
        serviceBriefEligible: false,
        urbanCompanyCtaEligible: false,
      };
      return {
        facts,
        clarification: { question: null, questionCount: 1, maxQuestions: MAX_CLARIFICATION_QUESTIONS, isComplete: true },
        safety,
        decision,
        explanation: buildApprovedTemplateExplanation({ facts, decision, safety, fallbackReason: "not_applicable" }),
        meta: { model: "deterministic_path_b_no_action", attemptCount: 0 },
      };
    }
    const category = selectPathBCandidate(firstAnswer, input.anchorContext);
    if (!category) {
      const facts = buildNoActionFacts();
      const safety = evaluateSafety({ description: input.description, clarificationHistory: input.clarificationHistory, facts });
      const decision = evaluateDecision({ facts, safety, anchorContext: input.anchorContext, clarificationCount, maxQuestions: MAX_CLARIFICATION_QUESTIONS });
      return {
        facts,
        clarification: { question: buildPathBCategoryQuestion(input.anchorContext), questionCount: 1, maxQuestions: MAX_CLARIFICATION_QUESTIONS, isComplete: false },
        safety,
        decision,
        explanation: null,
        meta: { model: "deterministic_path_b_candidates", attemptCount: 0 },
      };
    }
    const facts = factsForPathBCandidate(category);
    const safety = evaluateSafety({ description: input.description, clarificationHistory: input.clarificationHistory, facts });
    const decision = evaluateDecision({ facts, safety, anchorContext: input.anchorContext, clarificationCount, maxQuestions: MAX_CLARIFICATION_QUESTIONS });
    return {
      facts,
      clarification: { question: buildPathBConcernQuestion(category), questionCount: 1, maxQuestions: MAX_CLARIFICATION_QUESTIONS, isComplete: false },
      safety,
      decision,
      explanation: null,
      meta: { model: "deterministic_path_b_candidates", attemptCount: 0 },
    };
  }

  if (
    input.entryPath === "not_sure" &&
    input.description.trim().length === 0 &&
    clarificationCount === 2 &&
    input.clarificationHistory[clarificationCount - 1].question.toLowerCase().includes("which areas would you like to check")
  ) {
    const categories = selectPathBCandidates(input.clarificationHistory[clarificationCount - 1].answer, input.anchorContext);
    if (categories.length > 0) {
      const facts = factsForPathBCandidate(categories[0]);
      const safety = evaluateSafety({ description: input.description, clarificationHistory: input.clarificationHistory, facts });
      const decision = evaluateDecision({ facts, safety, anchorContext: input.anchorContext, clarificationCount, maxQuestions: MAX_CLARIFICATION_QUESTIONS });
      return {
        facts,
        clarification: { question: buildPathBMultiNeedQuestion(categories), questionCount: clarificationCount, maxQuestions: MAX_CLARIFICATION_QUESTIONS, isComplete: false },
        safety,
        decision,
        explanation: null,
        meta: { model: "deterministic_path_b_candidates", attemptCount: 0 },
      };
    }
  }

  if (
    input.entryPath === "not_sure" &&
    input.description.trim().length === 0 &&
    clarificationCount >= 2 &&
    /what would you like to check|what have you noticed|which cleaning or upkeep need/i.test(
      input.clarificationHistory[clarificationCount - 1].question
    )
  ) {
    const category = input.clarificationHistory
      .slice(0, -1)
      .map((turn) => selectPathBCandidate(turn.answer))
      .find((value) => value !== null) ?? null;
    if (category) {
      const finalAnswer = input.clarificationHistory[input.clarificationHistory.length - 1].answer;
      const selectedFacts = factsFromPathBConcern(category, finalAnswer);
      if (selectedFacts || (category === "cleaning" && /no cleaning needed/i.test(finalAnswer))) {
        const facts = selectedFacts ?? buildNoActionFacts();
        const safety = evaluateSafety({ description: input.description, clarificationHistory: input.clarificationHistory, facts });
        const decision = selectedFacts || safety.status !== "clear"
          ? evaluateDecision({ facts, safety, anchorContext: input.anchorContext, clarificationCount, maxQuestions: MAX_CLARIFICATION_QUESTIONS })
          : {
              urgency: "no_action" as const,
              primaryAction: "no_action_needed" as const,
              reasonCodes: ["PATH_B_NO_CLEANING_NEED_CONFIRMED"],
              approvedExplanationFacts: ["The customer confirmed that no cleaning or upkeep need is present."],
              needsClarification: false,
              serviceBriefEligible: false,
              urbanCompanyCtaEligible: false,
            };
        const explanation = safety.status === "clear"
          ? selectedFacts
            ? await generateExplanation({ facts, decision, safety })
            : buildApprovedTemplateExplanation({ facts, decision, safety, fallbackReason: "not_applicable" })
          : buildApprovedTemplateExplanation({ facts, decision, safety, fallbackReason: "safety_bypass" });
        return {
          facts,
          clarification: { question: null, questionCount: clarificationCount, maxQuestions: MAX_CLARIFICATION_QUESTIONS, isComplete: true },
          safety,
          decision,
          explanation,
          meta: { model: "deterministic_path_b_candidates", attemptCount: 0 },
        };
      }
    }
  }

  // Once a Path B category has been explicitly selected, lock extraction to that candidate.
  const pathBCandidate = input.entryPath === "not_sure"
    ? input.clarificationHistory.map((turn) => selectPathBCandidate(turn.answer, input.anchorContext)).find((value) => value !== null) ?? null
    : null;

  // Path B can assess up to three customer-selected areas independently.
  // The LLM extracts facts per area; the deterministic engine selects every action.
  if (
    input.entryPath === "not_sure" &&
    input.description.trim().length === 0 &&
    clarificationCount === 3 &&
    input.clarificationHistory[1]?.question.toLowerCase().includes("which areas would you like to check") &&
    input.clarificationHistory[2]?.question.toLowerCase().includes("briefly describe what you noticed") &&
    rawSafety.status === "clear"
  ) {
    const categories = selectPathBCandidates(input.clarificationHistory[1].answer, input.anchorContext);
    if (categories.length > 0) {
      const customerConcern = input.clarificationHistory[2].answer;
      const needs: Array<{ facts: ExtractedFacts; decision: ReturnType<typeof evaluateDecision>; explanation: Awaited<ReturnType<typeof generateExplanation>> | null }> = [];
      let attempts = 0;

      for (const category of categories) {
        const extractionInput: ExtractRequestInput = {
          ...input,
          entryPath: "attention",
          description: `Customer-selected ${category} concern: ${customerConcern}`,
          clarificationHistory: [],
        };
        const extracted = await extractWithGroq(extractionInput);
        attempts += extracted.meta.attemptCount;
        const facts = extracted.facts.category === category
          ? extracted.facts
          : unknownFactsForCategory(category);
        const safety = evaluateSafety({
          description: customerConcern,
          clarificationHistory: input.clarificationHistory,
          facts,
        });

        if (safety.status !== "clear") {
          const decision = evaluateDecision({
            facts,
            safety,
            anchorContext: input.anchorContext,
            clarificationCount: MAX_CLARIFICATION_QUESTIONS,
            maxQuestions: MAX_CLARIFICATION_QUESTIONS,
          });
          return {
            facts,
            clarification: {
              question: safety.status === "ambiguous" ? safety.confirmationQuestion : null,
              questionCount: clarificationCount,
              maxQuestions: MAX_CLARIFICATION_QUESTIONS,
              isComplete: safety.status !== "ambiguous" || safety.confirmationQuestion === null,
            },
            safety,
            decision,
            explanation: safety.status === "emergency"
              ? buildApprovedTemplateExplanation({ facts, decision, safety, fallbackReason: "safety_bypass" })
              : null,
            meta: { model: "path_b_multi_need_safety_stop", attemptCount: attempts },
          };
        }

        const decision = evaluateDecision({
          facts,
          safety,
          anchorContext: input.anchorContext,
          clarificationCount: MAX_CLARIFICATION_QUESTIONS,
          maxQuestions: MAX_CLARIFICATION_QUESTIONS,
        });
        needs.push({ facts, decision, explanation: null });
      }

      const priority: Record<string, number> = {
        emergency: 0,
        professional_soon: 1,
        plan_ahead: 2,
        monitor: 3,
        no_action: 4,
        undetermined: 5,
      };
      needs.sort((a, b) => priority[a.decision.urgency] - priority[b.decision.urgency]);
      const primary = needs[0];
      primary.explanation = await generateExplanation({ facts: primary.facts, decision: primary.decision, safety: evaluateSafety({ description: customerConcern, clarificationHistory: input.clarificationHistory, facts: primary.facts }) });
      return {
        facts: primary.facts,
        pathBNeeds: needs,
        clarification: {
          question: null,
          questionCount: clarificationCount,
          maxQuestions: MAX_CLARIFICATION_QUESTIONS,
          isComplete: true,
        },
        safety: evaluateSafety({ description: customerConcern, clarificationHistory: input.clarificationHistory }),
        decision: primary.decision,
        explanation: primary.explanation,
        meta: { model: "path_b_multi_need_groq", attemptCount: attempts },
      };
    }
  }

  // 2. LLM structured fact extraction + Zod validation/normalization
  const extraction = await extractWithGroq(input);
  if (pathBCandidate && extraction.facts.category !== pathBCandidate) {
    // Keep the customer's deterministic candidate; do not let the model switch categories.
    extraction.facts = {
      ...extraction.facts,
      category: pathBCandidate,
      symptom: "unknown",
      missingInformation: ["specific_symptom"],
      confidence: "medium",
    } as ExtractedFacts;
  }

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
