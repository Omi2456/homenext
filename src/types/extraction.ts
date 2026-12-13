import type {
  DecisionResult,
  ExplanationResult,
  SafetyCheckResult,
} from "@/types/decision";

export const MAX_DESCRIPTION_LENGTH = 1000;
export const MAX_CLARIFICATION_ANSWER_LENGTH = 500;
export const MAX_CLARIFICATION_QUESTIONS = 3;

export const EXTRACTION_CATEGORIES = [
  "ac",
  "plumbing",
  "electrical",
  "washing_machine",
  "refrigerator",
  "cleaning",
  "painting",
  "waterproofing",
  "pest_control",
  "chimney",
  "carpentry",
  "water_purifier",
  "other",
  "unknown",
] as const;

export type ExtractionCategory = (typeof EXTRACTION_CATEGORIES)[number];

export const AC_SYMPTOMS = [
  "no_cooling",
  "weak_cooling",
  "water_leak",
  "noisy",
  "bad_smell",
  "not_turning_on",
  "other",
  "unknown",
] as const;

export const PLUMBING_SYMPTOMS = [
  "active_leak",
  "slow_drain",
  "blocked_drain",
  "low_water_pressure",
  "running_toilet",
  "tap_or_valve_issue",
  "pipe_noise",
  "foul_drain_smell",
  "no_water",
  "other",
  "unknown",
] as const;

export const ELECTRICAL_SYMPTOMS = [
  "tripping_breaker",
  "flickering_lights",
  "socket_or_switch_not_working",
  "loose_fixture",
  "power_outage_partial",
  "sparking_or_overheating",
  "wiring_concern",
  "appliance_point_issue",
  "other",
  "unknown",
] as const;

export const WASHING_MACHINE_SYMPTOMS = [
  "not_draining",
  "not_spinning",
  "water_leak",
  "excessive_vibration_or_noise",
  "not_turning_on",
  "door_lock_issue",
  "not_filling_water",
  "bad_smell",
  "other",
  "unknown",
] as const;

export const REFRIGERATOR_SYMPTOMS = [
  "not_cooling",
  "freezer_too_cold_or_frost",
  "fridge_warm_freezer_ok",
  "water_leak",
  "noisy",
  "not_turning_on",
  "bad_smell",
  "door_seal_issue",
  "other",
  "unknown",
] as const;

export const CLEANING_SYMPTOMS = [
  "bathroom_deep_clean",
  "kitchen_grease_buildup",
  "stain_or_scale_removal",
  "odor_or_hygiene_concern",
  "general_upkeep",
  "post_renovation_dust",
  "other",
  "unknown",
] as const;

export const BASIC_DISCOVERY_SYMPTOMS = [
  "surface_damage_or_peeling",
  "dampness_or_seepage",
  "pest_sighting",
  "suction_or_grease_issue",
  "broken_or_loose_fitting",
  "filter_or_water_taste_issue",
  "general_upkeep",
  "inspection_requested",
  "other",
  "unknown",
] as const;

export const SYMPTOMS_BY_CATEGORY = {
  ac: AC_SYMPTOMS,
  plumbing: PLUMBING_SYMPTOMS,
  electrical: ELECTRICAL_SYMPTOMS,
  washing_machine: WASHING_MACHINE_SYMPTOMS,
  refrigerator: REFRIGERATOR_SYMPTOMS,
  cleaning: CLEANING_SYMPTOMS,
  painting: BASIC_DISCOVERY_SYMPTOMS,
  waterproofing: BASIC_DISCOVERY_SYMPTOMS,
  pest_control: BASIC_DISCOVERY_SYMPTOMS,
  chimney: BASIC_DISCOVERY_SYMPTOMS,
  carpentry: BASIC_DISCOVERY_SYMPTOMS,
  water_purifier: BASIC_DISCOVERY_SYMPTOMS,
  other: BASIC_DISCOVERY_SYMPTOMS,
  unknown: BASIC_DISCOVERY_SYMPTOMS,
} as const;

export type SymptomForCategory<C extends ExtractionCategory> =
  (typeof SYMPTOMS_BY_CATEGORY)[C][number];

export type ExtractionSymptom = {
  [C in ExtractionCategory]: SymptomForCategory<C>;
}[ExtractionCategory];

export const DURATION_VALUES = [
  "started_today",
  "few_days",
  "one_to_two_weeks",
  "more_than_two_weeks",
  "unknown",
] as const;

export type ExtractionDuration = (typeof DURATION_VALUES)[number];

export const SEVERITY_VALUES = [
  "mild",
  "moderate",
  "severe",
  "unknown",
] as const;

export type ExtractionSeverity = (typeof SEVERITY_VALUES)[number];

export const WARNING_SIGN_VALUES = [
  "gas_smell",
  "smoke",
  "fire",
  "sparks",
  "burning_smell",
  "exposed_wiring",
  "water_near_electrical",
  "electric_shock",
  "flooding_near_electrical",
  "none_reported",
  "unknown",
] as const;

export type WarningSign = (typeof WARNING_SIGN_VALUES)[number];

export const CONFIDENCE_VALUES = ["high", "medium", "low"] as const;
export type ExtractionConfidence = (typeof CONFIDENCE_VALUES)[number];

export type ExtractedFacts = {
  [C in ExtractionCategory]: {
    category: C;
    symptom: SymptomForCategory<C>;
    duration: ExtractionDuration;
    severity: ExtractionSeverity;
    warningSigns: WarningSign[];
    relevantContext: string[];
    missingInformation: string[];
    confidence: ExtractionConfidence;
  };
}[ExtractionCategory];

export interface ClarificationQuestion {
  id: string;
  question: string;
  answerChips: string[];
  reason?: string;
}

export interface ClarificationTurn {
  question: string;
  answer: string;
}

export interface PathBNeedResult {
  facts: ExtractedFacts;
  decision: DecisionResult;
  explanation: ExplanationResult | null;
}

export interface ExtractSuccessResponse {
  facts: ExtractedFacts;
  pathBNeeds?: PathBNeedResult[];
  clarification: {
    question: ClarificationQuestion | null;
    questionCount: number;
    maxQuestions: number;
    isComplete: boolean;
  };
  safety?: SafetyCheckResult;
  decision?: DecisionResult;
  explanation?: ExplanationResult | null;
  meta: {
    model: string;
    attemptCount: number;
  };
}

export interface ExtractErrorResponse {
  error: {
    code:
      | "VALIDATION_ERROR"
      | "DUPLICATE_SUBMISSION"
      | "RATE_LIMITED"
      | "TIMEOUT"
      | "PROVIDER_ERROR"
      | "PROVIDER_UNAVAILABLE";
    message: string;
    retryable: boolean;
    retryAfterSeconds?: number;
  };
}
