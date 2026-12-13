import type {
  SafetyCheckResult,
  SafetyMatch,
} from "@/types/decision";
import type {
  ClarificationQuestion,
  ClarificationTurn,
  ExtractedFacts,
  WarningSign,
} from "@/types/extraction";

interface SignRule {
  sign: WarningSign;
  label: string;
  patterns: RegExp[];
  confirmationQuestion: string;
}

const SIGN_RULES: ReadonlyArray<SignRule> = [
  {
    sign: "gas_smell",
    label: "gas smell",
    patterns: [
      /\b(?:gas\s+smell|smell\s+(?:of\s+)?gas|smelling\s+gas|can\s+smell\s+gas|lpg\s+smell|gas\s+leak(?:ing)?|gas\s+ki\s+smell|gas\s+odou?r|rotten\s+egg\s+smell)\b/i,
    ],
    confirmationQuestion:
      "You mentioned a possible gas smell. Do you notice any gas odor right now?",
  },
  {
    sign: "fire",
    label: "fire or flames",
    patterns: [
      /\b(?:fire|flames?|catching\s+fire|on\s+fire|aag\s+lag)\b/i,
    ],
    confirmationQuestion:
      "You mentioned a possible fire or flame hazard. Do you see any flames, glow, or heat?",
  },
  {
    sign: "smoke",
    label: "smoke",
    patterns: [
      /\b(?:smoke|smoking|smoky\s+fumes|dhua|dhuan)\b/i,
    ],
    confirmationQuestion:
      "You mentioned possible smoke. Do you see any smoke or haze coming from the appliance or wiring?",
  },
  {
    sign: "sparks",
    label: "sparks",
    patterns: [
      /\b(?:sparks?|sparking|arcing|chingari)\b/i,
    ],
    confirmationQuestion:
      "You mentioned possible sparks. Have you seen any sparks or flashes near the switch, plug, or unit?",
  },
  {
    sign: "burning_smell",
    label: "burning electrical smell",
    patterns: [
      /\b(?:burning\s+(?:electrical\s+|plastic\s+|wire\s+|rubber\s+)?smell|burnt\s+smell|smells?\s+like\s+burning|burning\s+odou?r|scorch(?:ing)?\s+smell|jalne\s+ki\s+(?:smell|badboo|bu))\b/i,
    ],
    confirmationQuestion:
      "You mentioned you aren't sure about a burning smell. Do you notice any burning odor, scorch marks, or unusual heat?",
  },
  {
    sign: "exposed_wiring",
    label: "exposed wiring",
    patterns: [
      /\b(?:exposed\s+wir(?:e|es|ing)|bare\s+wir(?:e|es|ing)|naked\s+wir(?:e|es)|frayed\s+(?:live\s+)?wir(?:e|es)|open\s+(?:live\s+)?wir(?:e|es)|loose\s+live\s+wire)\b/i,
    ],
    confirmationQuestion:
      "You mentioned possible exposed wiring. Can you see bare, stripped, or damaged electrical wires?",
  },
  {
    sign: "electric_shock",
    label: "electric shock",
    patterns: [
      /\b(?:electric\s+shock|got\s+shocked|mild\s+shock|shock\s+from|tingl(?:ing|e)\s+current|current\s+lag|jhatka\s+laga|leaking\s+current)\b/i,
    ],
    confirmationQuestion:
      "You mentioned a possible electric shock or tingling current. Has anyone felt a shock or tingle when touching the appliance, tap, or switch?",
  },
  {
    sign: "flooding_near_electrical",
    label: "flooding near electrical systems",
    patterns: [
      /\b(?:flood(?:ing|ed)?\s+(?:near|around|by)\s+(?:the\s+|a\s+|an\s+|my\s+|our\s+)?(?:electrical|sockets?|switch(?:board)?s?|wiring|mcb|breaker|panel|appliances?)|waterlogged\s+(?:switch|socket|electrical|breaker|panel)|standing\s+water\s+(?:near|around)\s+(?:the\s+|a\s+|my\s+)?(?:electrical|sockets?|mcb|panel))\b/i,
    ],
    confirmationQuestion:
      "You mentioned possible flooding near electrical systems. Is standing water reaching any sockets, breaker panel, or powered appliances?",
  },
  {
    sign: "water_near_electrical",
    label: "water near electrical sockets or appliances",
    patterns: [
      /\b(?:water\s+(?:(?:is\s+)?(?:near|on|in|into|onto)|(?:is\s+)?(?:dripping|leaking)\s+(?:on|onto|into)|(?:dripping|leaking)\s+(?:on|onto|into))\s+(?:the\s+|a\s+|an\s+|my\s+|our\s+)?(?:electrical|socket|sockets|outlet|outlets|switch|switches|switchboard|plug|plugs|wiring|wires|mcb|breaker|appliance)|wet\s+(?:socket|switchboard|outlet|plug))\b/i,
    ],
    confirmationQuestion:
      "You mentioned possible water near electrical parts. Is water dripping onto or pooling near any socket, switchboard, or electrical unit?",
  },
];

const CRITICAL_EXTRACTED_SIGNS: ReadonlySet<WarningSign> = new Set([
  "gas_smell",
  "smoke",
  "fire",
  "sparks",
  "burning_smell",
  "exposed_wiring",
  "water_near_electrical",
  "electric_shock",
  "flooding_near_electrical",
]);

const AMBIGUITY_BEFORE_REGEX =
  /\b(?:not\s+sure\s+(?:if|whether)|unsure\s+(?:if|whether|about)|uncertain\s+(?:if|whether)|can(?:'|no)?t\s+tell\s+(?:if|whether)|don'?t\s+know\s+(?:if|whether)|do\s+not\s+know\s+(?:if|whether)|hard\s+to\s+tell\s+(?:if|whether)|wonder(?:ing)?\s+(?:if|whether)|maybe|might\s+(?:be|have)|possibly|could\s+be|not\s+certain\s+(?:if|whether)|shayad|pata\s+nahi(?:\s+ki)?)\b/i;

const DOUBLE_NEGATIVE_AMBIGUOUS_REGEX =
  /\b(?:can(?:'|no)?t\s+(?:say|be\s+sure)\s+(?:there\s+(?:is|are)\s+)?no|cannot\s+rule\s+out|not\s+sure\s+there\s+is\s+no|never\s+said\s+there\s+wasn'?t|not\s+no)\b/i;

const DOUBLE_NEGATIVE_PRESENT_REGEX =
  /\b(?:not\s+without|never\s+without)\b/i;

const NEGATION_BEFORE_REGEX =
  /(?:\b(?:no|not|without|never|neither|nor|zero|absent|none|haven'?t\s+(?:noticed|seen|smelled|felt)|have\s+not\s+(?:noticed|seen|smelled|felt)|didn'?t\s+(?:notice|see|smell|feel)|did\s+not\s+(?:notice|see|smell|feel)|don'?t\s+(?:smell|see|notice|have)|do\s+not\s+(?:smell|see|notice|have)|nahi|nahin|koi)\b)\s*(?:any\s+|signs?\s+of\s+|a\s+|an\s+|the\s+|ki\s+)?$/i;

const NEGATION_AFTER_REGEX =
  /^\s*(?:is\s+not\s+present|isn'?t\s+present|are\s+not\s+present|aren'?t\s+present|is\s+absent|nahi\s+hai|nahin\s+hai|nahi\s+aa\s+rahi|nahin\s+aa\s+rahi)\b/i;

function splitIntoClauses(text: string): string[] {
  return text
    .split(/(?:[.!?;]+|\b(?:but|however|though|although|yet|except)\b)/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

function classifyClauseMatch(
  clause: string,
  matchIndex: number,
  matchLength: number
): "detected" | "ambiguous" | "negated" {
  const before = clause.slice(0, matchIndex);
  const after = clause.slice(matchIndex + matchLength);

  // A leading negator scopes across comma-separated lists ("no sparks, smoke
  // or burning smell"). Adversative conjunctions are split into separate clauses.
  if (/^\s*(?:(?:there\s+(?:is|are)|i\s+(?:have|see|notice)|we\s+(?:have|see|notice))\s+)?(?:no|neither|without|none|zero|nahi|nahin)\b/i.test(clause)) {
    return "negated";
  }

  if (DOUBLE_NEGATIVE_PRESENT_REGEX.test(before)) {
    return "detected";
  }

  if (DOUBLE_NEGATIVE_AMBIGUOUS_REGEX.test(before)) {
    return "ambiguous";
  }

  // Ambiguity cues anywhere shortly before the warning sign in the same clause
  const recentBefore = before.slice(-60);
  if (
    AMBIGUITY_BEFORE_REGEX.test(recentBefore) ||
    /\b(?:unsure|uncertain|not\s+sure|maybe|possibly|shayad)\b.{0,35}$/i.test(before) ||
    /^\s*\?/.test(after)
  ) {
    return "ambiguous";
  }

  // Direct negation modifier immediately before the sign (or coordinated with 'or'/'nor'/'and' inside a negated clause)
  const beforeTrimmed = before.trimEnd();
  if (NEGATION_BEFORE_REGEX.test(beforeTrimmed + " ") || NEGATION_AFTER_REGEX.test(after)) {
    return "negated";
  }

  // Handle a negator scoped across a coordinated phrase even when a harmless
  // noun appears first: "no overflow or water near electrical appliances".
  if (/\bno\b[^.]{0,60}\b(?:or|nor)\s*$/i.test(beforeTrimmed)) {
    return "negated";
  }

  // Handle "no burning smell or smoke" / "neither smoke nor sparks"
  if (/^\s*(?:no|neither|without)\b[^.]{0,60}(?:,|\b(?:or|nor)\b)\s*$/i.test(beforeTrimmed)) {
    return "negated";
  }

  // Handle trailing Hinglish/informal "nahi" inside same short clause
  if (/\b(?:nahi|nahin)\b/i.test(after.slice(0, 24))) {
    return "negated";
  }

  return "detected";
}

function inferSignFromQuestion(questionText: string): WarningSign | null {
  for (const rule of SIGN_RULES) {
    if (rule.patterns.some((p) => p.test(questionText))) {
      return rule.sign;
    }
  }
  return null;
}

function buildSafetyGuidance(
  detectedSigns: WarningSign[],
  ambiguousSigns: WarningSign[]
): string[] {
  const signs = detectedSigns.length > 0 ? detectedSigns : ambiguousSigns;
  const steps: string[] = [
    "Stay away from the appliance, switchboard, or affected area and keep children and pets clear.",
  ];

  if (signs.includes("gas_smell")) {
    steps.push(
      "Do not light matches, lighters, or switch electrical appliances on or off; open windows for ventilation if safe to reach them."
    );
  }

  if (
    signs.some((s) =>
      [
        "sparks",
        "burning_smell",
        "smoke",
        "fire",
        "exposed_wiring",
        "water_near_electrical",
        "electric_shock",
        "flooding_near_electrical",
      ].includes(s)
    )
  ) {
    steps.push(
      "Switch off the main power supply or MCB only if the panel is dry, unobstructed, and completely safe to reach."
    );
  }

  if (signs.includes("fire") || signs.includes("smoke") || signs.includes("gas_smell")) {
    steps.push(
      "Leave the area or evacuate the home if smoke, flames, or gas odor persists, and contact local emergency services or your utility provider from a safe location."
    );
  } else {
    steps.push(
      "Do not attempt DIY repairs or open electrical panels; have a qualified electrician, utility provider, or emergency responder inspect it safely."
    );
  }

  return steps;
}

export function evaluateSafety(params: {
  description: string;
  clarificationHistory?: ClarificationTurn[];
  facts?: Pick<ExtractedFacts, "warningSigns" | "category" | "symptom"> | null;
}): SafetyCheckResult {
  const detectedSet = new Set<WarningSign>();
  const ambiguousSet = new Set<WarningSign>();
  const negatedSet = new Set<WarningSign>();
  const rawMatches: SafetyMatch[] = [];
  const factMatches: SafetyMatch[] = [];

  const analyzeText = (text: string) => {
    const clauses = splitIntoClauses(text);
    for (const clause of clauses) {
      for (const rule of SIGN_RULES) {
        for (const pattern of rule.patterns) {
          const match = pattern.exec(clause);
          if (!match) continue;
          const classification = classifyClauseMatch(
            clause,
            match.index,
            match[0].length
          );
          if (classification === "detected") {
            detectedSet.add(rule.sign);
            ambiguousSet.delete(rule.sign);
            rawMatches.push({
              sign: rule.sign,
              source: "raw_text",
              matchedPhrase: match[0],
            });
          } else if (classification === "ambiguous") {
            if (!detectedSet.has(rule.sign)) {
              ambiguousSet.add(rule.sign);
            }
            rawMatches.push({
              sign: rule.sign,
              source: "raw_text",
              matchedPhrase: match[0],
            });
          } else {
            negatedSet.add(rule.sign);
          }
          break;
        }
      }
    }
  };

  if (params.description.trim()) {
    analyzeText(params.description);
  }

  for (const turn of params.clarificationHistory ?? []) {
    const questionedSign = inferSignFromQuestion(turn.question);
    const answerLower = turn.answer.trim().toLowerCase();

    if (questionedSign) {
      if (
        /^(?:yes|yeah|yep|yes,\s*i\s*notice|i\s*noticed|present|confirm)/i.test(
          answerLower
        )
      ) {
        detectedSet.add(questionedSign);
        ambiguousSet.delete(questionedSign);
        rawMatches.push({
          sign: questionedSign,
          source: "raw_text",
          matchedPhrase: turn.answer,
        });
        continue;
      }
      if (
        /^(?:no|nope|none|no,\s*definitely\s*none|no\s+warning\s+signs|definitely\s+not|not\s+present)/i.test(
          answerLower
        )
      ) {
        ambiguousSet.delete(questionedSign);
        negatedSet.add(questionedSign);
        continue;
      }
      if (/^(?:i'?m\s+(?:still\s+)?not\s+sure|not\s+sure|unsure)/i.test(answerLower)) {
        if (!detectedSet.has(questionedSign)) {
          ambiguousSet.add(questionedSign);
        }
        continue;
      }
    }

    // Also analyze free-text clarification answers for any new warning signs
    analyzeText(turn.answer);
  }

  // Extracted-facts safety check
  if (params.facts) {
    for (const sign of params.facts.warningSigns) {
      if (CRITICAL_EXTRACTED_SIGNS.has(sign) && !negatedSet.has(sign)) {
        // Respect symptom-scoped raw negation unless explicitly present in raw text
        // Wait: if raw text had NO mention of this sign at all (e.g. LLM inferred it from context),
        // or confirmed it, trigger conservatively! Only skip if raw text explicitly negated that exact sign
        // and didn't also detect it.
        detectedSet.add(sign);
        ambiguousSet.delete(sign);
        factMatches.push({ sign, source: "extracted_facts" });
      } else if (CRITICAL_EXTRACTED_SIGNS.has(sign) && negatedSet.has(sign)) {
        // Check if raw text also detected it; if raw text strictly negated it and didn't detect it,
        // keep symptom-scoped negation authoritative unless another sign is detected.
      }
    }

    if (
      params.facts.category === "electrical" &&
      params.facts.symptom === "sparking_or_overheating" &&
      !negatedSet.has("sparks")
    ) {
      detectedSet.add("sparks");
      factMatches.push({ sign: "sparks", source: "extracted_facts" });
    }
  }

  const detectedSigns = Array.from(detectedSet);
  const ambiguousSigns = Array.from(ambiguousSet);
  const negatedSigns = Array.from(negatedSet);

  if (detectedSigns.length > 0) {
    return {
      status: "emergency",
      detectedSigns,
      ambiguousSigns,
      negatedSigns,
      rawMatches,
      factMatches,
      confirmationQuestion: null,
      guidanceSteps: buildSafetyGuidance(detectedSigns, []),
    };
  }

  if (ambiguousSigns.length > 0) {
    const primaryAmbiguous = ambiguousSigns[0];
    const rule = SIGN_RULES.find((r) => r.sign === primaryAmbiguous);
    const confirmationQuestion: ClarificationQuestion = {
      id: `safety_confirm_${primaryAmbiguous}`,
      question:
        rule?.confirmationQuestion ??
        "Could you confirm whether that safety warning sign is present right now?",
      answerChips: [
        "Yes, I notice it",
        "No, definitely none",
        "I'm still not sure",
      ],
      reason:
        "Safety check: confirming whether a warning sign is present is required before giving ordinary guidance.",
    };

    return {
      status: "ambiguous",
      detectedSigns: [],
      ambiguousSigns,
      negatedSigns,
      rawMatches,
      factMatches,
      confirmationQuestion,
      guidanceSteps: buildSafetyGuidance([], ambiguousSigns),
    };
  }

  return {
    status: "clear",
    detectedSigns: [],
    ambiguousSigns: [],
    negatedSigns,
    rawMatches,
    factMatches,
    confirmationQuestion: null,
    guidanceSteps: [],
  };
}
