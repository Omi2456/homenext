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

type GeneralGuidance = Pick<KnowledgeBaseEntry,
  "recognizedSymptoms" | "relevantClarificationQuestions" | "safeBasicChecks" |
  "monitoringGuidance" | "professionalServiceConditions" | "limitationsAndUnsupportedClaims"
>;

const CATEGORY_GUIDANCE: Partial<Record<ExtractionCategory, GeneralGuidance>> = {
  washing_machine: {
    recognizedSymptoms: {
      not_draining: { label: "Not draining", nonDiagnosticPossibilities: ["A blocked filter or drain hose, or a pump-related fault; the cause cannot be confirmed remotely."] },
      not_spinning: { label: "Not spinning", nonDiagnosticPossibilities: ["Load imbalance, door-lock issue, or a mechanical/electrical fault."] },
      water_leak: { label: "Water leak", nonDiagnosticPossibilities: ["A hose connection, door seal, or internal water path may need inspection."] },
      excessive_vibration_or_noise: { label: "Excessive vibration or noise", nonDiagnosticPossibilities: ["Load imbalance, uneven flooring, or a worn component."] },
      not_turning_on: { label: "Not turning on", nonDiagnosticPossibilities: ["Power supply, door interlock, or an internal fault."] },
      door_lock_issue: { label: "Door lock issue", nonDiagnosticPossibilities: ["Door alignment or an interlock mechanism issue."] },
      not_filling_water: { label: "Not filling with water", nonDiagnosticPossibilities: ["Water supply, inlet hose, or inlet valve issue."] },
      bad_smell: { label: "Unusual odour", nonDiagnosticPossibilities: ["Moisture or residue inside the drum or detergent drawer."] },
    },
    relevantClarificationQuestions: [
      { id: "washer_duration", question: "How long has the washing-machine issue been happening?", answerChips: ["Started today", "A few days", "More than a week", "I'm not sure"] },
      { id: "washer_impact", question: "How much is it affecting normal use?", answerChips: ["Still usable", "A wash cycle cannot finish", "Water is leaking", "I'm not sure"] },
    ],
    safeBasicChecks: ["Check that the load is not visibly unbalanced and the machine is on a stable surface.", "Check the external water tap and power connection only if the area is dry and safe.", "Do not open panels or reach into a powered machine."],
    monitoringGuidance: ["A mild, one-off vibration after an uneven load can be observed after redistributing the load, if safe."],
    professionalServiceConditions: ["Water leakage, repeated failure to drain or spin, or a persistent fault after basic external checks."],
    limitationsAndUnsupportedClaims: ["Internal pump, motor, wiring, and control-board condition cannot be confirmed remotely."],
  },
  refrigerator: {
    recognizedSymptoms: {
      not_cooling: { label: "Not cooling", nonDiagnosticPossibilities: ["Door-seal, airflow, thermostat-setting, or refrigeration-system issue."] },
      fridge_warm_freezer_ok: { label: "Fridge warm while freezer works", nonDiagnosticPossibilities: ["Airflow or damper-related issue may be involved."] },
      freezer_too_cold_or_frost: { label: "Excess frost or freezer temperature concern", nonDiagnosticPossibilities: ["Door seal, defrost, or airflow issue."] },
      water_leak: { label: "Water leak", nonDiagnosticPossibilities: ["Drain path, tray, or water connection may need inspection."] },
      noisy: { label: "Unusual noise", nonDiagnosticPossibilities: ["Fan vibration, levelling, or compressor-related noise."] },
      not_turning_on: { label: "Not turning on", nonDiagnosticPossibilities: ["Power supply or internal electrical fault."] },
      bad_smell: { label: "Unusual odour", nonDiagnosticPossibilities: ["Spillage, spoiled food, or drainage/cleanliness issue."] },
      door_seal_issue: { label: "Door seal concern", nonDiagnosticPossibilities: ["Door alignment or gasket wear."] },
    },
    relevantClarificationQuestions: [
      { id: "fridge_duration", question: "How long has the cooling or refrigerator issue been present?", answerChips: ["Started today", "A few days", "More than a week", "I'm not sure"] },
      { id: "fridge_impact", question: "What best describes the current impact?", answerChips: ["Slight change, food still cold", "Food is becoming warm", "Unit is completely off", "I'm not sure"] },
    ],
    safeBasicChecks: ["Check the temperature setting and whether the door closes fully.", "Make sure external air vents are not blocked by items.", "Avoid opening electrical or sealed refrigeration panels."],
    monitoringGuidance: ["If a door was left ajar briefly and cooling has returned, observe the temperature; move perishable food to safe cold storage if it may have warmed."],
    professionalServiceConditions: ["Persistent loss of cooling, repeated power failure, water leakage, or unusual mechanical noise."],
    limitationsAndUnsupportedClaims: ["Refrigerant charge, compressor condition, and internal electrical faults cannot be assessed remotely."],
  },
  cleaning: {
    recognizedSymptoms: {
      bathroom_deep_clean: { label: "Bathroom deep cleaning", nonDiagnosticPossibilities: ["A customer-selected cleaning scope, not a fault diagnosis."] },
      kitchen_grease_buildup: { label: "Kitchen grease buildup", nonDiagnosticPossibilities: ["A cleaning requirement whose scope depends on surfaces and buildup."] },
      stain_or_scale_removal: { label: "Stain or scale removal", nonDiagnosticPossibilities: ["Surface material and stain type affect suitable cleaning methods."] },
      odor_or_hygiene_concern: { label: "Odour or hygiene concern", nonDiagnosticPossibilities: ["The source may require a separate assessment; do not mask unknown hazards with chemicals."] },
      general_upkeep: { label: "General upkeep", nonDiagnosticPossibilities: ["A planned household cleaning task."] },
      post_renovation_dust: { label: "Post-renovation dust", nonDiagnosticPossibilities: ["A cleaning scope that may require specialist equipment and surface-specific care."] },
    },
    relevantClarificationQuestions: [
      { id: "cleaning_area", question: "Which area needs attention?", answerChips: ["Bathroom", "Kitchen", "Whole home", "Post-renovation cleanup"] },
      { id: "cleaning_scope", question: "What is the main cleaning requirement?", answerChips: ["Grease or scale buildup", "Stains", "Dust and debris", "General upkeep"] },
    ],
    safeBasicChecks: ["Identify the rooms and surfaces involved before choosing a cleaning method.", "Do not mix cleaning chemicals; follow product labels and ventilate the area."],
    monitoringGuidance: ["Routine cleaning can be planned around household use; no service is needed if there is no current cleaning requirement."],
    professionalServiceConditions: ["A customer-selected deep-cleaning, post-renovation, or difficult-to-remove buildup scope."],
    limitationsAndUnsupportedClaims: ["The correct chemical, time, and effort depend on surface material and cannot be guaranteed from a short description."],
  },
  painting: {
    recognizedSymptoms: { surface_damage_or_peeling: { label: "Peeling or damaged paint", nonDiagnosticPossibilities: ["Surface preparation, age, moisture, or adhesion may be factors; the cause is not diagnosed remotely."] }, inspection_requested: { label: "Painting inspection requested", nonDiagnosticPossibilities: ["A planned scope assessment."] } },
    relevantClarificationQuestions: [
      { id: "paint_area", question: "Which area needs painting attention?", answerChips: ["One wall", "One room", "Multiple rooms", "Exterior surface"] },
      { id: "paint_condition", question: "What do you see on the surface?", answerChips: ["Peeling or flaking", "Cracks", "Faded colour", "Fresh painting planned"] },
    ],
    safeBasicChecks: ["Note the affected area and take a photo from a safe position.", "Do not sand or scrape surfaces that may contain hazardous material or active dampness."],
    monitoringGuidance: ["Minor cosmetic fading can be planned at a convenient time if there is no active moisture or surface deterioration."],
    professionalServiceConditions: ["Peeling, cracking across a larger area, or a planned repainting requirement."],
    limitationsAndUnsupportedClaims: ["The cause of peeling or cracking needs on-site assessment; do not assume it is only a paint issue."],
  },
  waterproofing: {
    recognizedSymptoms: { dampness_or_seepage: { label: "Damp patch or seepage", nonDiagnosticPossibilities: ["Several sources may cause moisture; the source cannot be identified remotely."] }, inspection_requested: { label: "Moisture inspection requested", nonDiagnosticPossibilities: ["A planned on-site assessment."] } },
    relevantClarificationQuestions: [
      { id: "damp_location", question: "Where is the dampness visible?", answerChips: ["Ceiling", "External wall", "Bathroom or kitchen wall", "Near a window"] },
      { id: "damp_timing", question: "When do you notice it most?", answerChips: ["After rain", "After using water", "Always present", "I'm not sure"] },
    ],
    safeBasicChecks: ["Keep people away from any visibly sagging or damaged ceiling area.", "Keep water away from electrical fittings and do not open walls or ceilings."],
    monitoringGuidance: ["Photograph the affected area and note whether it changes after rain or water use; do not treat the observation as a diagnosis."],
    professionalServiceConditions: ["Recurring dampness, visible seepage, spreading patches, or damaged plaster that needs on-site assessment."],
    limitationsAndUnsupportedClaims: ["HomeNext cannot diagnose the source of dampness or determine the correct waterproofing treatment remotely."],
  },
  pest_control: {
    recognizedSymptoms: { pest_sighting: { label: "Pest sighting", nonDiagnosticPossibilities: ["Species and extent need identification before selecting treatment."] }, inspection_requested: { label: "Pest inspection requested", nonDiagnosticPossibilities: ["A preventive or identification visit."] } },
    relevantClarificationQuestions: [
      { id: "pest_type", question: "What have you noticed?", answerChips: ["Cockroaches or insects", "Ants", "Termites or wood dust", "Rodents", "Not sure"] },
      { id: "pest_frequency", question: "How often are they appearing?", answerChips: ["Once", "Occasionally", "Repeatedly", "I'm not sure"] },
    ],
    safeBasicChecks: ["Keep food sealed and note where and when pests are seen.", "Keep children and pets away from pest products; do not apply chemicals without following the label."],
    monitoringGuidance: ["A single unidentified sighting can be documented while checking for repeated activity; avoid unlabelled chemical treatments."],
    professionalServiceConditions: ["Repeated sightings, suspected termites, or activity that affects food-storage or living areas."],
    limitationsAndUnsupportedClaims: ["Species, infestation extent, and safe treatment cannot be confirmed from a brief description."],
  },
  chimney: {
    recognizedSymptoms: { suction_or_grease_issue: { label: "Reduced suction or grease buildup", nonDiagnosticPossibilities: ["Filter loading, duct obstruction, or motor/fan issue may be involved."] }, inspection_requested: { label: "Chimney cleaning requested", nonDiagnosticPossibilities: ["A planned cleaning and scope check."] } },
    relevantClarificationQuestions: [
      { id: "chimney_symptom", question: "What is the main chimney concern?", answerChips: ["Reduced suction", "Visible grease", "Unusual noise", "Routine cleaning"] },
      { id: "chimney_duration", question: "How long has this been happening?", answerChips: ["Started recently", "A few weeks", "Several months", "I'm not sure"] },
    ],
    safeBasicChecks: ["Use only the manufacturer's user-level cleaning instructions for accessible filters after switching the unit off and allowing it to cool.", "Do not open electrical or motor housings."],
    monitoringGuidance: ["A planned filter-cleaning reminder may be sufficient when performance is normal and there is no smoke or electrical warning sign."],
    professionalServiceConditions: ["Persistent low suction, heavy grease buildup, or unusual mechanical noise."],
    limitationsAndUnsupportedClaims: ["Duct condition, motor performance, and installation cannot be verified remotely."],
  },
  carpentry: {
    recognizedSymptoms: { broken_or_loose_fitting: { label: "Loose or broken fitting", nonDiagnosticPossibilities: ["Fastener wear, material damage, or alignment may be involved."] }, inspection_requested: { label: "Carpentry inspection requested", nonDiagnosticPossibilities: ["A planned repair scope assessment."] } },
    relevantClarificationQuestions: [
      { id: "carpentry_item", question: "Which item needs attention?", answerChips: ["Door or drawer", "Hinge or handle", "Bed or furniture", "Shelf or cabinet"] },
      { id: "carpentry_condition", question: "What is happening?", answerChips: ["Loose fitting", "Broken part", "Misalignment", "Not sure"] },
    ],
    safeBasicChecks: ["Avoid using furniture or fittings that appear unstable or could fall.", "Do not attempt repairs on heavy wall-mounted items without confirming safe support."],
    monitoringGuidance: ["A cosmetic issue that does not affect stability can be planned; stop using any unstable item."],
    professionalServiceConditions: ["Loose wall-mounted fittings, broken furniture joints, or doors/drawers that cannot be used safely."],
    limitationsAndUnsupportedClaims: ["Wall substrate, concealed supports, and load capacity require on-site inspection."],
  },
  water_purifier: {
    recognizedSymptoms: { filter_or_water_taste_issue: { label: "Water taste, flow, or filter concern", nonDiagnosticPossibilities: ["Filter life, inlet supply, or device maintenance may be involved."] }, inspection_requested: { label: "Purifier service requested", nonDiagnosticPossibilities: ["A planned maintenance check."] } },
    relevantClarificationQuestions: [
      { id: "purifier_symptom", question: "What have you noticed?", answerChips: ["Changed taste or odour", "Low water flow", "Indicator or filter alert", "Leakage"] },
      { id: "purifier_timing", question: "When was it last serviced or filter changed?", answerChips: ["Within 6 months", "6–12 months ago", "More than a year", "I don't know"] },
    ],
    safeBasicChecks: ["Check the external water supply and user-facing filter indicator if available.", "If water quality is in doubt, use a known safe alternative water source until the unit is checked."],
    monitoringGuidance: ["A reminder based on the manufacturer's stated filter interval may help when there are no quality or leakage concerns."],
    professionalServiceConditions: ["Persistent flow or taste changes, leakage, or a service/filter alert that requires replacement."],
    limitationsAndUnsupportedClaims: ["Water safety, filter performance, and contaminant removal cannot be verified remotely."],
  },
};

function buildGeneralKb(
  category: ExtractionCategory,
  displayName: string,
  urbanCompanySupported: boolean
): KnowledgeBaseEntry {
  const specific = CATEGORY_GUIDANCE[category];
  return {
    category,
    displayName,
    urbanCompanySupported,
    source: KB_SOURCE,
    lastReviewed: KB_REVIEWED,
    recognizedSymptoms: specific?.recognizedSymptoms ?? {},
    relevantClarificationQuestions: specific?.relevantClarificationQuestions ?? [],
    warningSigns: ["burning_smell", "sparks", "smoke", "fire", "gas_smell", "water_near_electrical", "electric_shock"],
    safeBasicChecks: specific?.safeBasicChecks ?? [
      "Keep the surrounding area clear and avoid opening sealed panels or electrical parts.",
    ],
    monitoringGuidance: specific?.monitoringGuidance ?? [
      "For mild, recent issues with no warning signs, observe briefly before deciding on a booking.",
    ],
    professionalServiceConditions: specific?.professionalServiceConditions ?? [
      "Persistent functional issues, leaks, or recurring faults that do not resolve with basic observation.",
    ],
    alternativeActions: {
      societyOrLandlord:
        "Check with your landlord or building society if the issue involves shared building infrastructure.",
      manufacturerService:
        "If an appliance is under manufacturer warranty, brand-authorized service may be most appropriate.",
    },
    limitationsAndUnsupportedClaims: specific?.limitationsAndUnsupportedClaims ?? [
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
