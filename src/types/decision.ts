import type { ClarificationQuestion, ExtractionCategory, WarningSign } from "@/types/extraction";

export const URGENCY_VALUES = [
  "emergency",
  "professional_soon",
  "plan_ahead",
  "monitor",
  "no_action",
  "undetermined",
] as const;

export type Urgency = (typeof URGENCY_VALUES)[number];

export const PRIMARY_ACTION_VALUES = [
  "emergency_guidance",
  "safe_basic_check",
  "monitor",
  "no_action_needed",
  "society_or_landlord",
  "manufacturer_service",
  "professional",
  "ask_more",
  "cannot_assess",
] as const;

export type PrimaryAction = (typeof PRIMARY_ACTION_VALUES)[number];

export type SafetyStatus = "clear" | "ambiguous" | "emergency";

export interface SafetyMatch {
  sign: WarningSign;
  source: "raw_text" | "extracted_facts";
  matchedPhrase?: string;
}

export interface SafetyCheckResult {
  status: SafetyStatus;
  detectedSigns: WarningSign[];
  ambiguousSigns: WarningSign[];
  negatedSigns: WarningSign[];
  rawMatches: SafetyMatch[];
  factMatches: SafetyMatch[];
  confirmationQuestion: ClarificationQuestion | null;
  guidanceSteps: string[];
}

export interface DecisionResult {
  urgency: Urgency;
  primaryAction: PrimaryAction;
  reasonCodes: string[];
  approvedExplanationFacts: string[];
  needsClarification: boolean;
  serviceBriefEligible: boolean;
  urbanCompanyCtaEligible: boolean;
}

export type FallbackReason =
  | "post_check_failed"
  | "timeout"
  | "rate_limited"
  | "provider_error"
  | "safety_bypass"
  | "not_applicable";

export interface ExplanationContent {
  summary: string;
  whatMightBeHappening: string;
  whyThisStep: string;
  whyNotAlternatives: string;
  whatToObserveOrPrepare: string[];
  questionsForProvider: string[];
  cannotDetermineRemotely: string[];
}

export interface ExplanationResult extends ExplanationContent {
  source: "llm" | "template_fallback";
  fallbackReason?: FallbackReason;
  postCheckPassed: boolean;
  postCheckViolations?: string[];
  model?: string;
}

export interface FollowUpAnswerResult {
  answer: string;
  source: "llm" | "template_fallback";
  fallbackReason?: FallbackReason;
  postCheckPassed: boolean;
  postCheckViolations?: string[];
}

export interface KnowledgeBaseEntry {
  category: ExtractionCategory;
  displayName: string;
  urbanCompanySupported: boolean;
  source: string;
  lastReviewed: string;
  recognizedSymptoms: Record<
    string,
    {
      label: string;
      nonDiagnosticPossibilities: string[];
    }
  >;
  relevantClarificationQuestions: Array<{
    id: string;
    question: string;
    answerChips: string[];
  }>;
  warningSigns: WarningSign[];
  safeBasicChecks: string[];
  monitoringGuidance: string[];
  professionalServiceConditions: string[];
  alternativeActions: {
    societyOrLandlord?: string;
    manufacturerService?: string;
  };
  limitationsAndUnsupportedClaims: string[];
}
