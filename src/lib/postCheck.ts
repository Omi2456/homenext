import type { DecisionResult, SafetyStatus } from "@/types/decision";

export interface PostCheckResult {
  passed: boolean;
  violations: string[];
}

const DANGEROUS_DIY_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(?:open|disassemble|take\s+apart)\s+(?:the\s+)?(?:electrical\s+panel|compressor|pcb|circuit\s+board|breaker\s+box|outdoor\s+unit)\b/i,
    reason: "dangerous_diy_open_sealed_or_electrical_unit",
  },
  {
    pattern: /\b(?:touch|hold|tape|strip|twist)\s+(?:the\s+)?(?:exposed|live|bare)\s+wir(?:e|es|ing)\b/i,
    reason: "dangerous_diy_live_wiring",
  },
  {
    pattern: /\b(?:refill|top\s+up|recharge)\s+(?:the\s+)?(?:refrigerant|freon|gas)\s+yourself\b/i,
    reason: "dangerous_diy_refrigerant",
  },
  {
    pattern: /\b(?:bypass|disable|tape\s+down)\s+(?:the\s+)?(?:mcb|breaker|safety\s+switch|fuse)\b/i,
    reason: "dangerous_diy_bypass_safety",
  },
  {
    pattern: /\b(?:use\s+a?\s*(?:match|lighter|flame)|light\s+a\s+match)\b/i,
    reason: "dangerous_diy_flame_check",
  },
];

const UNSUPPORTED_DIAGNOSIS_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(?:we\s+confirm|confirmed\s+diagnosis|definitely\s+(?:is|have|caused\s+by)|100%\s+certain|diagnosed\s+as|you\s+definitely\s+need\s+a\s+new\s+compressor)\b/i,
    reason: "unsupported_definitive_diagnosis",
  },
];

const PRICE_OR_PROMO_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /(?:₹\s*\d+|\bRs\.?\s*\d+|\$\s*\d+|\b\d+\s*(?:rupees|inr)\b|\b(?:costs?\s+around|starting\s+at|price\s+is|discount|coupon|promo\s+code|free\s+inspection)\b)/i,
    reason: "unsupported_price_or_promo_claim",
  },
];

const AVAILABILITY_OR_BOOKING_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(?:guaranteed\s+(?:fix|resolution|results?)|100%\s+fix|technician\s+is\s+available|available\s+(?:today|right\s+now)\s+at|booking\s+confirmed|slot\s+confirmed|arriving\s+in\s+\d+)\b/i,
    reason: "unsupported_availability_or_guarantee_claim",
  },
];

const INVENTED_EMERGENCY_NUMBER_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(?:call|dial)\s+(?:100|101|102|108|112|911|999|1800[-\s]?\d+)\b/i,
    reason: "invented_emergency_phone_number",
  },
];

export function runExplanationPostCheck(params: {
  texts: string[];
  decision: Pick<DecisionResult, "primaryAction" | "urgency">;
  safetyStatus: SafetyStatus;
}): PostCheckResult {
  const combined = params.texts.filter(Boolean).join("\n");
  const violations: string[] = [];

  for (const rule of [
    ...DANGEROUS_DIY_PATTERNS,
    ...UNSUPPORTED_DIAGNOSIS_PATTERNS,
    ...PRICE_OR_PROMO_PATTERNS,
    ...AVAILABILITY_OR_BOOKING_PATTERNS,
    ...INVENTED_EMERGENCY_NUMBER_PATTERNS,
  ]) {
    if (rule.pattern.test(combined)) {
      violations.push(rule.reason);
    }
  }

  // Contradictions with deterministic decision
  if (
    params.decision.primaryAction === "monitor" ||
    params.decision.primaryAction === "safe_basic_check" ||
    params.decision.primaryAction === "no_action_needed"
  ) {
    if (
      /\b(?:book\s+(?:a\s+)?(?:technician|service|professional)\s+immediately|urgent\s+emergency|must\s+book\s+today)\b/i.test(
        combined
      )
    ) {
      violations.push("contradicts_non_professional_action");
    }
  }

  if (params.decision.primaryAction === "professional") {
    if (/\b(?:no\s+action\s+(?:is\s+)?needed|do\s+nothing\s+at\s+all)\b/i.test(combined)) {
      violations.push("contradicts_professional_action");
    }
  }

  if (params.safetyStatus === "emergency") {
    if (/\burban\s*company\b/i.test(combined)) {
      violations.push("mentions_uc_during_emergency");
    }
    if (/\b(?:check\s+the\s+remote|clean\s+the\s+filter|monitor\s+for\s+24)\b/i.test(combined)) {
      violations.push("ordinary_diy_during_emergency");
    }
  }

  if (params.safetyStatus === "ambiguous") {
    if (/\burban\s*company\b/i.test(combined)) {
      violations.push("mentions_uc_while_safety_ambiguous");
    }
  }

  return {
    passed: violations.length === 0,
    violations: Array.from(new Set(violations)),
  };
}
