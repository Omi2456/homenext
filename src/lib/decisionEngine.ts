import { isUrbanCompanySupportedCategory } from "@/lib/knowledgeBase";
import type { AnchorContext } from "@/types/anchor";
import type {
  DecisionResult,
  PrimaryAction,
  SafetyCheckResult,
  Urgency,
} from "@/types/decision";
import type {
  ExtractedFacts,
  ExtractionCategory,
  ExtractionDuration,
  ExtractionSeverity,
} from "@/types/extraction";

/**
 * Intentionally excludes free-text `relevantContext` and `missingInformation`
 * so unstructured LLM text can never influence deterministic decisions.
 */
type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

export type DecisionFactsInput = DistributiveOmit<
  ExtractedFacts,
  "relevantContext" | "missingInformation"
>;

interface TableDecision {
  urgency: Urgency;
  primaryAction: PrimaryAction;
  reasonCodes: string[];
  approvedExplanationFacts: string[];
}

function isPersistentDuration(duration: ExtractionDuration): boolean {
  return duration === "one_to_two_weeks" || duration === "more_than_two_weeks";
}

function isRecentDuration(duration: ExtractionDuration): boolean {
  return duration === "started_today" || duration === "few_days";
}

function decideAc(
  facts: Extract<DecisionFactsInput, { category: "ac" }>,
  clarificationCount: number,
  maxQuestions: number
): TableDecision {
  const canAskMore = clarificationCount < maxQuestions;

  if ((facts.symptom as string) === "unknown") {
    return canAskMore
      ? {
          urgency: "undetermined",
          primaryAction: "ask_more",
          reasonCodes: ["AC_SYMPTOM_UNKNOWN"],
          approvedExplanationFacts: ["The specific AC symptom is not clear yet."],
        }
      : {
          urgency: "undetermined",
          primaryAction: "cannot_assess",
          reasonCodes: ["AC_INSUFFICIENT_FACTS_AT_LIMIT"],
          approvedExplanationFacts: [
            "Question limit reached without enough symptom detail to make a safe recommendation.",
          ],
        };
  }

  if (facts.symptom === "weak_cooling") {
    if ((facts.duration === "unknown" || facts.severity === "unknown") && canAskMore) {
      return {
        urgency: "undetermined",
        primaryAction: "ask_more",
        reasonCodes: ["AC_WEAK_COOLING_NEEDS_DURATION_OR_SEVERITY"],
        approvedExplanationFacts: [
          "Duration and severity determine whether basic checks/monitoring or a technician visit is appropriate.",
        ],
      };
    }

    if (facts.severity === "severe") {
      return {
        urgency: "professional_soon",
        primaryAction: "professional",
        reasonCodes: ["AC_WEAK_COOLING_SEVERE"],
        approvedExplanationFacts: [
          "Reported severe cooling loss justifies a timely professional inspection.",
          "No critical electrical or fire warning signs were detected.",
        ],
      };
    }

    if (
      isPersistentDuration(facts.duration) ||
      (facts.duration === "few_days" && facts.severity === "moderate")
    ) {
      return {
        urgency: "plan_ahead",
        primaryAction: "professional",
        reasonCodes: ["AC_WEAK_COOLING_PERSISTENT"],
        approvedExplanationFacts: [
          "Cooling reduction has persisted beyond an initial short window or is moderately disruptive.",
          "Scheduling a service inspection is reasonable without treating it as an emergency.",
        ],
      };
    }

    if (facts.duration === "started_today" && (facts.severity === "mild" || facts.severity === "unknown")) {
      return {
        urgency: "monitor",
        primaryAction: "safe_basic_check",
        reasonCodes: ["AC_WEAK_COOLING_RECENT_MILD"],
        approvedExplanationFacts: [
          "The cooling reduction started today and appears mild without warning signs.",
          "Safe mode/thermostat and accessible washable-filter checks can be done before booking service.",
        ],
      };
    }

    return {
      urgency: "monitor",
      primaryAction: "monitor",
      reasonCodes: ["AC_WEAK_COOLING_SHORT_MONITOR"],
      approvedExplanationFacts: [
        "The mild cooling reduction has only been present for a few days with no warning signs.",
        "Monitoring for 24-48 hours after confirming room settings avoids unnecessary service.",
      ],
    };
  }

  if (facts.symptom === "no_cooling") {
    if (facts.duration === "unknown" && canAskMore) {
      return {
        urgency: "undetermined",
        primaryAction: "ask_more",
        reasonCodes: ["AC_NO_COOLING_NEEDS_DURATION"],
        approvedExplanationFacts: ["Duration helps distinguish a quick settings check from an ongoing fault."],
      };
    }
    if (facts.duration === "started_today" && facts.severity !== "severe") {
      return {
        urgency: "monitor",
        primaryAction: "safe_basic_check",
        reasonCodes: ["AC_NO_COOLING_TODAY_BASIC_CHECK"],
        approvedExplanationFacts: [
          "Cooling stopped today without warning signs; checking remote mode and power state first is appropriate.",
        ],
      };
    }
    return {
      urgency: "professional_soon",
      primaryAction: "professional",
      reasonCodes: ["AC_NO_COOLING_ONGOING"],
      approvedExplanationFacts: ["Complete loss of cooling beyond a brief initial check warrants professional inspection."],
    };
  }

  if (facts.symptom === "water_leak") {
    return {
      urgency: facts.severity === "mild" && facts.duration === "started_today" ? "plan_ahead" : "professional_soon",
      primaryAction: "professional",
      reasonCodes: ["AC_WATER_LEAK"],
      approvedExplanationFacts: [
        "Indoor AC water leakage typically needs drain line or unit servicing to prevent water damage.",
      ],
    };
  }

  if (facts.symptom === "not_turning_on") {
    if (facts.duration === "started_today" && facts.severity !== "severe") {
      return {
        urgency: "monitor",
        primaryAction: "safe_basic_check",
        reasonCodes: ["AC_NOT_TURNING_ON_BASIC_CHECK"],
        approvedExplanationFacts: [
          "Confirming remote batteries and wall switch state safely is appropriate before scheduling a visit.",
        ],
      };
    }
    return {
      urgency: "professional_soon",
      primaryAction: "professional",
      reasonCodes: ["AC_NOT_TURNING_ON_PERSISTENT"],
      approvedExplanationFacts: ["Unit remains unable to power on and requires technician inspection."],
    };
  }

  if (facts.symptom === "noisy" || facts.symptom === "bad_smell") {
    if ((facts.duration === "unknown" || facts.severity === "unknown") && canAskMore) {
      return {
        urgency: "undetermined",
        primaryAction: "ask_more",
        reasonCodes: ["AC_NOISE_OR_SMELL_NEEDS_CONTEXT"],
        approvedExplanationFacts: ["Duration and intensity help clarify whether monitoring or servicing fits best."],
      };
    }
    if (facts.severity === "mild" && isRecentDuration(facts.duration)) {
      return {
        urgency: "monitor",
        primaryAction: facts.duration === "started_today" ? "safe_basic_check" : "monitor",
        reasonCodes: ["AC_NOISE_OR_SMELL_MILD_RECENT"],
        approvedExplanationFacts: [
          "Mild recent noise or musty odor with no burning/electrical warning signs can be checked safely and monitored.",
        ],
      };
    }
    return {
      urgency: "plan_ahead",
      primaryAction: "professional",
      reasonCodes: ["AC_NOISE_OR_SMELL_PERSISTENT"],
      approvedExplanationFacts: ["Persistent or moderate/severe AC noise or odor justifies scheduled service."],
    };
  }

  return facts.severity === "mild" && isRecentDuration(facts.duration)
    ? {
        urgency: "monitor",
        primaryAction: "monitor",
        reasonCodes: ["AC_OTHER_MILD_MONITOR"],
        approvedExplanationFacts: ["Mild, recent concern without warning signs can be observed before booking."],
      }
    : {
        urgency: "plan_ahead",
        primaryAction: "professional",
        reasonCodes: ["AC_OTHER_PROFESSIONAL"],
        approvedExplanationFacts: ["Ongoing AC issue justifies planning a professional inspection."],
      };
}

function decidePlumbing(
  facts: Extract<DecisionFactsInput, { category: "plumbing" }>,
  anchorContext: AnchorContext,
  clarificationCount: number,
  maxQuestions: number
): TableDecision {
  const canAskMore = clarificationCount < maxQuestions;

  if ((facts.symptom as string) === "unknown") {
    return canAskMore
      ? {
          urgency: "undetermined",
          primaryAction: "ask_more",
          reasonCodes: ["PLUMBING_SYMPTOM_UNKNOWN"],
          approvedExplanationFacts: ["More detail is needed about the plumbing symptom."],
        }
      : {
          urgency: "undetermined",
          primaryAction: "cannot_assess",
          reasonCodes: ["PLUMBING_INSUFFICIENT_FACTS"],
          approvedExplanationFacts: ["Insufficient plumbing detail at the question limit."],
        };
  }

  if (facts.symptom === "no_water" && (anchorContext.ownership === "rented" || anchorContext.homeType === "apartment")) {
    return {
      urgency: "professional_soon",
      primaryAction: "society_or_landlord",
      reasonCodes: ["PLUMBING_NO_WATER_BUILDING_OR_LANDLORD"],
      approvedExplanationFacts: [
        "Loss of water supply in a rented or apartment home should be checked with building maintenance or your landlord first.",
      ],
    };
  }

  if (facts.symptom === "active_leak" || facts.symptom === "blocked_drain") {
    if (facts.severity === "unknown" && canAskMore) {
      return {
        urgency: "undetermined",
        primaryAction: "ask_more",
        reasonCodes: ["PLUMBING_NEEDS_SEVERITY"],
        approvedExplanationFacts: ["Understanding leak or blockage severity determines urgency."],
      };
    }
    return {
      urgency: facts.severity === "mild" ? "plan_ahead" : "professional_soon",
      primaryAction: "professional",
      reasonCodes: [facts.symptom === "active_leak" ? "PLUMBING_ACTIVE_LEAK" : "PLUMBING_BLOCKED_DRAIN"],
      approvedExplanationFacts: [
        "Active plumbing leaks or blocked drains typically require a plumber to prevent water damage or backup.",
      ],
    };
  }

  if ((facts.duration === "unknown" || facts.severity === "unknown") && canAskMore) {
    return {
      urgency: "undetermined",
      primaryAction: "ask_more",
      reasonCodes: ["PLUMBING_NEEDS_CONTEXT"],
      approvedExplanationFacts: ["Duration and severity help determine whether monitoring or a plumber is needed."],
    };
  }

  if (
    (facts.symptom === "slow_drain" || facts.symptom === "pipe_noise" || facts.symptom === "foul_drain_smell") &&
    facts.severity === "mild" &&
    isRecentDuration(facts.duration)
  ) {
    return {
      urgency: "monitor",
      primaryAction: "monitor",
      reasonCodes: ["PLUMBING_MILD_RECENT_MONITOR"],
      approvedExplanationFacts: ["Mild, recent drainage or pipe issue without flooding can be monitored briefly."],
    };
  }

  return {
    urgency: facts.severity === "severe" ? "professional_soon" : "plan_ahead",
    primaryAction: "professional",
    reasonCodes: ["PLUMBING_PROFESSIONAL_RECOMMENDED"],
    approvedExplanationFacts: ["Ongoing plumbing symptom warrants qualified plumbing inspection."],
  };
}

function decideElectrical(
  facts: Extract<DecisionFactsInput, { category: "electrical" }>,
  anchorContext: AnchorContext,
  clarificationCount: number,
  maxQuestions: number
): TableDecision {
  const canAskMore = clarificationCount < maxQuestions;

  if ((facts.symptom as string) === "unknown") {
    return canAskMore
      ? {
          urgency: "undetermined",
          primaryAction: "ask_more",
          reasonCodes: ["ELECTRICAL_SYMPTOM_UNKNOWN"],
          approvedExplanationFacts: ["Clarifying the electrical symptom is necessary before advising."],
        }
      : {
          urgency: "undetermined",
          primaryAction: "cannot_assess",
          reasonCodes: ["ELECTRICAL_INSUFFICIENT_FACTS"],
          approvedExplanationFacts: ["Insufficient electrical detail at question limit."],
        };
  }

  if (
    facts.symptom === "power_outage_partial" &&
    (anchorContext.ownership === "rented" || anchorContext.homeType === "apartment")
  ) {
    return {
      urgency: "professional_soon",
      primaryAction: "society_or_landlord",
      reasonCodes: ["ELECTRICAL_PARTIAL_OUTAGE_SOCIETY"],
      approvedExplanationFacts: ["Check building phase/supply with society maintenance or landlord if partial power is out."],
    };
  }

  if (facts.symptom === "flickering_lights" && facts.severity === "mild" && facts.duration === "started_today") {
    return {
      urgency: "monitor",
      primaryAction: "monitor",
      reasonCodes: ["ELECTRICAL_MILD_FLICKER_MONITOR"],
      approvedExplanationFacts: [
        "A brief, mild flicker today without burning smell, sparks, or heat can be observed briefly from a safe distance.",
      ],
    };
  }

  return {
    urgency: facts.symptom === "tripping_breaker" || facts.severity === "severe" ? "professional_soon" : "plan_ahead",
    primaryAction: "professional",
    reasonCodes: ["ELECTRICAL_QUALIFIED_INSPECTION"],
    approvedExplanationFacts: [
      "Recurring electrical faults such as tripping breakers or dead switches should be inspected by a qualified electrician.",
    ],
  };
}

function decideApplianceOrGeneral(
  facts: DecisionFactsInput,
  clarificationCount: number,
  maxQuestions: number
): TableDecision {
  const canAskMore = clarificationCount < maxQuestions;

  if (facts.category === "unknown" || (facts.symptom as string) === "unknown") {
    return canAskMore
      ? {
          urgency: "undetermined",
          primaryAction: "ask_more",
          reasonCodes: ["GENERAL_NEEDS_CLARIFICATION"],
          approvedExplanationFacts: ["More detail is needed to understand the household issue."],
        }
      : {
          urgency: "undetermined",
          primaryAction: "cannot_assess",
          reasonCodes: ["GENERAL_INSUFFICIENT_FACTS_AT_LIMIT"],
          approvedExplanationFacts: ["Unable to assess reliably after maximum clarification questions."],
        };
  }

  // Category-aware handling beyond AC/plumbing/electrical. These rules remain conservative:
  // unknown duration/severity is clarified, and the model never selects the action.
  // Do not convert an explicitly selected concern into a professional recommendation
  // when decision-critical context is still unknown. Ask while question budget remains.
  if (
    facts.category === "washing_machine" &&
    (facts.symptom as string) !== "unknown" &&
    (facts.duration === "unknown" || facts.severity === "unknown") &&
    canAskMore
  ) {
    return {
      urgency: "undetermined",
      primaryAction: "ask_more",
      reasonCodes: ["WASHING_MACHINE_NEEDS_DURATION_OR_SEVERITY"],
      approvedExplanationFacts: ["The selected washer concern is understood, but its duration and impact are not yet known."],
    };
  }

  if (
    facts.category === "refrigerator" &&
    (facts.symptom as string) !== "unknown" &&
    (facts.duration === "unknown" || facts.severity === "unknown") &&
    canAskMore
  ) {
    return {
      urgency: "undetermined",
      primaryAction: "ask_more",
      reasonCodes: ["REFRIGERATOR_NEEDS_DURATION_OR_SEVERITY"],
      approvedExplanationFacts: ["The refrigerator concern is understood, but its duration and impact are not yet known."],
    };
  }

  if (
    (facts.category === "painting" || facts.category === "waterproofing" || facts.category === "pest_control" || facts.category === "chimney" || facts.category === "carpentry" || facts.category === "water_purifier") &&
    (facts.symptom as string) !== "unknown" &&
    facts.symptom !== "inspection_requested" &&
    facts.symptom !== "general_upkeep" &&
    (facts.duration === "unknown" || facts.severity === "unknown") &&
    canAskMore
  ) {
    return {
      urgency: "undetermined",
      primaryAction: "ask_more",
      reasonCodes: ["HOME_MAINTENANCE_NEEDS_DURATION_OR_SEVERITY"],
      approvedExplanationFacts: ["The household concern is recognised, but its duration and impact need clarification before recommending a next step."],
    };
  }

  if (facts.category === "washing_machine") {
    if ((facts.symptom === "water_leak" || facts.symptom === "not_draining") && facts.severity !== "mild") {
      return {
        urgency: facts.severity === "severe" ? "professional_soon" : "plan_ahead",
        primaryAction: "professional",
        reasonCodes: ["WASHING_MACHINE_LEAK_OR_DRAIN_FAILURE"],
        approvedExplanationFacts: ["A washer leak or persistent drainage failure warrants appliance inspection; the cause cannot be confirmed remotely."],
      };
    }
    if (facts.symptom === "not_turning_on" || facts.symptom === "not_spinning" || facts.symptom === "not_filling_water") {
      return {
        urgency: facts.severity === "severe" ? "professional_soon" : "plan_ahead",
        primaryAction: "professional",
        reasonCodes: ["WASHING_MACHINE_FUNCTIONAL_FAILURE"],
        approvedExplanationFacts: ["The reported washer function is not completing normally; a qualified appliance technician can inspect it."],
      };
    }
    if (facts.symptom === "excessive_vibration_or_noise" || facts.symptom === "bad_smell") {
      if ((facts.duration === "unknown" || facts.severity === "unknown") && canAskMore) {
        return {
          urgency: "undetermined",
          primaryAction: "ask_more",
          reasonCodes: ["WASHING_MACHINE_NEEDS_CONTEXT"],
          approvedExplanationFacts: ["Duration and impact are needed before choosing between observation and service."],
        };
      }
      return facts.severity === "mild" && isRecentDuration(facts.duration)
        ? { urgency: "monitor", primaryAction: "monitor", reasonCodes: ["WASHING_MACHINE_MILD_RECENT"], approvedExplanationFacts: ["A mild recent noise or odor without warning signs can be observed briefly."] }
        : { urgency: "plan_ahead", primaryAction: "professional", reasonCodes: ["WASHING_MACHINE_PERSISTENT_NOISE_OR_ODOR"], approvedExplanationFacts: ["Persistent or disruptive washer noise or odor warrants inspection."] };
    }
  }

  if (facts.category === "refrigerator") {
    if (facts.symptom === "not_cooling" || facts.symptom === "fridge_warm_freezer_ok" || facts.symptom === "not_turning_on") {
      if (facts.duration === "unknown" && canAskMore) {
        return { urgency: "undetermined", primaryAction: "ask_more", reasonCodes: ["REFRIGERATOR_COOLING_NEEDS_DURATION"], approvedExplanationFacts: ["How long cooling has been affected changes the appropriate next step."] };
      }
      return { urgency: facts.severity === "mild" && facts.duration === "started_today" ? "monitor" : "professional_soon",
        primaryAction: facts.severity === "mild" && facts.duration === "started_today" ? "safe_basic_check" : "professional",
        reasonCodes: ["REFRIGERATOR_COOLING_OR_POWER_ISSUE"],
        approvedExplanationFacts: ["A refrigerator cooling or power issue can affect food storage; avoid opening panels or attempting electrical repair."] };
    }
    if (facts.symptom === "water_leak" || facts.symptom === "noisy") {
      return { urgency: facts.severity === "mild" && isRecentDuration(facts.duration) ? "monitor" : "plan_ahead",
        primaryAction: facts.severity === "mild" && isRecentDuration(facts.duration) ? "monitor" : "professional",
        reasonCodes: ["REFRIGERATOR_LEAK_OR_NOISE"],
        approvedExplanationFacts: ["A persistent refrigerator leak or unusual noise merits an appliance inspection."] };
    }
  }

  if (facts.category === "cleaning") {
    if ((facts.symptom as string) === "unknown") {
      return canAskMore
        ? { urgency: "undetermined", primaryAction: "ask_more", reasonCodes: ["CLEANING_SCOPE_NEEDS_CLARIFICATION"], approvedExplanationFacts: ["The type of cleaning or hygiene concern is not clear yet."] }
        : { urgency: "undetermined", primaryAction: "cannot_assess", reasonCodes: ["CLEANING_SCOPE_INSUFFICIENT"], approvedExplanationFacts: ["The cleaning need could not be identified reliably."] };
    }
    return { urgency: "plan_ahead", primaryAction: "professional", reasonCodes: ["CLEANING_CUSTOMER_SELECTED_SCOPE"], approvedExplanationFacts: ["The customer identified a cleaning or upkeep task; this is a planning need, not a diagnosis or urgent fault."] };
  }

  if (facts.category === "painting" || facts.category === "waterproofing" || facts.category === "pest_control" || facts.category === "chimney" || facts.category === "carpentry" || facts.category === "water_purifier") {
    if (facts.symptom === "inspection_requested" || facts.symptom === "general_upkeep") {
      return { urgency: "plan_ahead", primaryAction: "professional", reasonCodes: ["HOME_MAINTENANCE_PLANNED_INSPECTION"], approvedExplanationFacts: ["The customer requested a planned household maintenance check; scope should be confirmed before work begins."] };
    }
    if (facts.severity === "mild" && isRecentDuration(facts.duration)) {
      return { urgency: "monitor", primaryAction: "monitor", reasonCodes: ["HOME_MAINTENANCE_MILD_RECENT"], approvedExplanationFacts: ["A mild recent concern without warning signs can be observed briefly before arranging work."] };
    }
    return { urgency: facts.severity === "severe" ? "professional_soon" : "plan_ahead", primaryAction: "professional", reasonCodes: ["HOME_MAINTENANCE_CATEGORY_INSPECTION"], approvedExplanationFacts: ["This household maintenance concern needs an on-site scope check; HomeNext cannot confirm its cause remotely."] };
  }

  if ((facts.duration === "unknown" || facts.severity === "unknown") && canAskMore) {
    return {
      urgency: "undetermined",
      primaryAction: "ask_more",
      reasonCodes: ["GENERAL_NEEDS_DURATION_SEVERITY"],
      approvedExplanationFacts: ["Clarifying duration and severity helps pick the right next step."],
    };
  }

  if (facts.category === "other") {
    return {
      urgency: "undetermined",
      primaryAction: "cannot_assess",
      reasonCodes: ["UNSUPPORTED_OR_GENERAL_OTHER"],
      approvedExplanationFacts: [
        "This request falls outside HomeNext's deep-guidance categories, so a specific technical recommendation is not made.",
      ],
    };
  }

  if (facts.severity === "mild" && isRecentDuration(facts.duration)) {
    return {
      urgency: "monitor",
      primaryAction: facts.duration === "started_today" ? "safe_basic_check" : "monitor",
      reasonCodes: ["GENERAL_MILD_RECENT"],
      approvedExplanationFacts: [
        "Mild, recent issue with no warning signs can be safely observed before scheduling a service visit.",
      ],
    };
  }

  return {
    urgency: facts.severity === "severe" ? "professional_soon" : "plan_ahead",
    primaryAction: "professional",
    reasonCodes: ["GENERAL_PERSISTENT_OR_MODERATE"],
    approvedExplanationFacts: [
      "Ongoing or moderately disruptive issue justifies planning a qualified service visit.",
    ],
  };
}

export function evaluateDecision(params: {
  facts: DecisionFactsInput;
  safety: SafetyCheckResult;
  anchorContext: AnchorContext;
  clarificationCount: number;
  maxQuestions: number;
}): DecisionResult {
  const { facts, safety, anchorContext, clarificationCount, maxQuestions } = params;

  // 1. Critical safety override (non-negotiable)
  if (safety.status === "emergency") {
    return {
      urgency: "emergency",
      primaryAction: "emergency_guidance",
      reasonCodes: safety.detectedSigns.map((s) => `SAFETY_CRITICAL_${s.toUpperCase()}`),
      approvedExplanationFacts: [
        `Critical safety warning sign detected (${safety.detectedSigns.join(", ")}).`,
        "Normal troubleshooting and service booking suggestions are bypassed for safety.",
      ],
      needsClarification: false,
      serviceBriefEligible: false,
      urbanCompanyCtaEligible: false,
    };
  }

  // 2. Ambiguous warning sign handling (A4: ask confirmation; withhold ordinary recommendation & UC CTA)
  if (safety.status === "ambiguous") {
    const canAskMore = clarificationCount < maxQuestions;
    return {
      urgency: "undetermined",
      primaryAction: canAskMore ? "ask_more" : "cannot_assess",
      reasonCodes: safety.ambiguousSigns.map(
        (s) => `SAFETY_AMBIGUOUS_${s.toUpperCase()}`
      ),
      approvedExplanationFacts: [
        `Possible safety warning sign could not be confirmed absent (${safety.ambiguousSigns.join(", ")}).`,
        "Ordinary recommendations and booking CTAs are withheld until safety is confirmed.",
      ],
      needsClarification: canAskMore,
      serviceBriefEligible: false,
      urbanCompanyCtaEligible: false,
    };
  }

  // 3. Per-category deterministic decision tables
  let tableResult: TableDecision;
  switch (facts.category) {
    case "ac":
      tableResult = decideAc(facts, clarificationCount, maxQuestions);
      break;
    case "plumbing":
      tableResult = decidePlumbing(facts, anchorContext, clarificationCount, maxQuestions);
      break;
    case "electrical":
      tableResult = decideElectrical(facts, anchorContext, clarificationCount, maxQuestions);
      break;
    default:
      tableResult = decideApplianceOrGeneral(facts, clarificationCount, maxQuestions);
      break;
  }

  const needsClarification = tableResult.primaryAction === "ask_more";
  const isProfessional = tableResult.primaryAction === "professional";
  const ctaAllowed =
    isProfessional &&
    safety.status === "clear" &&
    isUrbanCompanySupportedCategory(facts.category as ExtractionCategory);

  return {
    urgency: tableResult.urgency,
    primaryAction: tableResult.primaryAction,
    reasonCodes: tableResult.reasonCodes,
    approvedExplanationFacts: tableResult.approvedExplanationFacts,
    needsClarification,
    serviceBriefEligible: isProfessional,
    urbanCompanyCtaEligible: ctaAllowed,
  };
}
