import { z } from "zod";
import {
  AC_SYMPTOMS,
  BASIC_DISCOVERY_SYMPTOMS,
  CLEANING_SYMPTOMS,
  CONFIDENCE_VALUES,
  DURATION_VALUES,
  ELECTRICAL_SYMPTOMS,
  EXTRACTION_CATEGORIES,
  MAX_CLARIFICATION_ANSWER_LENGTH,
  MAX_CLARIFICATION_QUESTIONS,
  MAX_DESCRIPTION_LENGTH,
  PLUMBING_SYMPTOMS,
  REFRIGERATOR_SYMPTOMS,
  SEVERITY_VALUES,
  SYMPTOMS_BY_CATEGORY,
  WARNING_SIGN_VALUES,
  WASHING_MACHINE_SYMPTOMS,
  type ClarificationQuestion,
  type ExtractedFacts,
  type ExtractionCategory,
} from "@/types/extraction";

const AnchorDateInfoSchema = z.object({
  method: z.enum(["exact", "approximate", "unknown", "not_recent"]),
  exactDate: z.string().max(20).optional(),
  elapsedDays: z.number().int().min(0).optional(),
  approximate: z
    .union([
      z.object({
        kind: z.literal("weeks_ago"),
        weeksAgo: z.number().int().min(1).max(520),
      }),
      z.object({
        kind: z.literal("month_year"),
        month: z.number().int().min(1).max(12),
        year: z.number().int().min(1950).max(2100),
      }),
    ])
    .optional(),
  displayLabel: z.string().min(1).max(120),
});

export const AnchorContextSchema = z.object({
  category: z
    .enum([
      "ac",
      "plumbing",
      "electrical",
      "appliance_repair",
      "cleaning",
      "painting",
      "salon_beauty",
      "other",
    ])
    .nullable(),
  dateMethod: z.enum(["exact", "approximate", "unknown", "not_recent"]),
  date: AnchorDateInfoSchema,
  skipped: z.boolean(),
  ownership: z.enum(["owned", "rented"]).optional(),
  homeType: z.enum(["apartment", "independent_house"]).optional(),
});

export const ClarificationTurnSchema = z.object({
  question: z.string().trim().min(1).max(300),
  answer: z.string().trim().min(1).max(MAX_CLARIFICATION_ANSWER_LENGTH),
});

export const ExtractRequestSchema = z
  .object({
    entryPath: z.enum(["attention", "not_sure"]),
    anchorContext: AnchorContextSchema,
    description: z
      .string()
      .max(
        MAX_DESCRIPTION_LENGTH,
        `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`
      ),
    clarificationHistory: z
      .array(ClarificationTurnSchema)
      .max(
        MAX_CLARIFICATION_QUESTIONS,
        `Maximum ${MAX_CLARIFICATION_QUESTIONS} clarification answers allowed.`
      )
      .default([]),
    submissionId: z.string().trim().min(1).max(100).optional(),
  })
  .superRefine((data, ctx) => {
    const trimmed = data.description.trim();
    if (data.entryPath === "attention" && trimmed.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["description"],
        message: "Please describe what at home needs attention.",
      });
    }
  });

export type ExtractRequestInput = z.infer<typeof ExtractRequestSchema>;

const sharedFactFields = {
  duration: z.enum(DURATION_VALUES),
  severity: z.enum(SEVERITY_VALUES),
  warningSigns: z.array(z.enum(WARNING_SIGN_VALUES)).min(1).max(11),
  relevantContext: z.array(z.string().trim().min(1).max(160)).max(6),
  missingInformation: z.array(z.string().trim().min(1).max(80)).max(5),
  confidence: z.enum(CONFIDENCE_VALUES),
};

export const ExtractedFactsSchema: z.ZodType<ExtractedFacts> = z.discriminatedUnion(
  "category",
  [
    z.object({ category: z.literal("ac"), symptom: z.enum(AC_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("plumbing"), symptom: z.enum(PLUMBING_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("electrical"), symptom: z.enum(ELECTRICAL_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("washing_machine"), symptom: z.enum(WASHING_MACHINE_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("refrigerator"), symptom: z.enum(REFRIGERATOR_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("cleaning"), symptom: z.enum(CLEANING_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("painting"), symptom: z.enum(BASIC_DISCOVERY_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("waterproofing"), symptom: z.enum(BASIC_DISCOVERY_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("pest_control"), symptom: z.enum(BASIC_DISCOVERY_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("chimney"), symptom: z.enum(BASIC_DISCOVERY_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("carpentry"), symptom: z.enum(BASIC_DISCOVERY_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("water_purifier"), symptom: z.enum(BASIC_DISCOVERY_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("other"), symptom: z.enum(BASIC_DISCOVERY_SYMPTOMS), ...sharedFactFields }),
    z.object({ category: z.literal("unknown"), symptom: z.enum(BASIC_DISCOVERY_SYMPTOMS), ...sharedFactFields }),
  ]
);

export const ClarificationQuestionSchema = z.object({
  id: z.string().trim().min(1).max(64),
  question: z.string().trim().min(5).max(240),
  answerChips: z.array(z.string().trim().min(1).max(80)).min(2).max(5),
  reason: z.string().trim().max(180).optional(),
});

export const RawLLMExtractionResponseSchema = z.object({
  facts: ExtractedFactsSchema,
  clarification: z.object({
    needsMoreInfo: z.boolean(),
    nextQuestion: ClarificationQuestionSchema.nullable(),
  }),
});

function toSnakeToken(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s/-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

const CATEGORY_ALIASES: Record<string, ExtractionCategory> = {
  ac: "ac",
  ac_service: "ac",
  ac_servicing: "ac",
  ac_repair: "ac",
  air_conditioner: "ac",
  air_conditioning: "ac",
  split_ac: "ac",
  window_ac: "ac",
  plumbing: "plumbing",
  plumber: "plumbing",
  electrical: "electrical",
  electrician: "electrical",
  washing_machine: "washing_machine",
  washer: "washing_machine",
  refrigerator: "refrigerator",
  fridge: "refrigerator",
  cleaning: "cleaning",
  bathroom_cleaning: "cleaning",
  kitchen_cleaning: "cleaning",
  deep_cleaning: "cleaning",
  painting: "painting",
  waterproofing: "waterproofing",
  damp_walls: "waterproofing",
  pest_control: "pest_control",
  chimney: "chimney",
  carpentry: "carpentry",
  water_purifier: "water_purifier",
  ro: "water_purifier",
  other: "other",
  unknown: "unknown",
};

const SYMPTOM_ALIASES: Record<string, Record<string, string>> = {
  ac: {
    not_cooling: "no_cooling",
    no_cold_air: "no_cooling",
    stopped_cooling: "no_cooling",
    less_cooling: "weak_cooling",
    low_cooling: "weak_cooling",
    poor_cooling: "weak_cooling",
    cooling_reduced: "weak_cooling",
    mild_cooling_reduction: "weak_cooling",
    warm_air: "weak_cooling",
    leaking: "water_leak",
    water_dripping: "water_leak",
    dripping: "water_leak",
    loud_noise: "noisy",
    noise: "noisy",
    rattling: "noisy",
    vibrating: "noisy",
    foul_smell: "bad_smell",
    musty_smell: "bad_smell",
    odor: "bad_smell",
    wont_turn_on: "not_turning_on",
    not_starting: "not_turning_on",
    no_power: "not_turning_on",
  },
  plumbing: {
    leak: "active_leak",
    leaking: "active_leak",
    water_leak: "active_leak",
    pipe_leak: "active_leak",
    dripping: "active_leak",
    dripping_pipe: "active_leak",
    clogged_drain: "blocked_drain",
    blocked: "blocked_drain",
    clogged: "blocked_drain",
    slow_draining: "slow_drain",
    low_pressure: "low_water_pressure",
    weak_flow: "low_water_pressure",
    toilet_running: "running_toilet",
    flush_running: "running_toilet",
    leaky_tap: "tap_or_valve_issue",
    tap_leak: "tap_or_valve_issue",
    faucet_leak: "tap_or_valve_issue",
    valve_issue: "tap_or_valve_issue",
    drain_smell: "foul_drain_smell",
    bad_smell: "foul_drain_smell",
  },
  electrical: {
    breaker_tripping: "tripping_breaker",
    mcb_tripping: "tripping_breaker",
    flickering: "flickering_lights",
    flickering_light: "flickering_lights",
    dead_socket: "socket_or_switch_not_working",
    switch_not_working: "socket_or_switch_not_working",
    socket_not_working: "socket_or_switch_not_working",
    sparks: "sparking_or_overheating",
    sparking: "sparking_or_overheating",
    overheating: "sparking_or_overheating",
    exposed_wiring: "wiring_concern",
  },
  washing_machine: {
    drain_issue: "not_draining",
    water_not_draining: "not_draining",
    spin_issue: "not_spinning",
    leaking: "water_leak",
    noisy: "excessive_vibration_or_noise",
    vibrating: "excessive_vibration_or_noise",
    wont_turn_on: "not_turning_on",
    door_stuck: "door_lock_issue",
    not_filling: "not_filling_water",
  },
  refrigerator: {
    no_cooling: "not_cooling",
    weak_cooling: "fridge_warm_freezer_ok",
    frost_buildup: "freezer_too_cold_or_frost",
    leaking: "water_leak",
    noise: "noisy",
    wont_turn_on: "not_turning_on",
    gasket_issue: "door_seal_issue",
  },
  cleaning: {
    bathroom_cleaning: "bathroom_deep_clean",
    kitchen_cleaning: "kitchen_grease_buildup",
    stains: "stain_or_scale_removal",
    hard_water_stains: "stain_or_scale_removal",
    smell: "odor_or_hygiene_concern",
    general_cleaning: "general_upkeep",
  },
};

const DURATION_ALIASES: Record<string, (typeof DURATION_VALUES)[number]> = {
  started_today: "started_today",
  today: "started_today",
  just_started: "started_today",
  recent: "few_days",
  few_days: "few_days",
  several_days: "few_days",
  a_few_days: "few_days",
  couple_of_days: "few_days",
  one_to_two_weeks: "one_to_two_weeks",
  "1_to_2_weeks": "one_to_two_weeks",
  about_a_week: "one_to_two_weeks",
  more_than_two_weeks: "more_than_two_weeks",
  over_two_weeks: "more_than_two_weeks",
  weeks: "more_than_two_weeks",
  months: "more_than_two_weeks",
  unknown: "unknown",
  not_sure: "unknown",
};

const SEVERITY_ALIASES: Record<string, (typeof SEVERITY_VALUES)[number]> = {
  mild: "mild",
  low: "mild",
  minor: "mild",
  moderate: "moderate",
  medium: "moderate",
  severe: "severe",
  high: "severe",
  critical: "severe",
  unknown: "unknown",
  not_sure: "unknown",
};

const WARNING_SIGN_ALIASES: Record<string, (typeof WARNING_SIGN_VALUES)[number]> = {
  gas_smell: "gas_smell",
  gas_leak: "gas_smell",
  smoke: "smoke",
  fire: "fire",
  sparks: "sparks",
  sparking: "sparks",
  burning_smell: "burning_smell",
  burnt_smell: "burning_smell",
  burning_odour: "burning_smell",
  exposed_wiring: "exposed_wiring",
  exposed_wires: "exposed_wiring",
  water_near_electrical: "water_near_electrical",
  electric_shock: "electric_shock",
  shock: "electric_shock",
  flooding_near_electrical: "flooding_near_electrical",
  none_reported: "none_reported",
  none: "none_reported",
  no_warning_signs: "none_reported",
  unknown: "unknown",
};

const CONFIDENCE_ALIASES: Record<string, (typeof CONFIDENCE_VALUES)[number]> = {
  high: "high",
  medium: "medium",
  moderate: "medium",
  low: "low",
};

function sanitizeStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().replace(/\s+/g, " ").slice(0, maxLen);
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    result.push(cleaned);
    if (result.length >= maxItems) break;
  }
  return result;
}

function normalizeCategory(rawCategory: unknown): ExtractionCategory | string {
  const token = toSnakeToken(rawCategory);
  if ((EXTRACTION_CATEGORIES as readonly string[]).includes(token)) {
    return token as ExtractionCategory;
  }
  return CATEGORY_ALIASES[token] ?? token;
}

function normalizeSymptom(category: string, rawSymptom: unknown): string {
  const token = toSnakeToken(rawSymptom);
  if ((EXTRACTION_CATEGORIES as readonly string[]).includes(category)) {
    const allowed = SYMPTOMS_BY_CATEGORY[category as ExtractionCategory] as readonly string[];
    if (allowed.includes(token)) {
      return token;
    }
    const categoryAliases = SYMPTOM_ALIASES[category];
    if (categoryAliases && categoryAliases[token]) {
      return categoryAliases[token];
    }
  }
  return token;
}

function normalizeWarningSigns(rawSigns: unknown): string[] {
  if (!Array.isArray(rawSigns) || rawSigns.length === 0) {
    return ["unknown"];
  }
  const normalized = new Set<string>();
  for (const entry of rawSigns) {
    const token = toSnakeToken(entry);
    const mapped = WARNING_SIGN_ALIASES[token] ?? token;
    if (mapped) normalized.add(mapped);
  }
  const concrete = Array.from(normalized).filter(
    (item) => item !== "none_reported" && item !== "unknown"
  );
  if (concrete.length > 0) {
    return concrete;
  }
  if (normalized.has("none_reported")) {
    return ["none_reported"];
  }
  return normalized.size > 0 ? Array.from(normalized) : ["unknown"];
}

export type ClarificationSemanticSlot =
  | "duration"
  | "severity"
  | "warning_signs"
  | "symptom"
  | "other";

export function getClarificationSemanticSlot(value: string): ClarificationSemanticSlot {
  const text = value.toLowerCase().replace(/[_-]+/g, " ");
  if (/how long|since when|duration|how many days|how many weeks|when did .* start/.test(text)) {
    return "duration";
  }
  if (/severity|how disruptive|how noticeable|impact right now|how bad|how much .* affect|how serious/.test(text)) {
    return "severity";
  }
  if (/warning sign|burning smell|sparks|smoke|gas smell|exposed wiring|electrical hazard/.test(text)) {
    return "warning_signs";
  }
  if (/what .* noticed|what .* happening|which symptom|what is the issue/.test(text)) {
    return "symptom";
  }
  return "other";
}

export function normalizeAnswerChips(
  rawChips: unknown,
  context?: { questionText?: string; category?: string; symptom?: string }
): string[] {
  const slot = getClarificationSemanticSlot(context?.questionText ?? "");
  if (slot === "severity" && context?.category === "ac" && context.symptom === "weak_cooling") {
    return [
      "A little less effective than usual",
      "Cooling is noticeably reduced",
      "Barely cooling at all",
      "I'm not sure",
    ];
  }

  const cleaned = sanitizeStringArray(rawChips, 4, 80).filter(
    (chip) => chip.toLowerCase() !== "i'm not sure" && chip.toLowerCase() !== "i am not sure"
  );
  cleaned.push("I'm not sure");
  if (cleaned.length < 2) {
    return ["Yes", "No", "I'm not sure"];
  }
  return cleaned.slice(0, 5);
}

export function normalizeAndValidateExtraction(
  rawPayload: unknown,
  options: {
    askedQuestionsCount: number;
    askedQuestions: string[];
  }
):
  | {
      success: true;
      data: z.infer<typeof RawLLMExtractionResponseSchema>;
    }
  | {
      success: false;
      error: string;
    } {
  if (!rawPayload || typeof rawPayload !== "object") {
    return { success: false, error: "Extraction response was not a JSON object." };
  }

  const record = rawPayload as Record<string, unknown>;
  const rawFacts =
    record.facts && typeof record.facts === "object"
      ? (record.facts as Record<string, unknown>)
      : null;

  if (!rawFacts) {
    return { success: false, error: "Extraction response missing 'facts' object." };
  }

  const category = normalizeCategory(rawFacts.category);
  const symptom = normalizeSymptom(category, rawFacts.symptom);
  const durationToken = toSnakeToken(rawFacts.duration);
  const severityToken = toSnakeToken(rawFacts.severity);
  const confidenceToken = toSnakeToken(rawFacts.confidence);

  const normalizedFacts = {
    category,
    symptom,
    duration: DURATION_ALIASES[durationToken] ?? durationToken,
    severity: SEVERITY_ALIASES[severityToken] ?? severityToken,
    warningSigns: normalizeWarningSigns(rawFacts.warningSigns),
    relevantContext: sanitizeStringArray(rawFacts.relevantContext, 6, 160),
    missingInformation: sanitizeStringArray(rawFacts.missingInformation, 5, 80),
    confidence: CONFIDENCE_ALIASES[confidenceToken] ?? confidenceToken,
  };

  const rawClarification =
    record.clarification && typeof record.clarification === "object"
      ? (record.clarification as Record<string, unknown>)
      : {};

  let nextQuestion: ClarificationQuestion | null = null;
  const remainingAllowed = options.askedQuestionsCount < MAX_CLARIFICATION_QUESTIONS;

  if (
    remainingAllowed &&
    rawClarification.nextQuestion &&
    typeof rawClarification.nextQuestion === "object"
  ) {
    const qObj = rawClarification.nextQuestion as Record<string, unknown>;
    const questionText =
      typeof qObj.question === "string" ? qObj.question.trim().slice(0, 240) : "";
    const questionSlot = getClarificationSemanticSlot(
      typeof qObj.id === "string" ? `${qObj.id} ${questionText}` : questionText
    );
    const askedSlots = options.askedQuestions.map(getClarificationSemanticSlot);
    const alreadyAsked =
      options.askedQuestions.some((asked) => asked.trim().toLowerCase() === questionText.toLowerCase()) ||
      (questionSlot !== "other" && askedSlots.includes(questionSlot));
    const factAlreadyKnown =
      (questionSlot === "duration" && normalizedFacts.duration !== "unknown") ||
      (questionSlot === "severity" && normalizedFacts.severity !== "unknown") ||
      (questionSlot === "warning_signs" && !normalizedFacts.warningSigns.includes("unknown"));
    if (questionText && !alreadyAsked && !factAlreadyKnown) {
      nextQuestion = {
        id:
          typeof qObj.id === "string" && qObj.id.trim()
            ? toSnakeToken(qObj.id).slice(0, 64) || `q_${options.askedQuestionsCount + 1}`
            : `q_${options.askedQuestionsCount + 1}`,
        question: questionText,
        answerChips: normalizeAnswerChips(qObj.answerChips, {
          questionText,
          category,
          symptom,
        }),
        ...(typeof qObj.reason === "string" && qObj.reason.trim()
          ? { reason: qObj.reason.trim().slice(0, 180) }
          : {}),
      };
    }
  }

  const normalizedPayload = {
    facts: normalizedFacts,
    clarification: {
      needsMoreInfo: Boolean(nextQuestion),
      nextQuestion,
    },
  };

  const parsed = RawLLMExtractionResponseSchema.safeParse(normalizedPayload);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    };
  }

  return { success: true, data: parsed.data };
}
