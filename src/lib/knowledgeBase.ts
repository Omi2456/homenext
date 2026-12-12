import type { KnowledgeBaseEntry } from "@/types/decision";
import type { ExtractionCategory } from "@/types/extraction";

const KB_SOURCE = "HomeNext Approved Household Guidance KB v1";
const KB_REVIEWED = "2026-12-12";

const AC_KB: KnowledgeBaseEntry = {
  category: "ac",
  displayName: "AC servicing and repair",
  urbanCompanySupported: true,
  source: KB_SOURCE,
  lastReviewed: KB_REVIEWED,
  recognizedSymptoms: {
    no_cooling: {
      label: "No cooling",
      nonDiagnosticPossibilities: [
        "Airflow obstruction, incorrect thermostat mode, or a system fault preventing cooling.",
      ],
    },
    weak_cooling: {
      label: "Weak or reduced cooling",
      nonDiagnosticPossibilities: [
        "Dust buildup on accessible filters, high room heat load, fan/mode settings, or reduced system efficiency.",
      ],
    },
    water_leak: {
      label: "Water dripping or leaking",
      nonDiagnosticPossibilities: [
        "Condensate drain blockage, condensation buildup, or improper drainage slope.",
      ],
    },
    noisy: {
      label: "Unusual noise or rattling",
      nonDiagnosticPossibilities: [
        "Loose front panel or mounting vibration, fan obstruction, or mechanical wear.",
      ],
    },
    bad_smell: {
      label: "Musty or unusual smell",
      nonDiagnosticPossibilities: [
        "Moisture or dust accumulation inside accessible filter or drain areas.",
      ],
    },
    not_turning_on: {
      label: "Not turning on",
      nonDiagnosticPossibilities: [
        "Remote battery or mode issue, tripped switch/MCB, or internal power fault.",
      ],
    },
    other: {
      label: "Other AC concern",
      nonDiagnosticPossibilities: [
        "A general performance or comfort issue that may need closer observation.",
      ],
    },
    unknown: {
      label: "Unclear AC symptom",
      nonDiagnosticPossibilities: [
        "Insufficient symptom detail to narrow down possibilities remotely.",
      ],
    },
  },
  relevantClarificationQuestions: [
    {
      id: "ac_duration",
      question: "How long have you noticed this AC issue?",
      answerChips: ["Started today", "A few days", "1-2 weeks or more", "I'm not sure"],
    },
    {
      id: "ac_severity",
      question: "How noticeable is the impact right now?",
      answerChips: [
        "Mild (still somewhat usable)",
        "Moderate (clearly uncomfortable)",
        "Severe (not working at all)",
        "I'm not sure",
      ],
    },
    {
      id: "ac_warning",
      question: "Have you noticed any burning smell, sparks, or water near electrical points?",
      answerChips: ["No warning signs", "Yes, I noticed one", "I'm not sure"],
    },
  ],
  warningSigns: [
    "burning_smell",
    "sparks",
    "smoke",
    "fire",
    "exposed_wiring",
    "water_near_electrical",
    "electric_shock",
  ],
  safeBasicChecks: [
    "Confirm the remote is set to Cool mode and a temperature lower than the room temperature.",
    "Check that the indoor unit's accessible washable dust filter is not visibly clogged (only if safely reachable from floor level).",
    "Ensure doors and windows in the room are closed while testing cooling for 20-30 minutes.",
    "Do not open electrical panels, outdoor condenser units, or internal wiring.",
  ],
  monitoringGuidance: [
    "For a mild, recent drop in cooling with no leaks or warning signs, observe performance over 24-48 hours after checking mode settings and accessible airflow.",
    "Watch for new symptoms such as indoor water dripping, persistent warm air, loud rattling, or any electrical odor.",
  ],
  professionalServiceConditions: [
    "Cooling remains poor across several days or weeks despite normal settings.",
    "There is complete loss of cooling, active indoor water leakage, or persistent unusual noise.",
    "The unit fails to power on after confirming the remote and wall switch.",
  ],
  alternativeActions: {
    societyOrLandlord:
      "If you live in a rented home with landlord-maintained ACs or a building-wide power/central-cooling issue, coordinate with your landlord or building maintenance.",
    manufacturerService:
      "If the AC is still under manufacturer warranty or displays an OEM error code, contacting authorized brand service can protect warranty coverage.",
  },
  limitationsAndUnsupportedClaims: [
    "Refrigerant pressure, compressor health, and internal PCB faults cannot be verified without on-site inspection.",
    "Exact repair pricing, technician availability, and fixed service durations cannot be guaranteed remotely.",
  ],
};

const PLUMBING_KB: KnowledgeBaseEntry = {
  category: "plumbing",
  displayName: "Plumbing",
  urbanCompanySupported: true,
  source: KB_SOURCE,
  lastReviewed: KB_REVIEWED,
  recognizedSymptoms: {
    active_leak: {
      label: "Active water leak or dripping",
      nonDiagnosticPossibilities: [
        "Worn washer, loose joint, seal wear, or pipe fitting seepage.",
      ],
    },
    slow_drain: {
      label: "Slow drainage",
      nonDiagnosticPossibilities: [
        "Partial buildup of hair, grease, or sediment inside the trap or drain line.",
      ],
    },
    blocked_drain: {
      label: "Blocked drain",
      nonDiagnosticPossibilities: [
        "Accumulated debris or obstruction blocking water flow.",
      ],
    },
    low_water_pressure: {
      label: "Low water pressure",
      nonDiagnosticPossibilities: [
        "Clogged tap aerator, partially closed valve, or building-wide supply pressure drop.",
      ],
    },
    running_toilet: {
      label: "Running toilet or flush issue",
      nonDiagnosticPossibilities: [
        "Misaligned flush valve/flapper or float adjustment issue inside the cistern.",
      ],
    },
    tap_or_valve_issue: {
      label: "Tap or valve issue",
      nonDiagnosticPossibilities: [
        "Worn internal cartridge or loose valve handle.",
      ],
    },
    pipe_noise: {
      label: "Pipe noise or vibration",
      nonDiagnosticPossibilities: [
        "Water pressure surge or loose pipe clamping.",
      ],
    },
    foul_drain_smell: {
      label: "Foul drain smell",
      nonDiagnosticPossibilities: [
        "Dry P-trap or organic buildup in the drain outlet.",
      ],
    },
    no_water: {
      label: "No water flow",
      nonDiagnosticPossibilities: [
        "Closed shut-off valve, building tank/supply interruption, or line blockage.",
      ],
    },
    other: {
      label: "Other plumbing issue",
      nonDiagnosticPossibilities: ["General fixture or line concern requiring closer observation."],
    },
    unknown: {
      label: "Unclear plumbing symptom",
      nonDiagnosticPossibilities: ["More detail is needed to understand the symptom."],
    },
  },
  relevantClarificationQuestions: [
    {
      id: "plumbing_severity",
      question: "How heavy is the leak or disruption right now?",
      answerChips: [
        "Mild (slow drip or minor inconvenience)",
        "Moderate (steady leak or slow drain)",
        "Severe (continuous flow or unusable fixture)",
        "I'm not sure",
      ],
    },
    {
      id: "plumbing_duration",
      question: "When did you first notice this plumbing issue?",
      answerChips: ["Started today", "A few days", "More than a week", "I'm not sure"],
    },
  ],
  warningSigns: ["water_near_electrical", "flooding_near_electrical", "gas_smell"],
  safeBasicChecks: [
    "Check whether the local angle/shut-off valve under the sink or near the fixture is accessible in case you need to reduce flow.",
    "Keep water away from nearby electrical sockets or floor extension cords.",
    "For low tap flow on a single faucet, check if neighbors or other taps are also affected before assuming an internal pipe fault.",
  ],
  monitoringGuidance: [
    "For a minor slow drain or mild tap issue with no active flooding or moisture near electrical outlets, observe whether basic water flow improves or worsens over 24 hours.",
  ],
  professionalServiceConditions: [
    "Active, steady, or worsening water leaks that cannot be stopped safely at a local valve.",
    "Completely blocked drains, persistent running toilets, or multi-day plumbing failures.",
  ],
  alternativeActions: {
    societyOrLandlord:
      "If there is no water across the flat, building-wide low pressure, or a shared shaft leak in an apartment/rented home, contact building maintenance or your landlord first.",
  },
  limitationsAndUnsupportedClaims: [
    "Concealed pipe condition behind walls or tiles cannot be assessed remotely.",
    "Exact repair cost, spare-part needs, and plumber arrival times cannot be guaranteed.",
  ],
};

const ELECTRICAL_KB: KnowledgeBaseEntry = {
  category: "electrical",
  displayName: "Electrical work",
  urbanCompanySupported: true,
  source: KB_SOURCE,
  lastReviewed: KB_REVIEWED,
  recognizedSymptoms: {
    tripping_breaker: { label: "Tripping MCB or breaker", nonDiagnosticPossibilities: ["Circuit overload, faulty connected appliance, or breaker wear."] },
    flickering_lights: { label: "Flickering lights", nonDiagnosticPossibilities: ["Loose bulb/holder contact, fixture wear, or voltage fluctuation."] },
    socket_or_switch_not_working: { label: "Socket or switch not working", nonDiagnosticPossibilities: ["Tripped sub-circuit, worn switch mechanism, or loose terminal."] },
    loose_fixture: { label: "Loose fixture or fitting", nonDiagnosticPossibilities: ["Loose mounting or aging bracket."] },
    power_outage_partial: { label: "Partial power outage", nonDiagnosticPossibilities: ["Tripped circuit breaker, phase outage, or building supply issue."] },
    sparking_or_overheating: { label: "Sparking or overheating", nonDiagnosticPossibilities: ["Potential electrical fault requiring immediate caution."] },
    wiring_concern: { label: "Wiring concern", nonDiagnosticPossibilities: ["Insulation wear or loose connection requiring professional inspection."] },
    appliance_point_issue: { label: "Appliance power point issue", nonDiagnosticPossibilities: ["High-load socket wear or loose plug contact."] },
    other: { label: "Other electrical issue", nonDiagnosticPossibilities: ["Electrical fitting or circuit concern requiring safe evaluation."] },
    unknown: { label: "Unclear electrical symptom", nonDiagnosticPossibilities: ["Insufficient symptom detail."] },
  },
  relevantClarificationQuestions: [
    {
      id: "electrical_warning",
      question: "Do you notice any sparks, burning smell, heat, or exposed wires?",
      answerChips: ["No, none of those", "Yes, I notice one", "I'm not sure"],
    },
  ],
  warningSigns: ["sparks", "burning_smell", "smoke", "fire", "exposed_wiring", "water_near_electrical", "electric_shock", "flooding_near_electrical"],
  safeBasicChecks: [
    "Do not touch hot sockets, exposed wires, or wet switchboards.",
    "Only check visually from a safe distance whether an appliance plug is firmly seated or if neighbors also have power fluctuation.",
  ],
  monitoringGuidance: [
    "If a single flicker occurred during wider neighborhood voltage fluctuation with zero heat, smell, or noise, observe briefly from a safe distance.",
  ],
  professionalServiceConditions: [
    "Repeated breaker tripping, dead sockets/switches, loose fixtures, or persistent flickering.",
  ],
  alternativeActions: {
    societyOrLandlord:
      "If the entire building or phase has lost power, check with building maintenance or the local electricity utility.",
  },
  limitationsAndUnsupportedClaims: [
    "Internal wiring insulation and load capacity cannot be tested remotely.",
  ],
};

function buildGeneralKb(
  category: ExtractionCategory,
  displayName: string,
  urbanCompanySupported: boolean
): KnowledgeBaseEntry {
  return {
    category,
    displayName,
    urbanCompanySupported,
    source: KB_SOURCE,
    lastReviewed: KB_REVIEWED,
    recognizedSymptoms: {},
    relevantClarificationQuestions: [],
    warningSigns: ["burning_smell", "sparks", "smoke", "fire", "gas_smell", "water_near_electrical", "electric_shock"],
    safeBasicChecks: [
      "Keep the surrounding area clear and avoid opening sealed panels or electrical parts.",
    ],
    monitoringGuidance: [
      "For mild, recent issues with no warning signs, observe briefly before deciding on a booking.",
    ],
    professionalServiceConditions: [
      "Persistent functional issues, leaks, or recurring faults that do not resolve with basic observation.",
    ],
    alternativeActions: {
      societyOrLandlord:
        "Check with your landlord or building society if the issue involves shared building infrastructure.",
      manufacturerService:
        "If an appliance is under manufacturer warranty, brand-authorized service may be most appropriate.",
    },
    limitationsAndUnsupportedClaims: [
      "Remote guidance cannot replace an in-person inspection or guarantee exact repair scope, pricing, or availability.",
    ],
  };
}

const KNOWLEDGE_BASE: Record<ExtractionCategory, KnowledgeBaseEntry> = {
  ac: AC_KB,
  plumbing: PLUMBING_KB,
  electrical: ELECTRICAL_KB,
  washing_machine: buildGeneralKb("washing_machine", "Washing machine repair", true),
  refrigerator: buildGeneralKb("refrigerator", "Refrigerator repair", true),
  cleaning: buildGeneralKb("cleaning", "Bathroom and kitchen cleaning", true),
  painting: buildGeneralKb("painting", "Painting", true),
  waterproofing: buildGeneralKb("waterproofing", "Waterproofing and damp walls", true),
  pest_control: buildGeneralKb("pest_control", "Pest control", true),
  chimney: buildGeneralKb("chimney", "Chimney cleaning", true),
  carpentry: buildGeneralKb("carpentry", "Carpentry", true),
  water_purifier: buildGeneralKb("water_purifier", "Water purifier service", true),
  other: buildGeneralKb("other", "General household need", false),
  unknown: buildGeneralKb("unknown", "Unspecified household need", false),
};

export function getKnowledgeBaseEntry(category: ExtractionCategory): KnowledgeBaseEntry {
  return KNOWLEDGE_BASE[category] ?? KNOWLEDGE_BASE.other;
}

export function isUrbanCompanySupportedCategory(category: ExtractionCategory): boolean {
  return getKnowledgeBaseEntry(category).urbanCompanySupported;
}
