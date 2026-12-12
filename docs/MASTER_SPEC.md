# HOMENEXT — FINAL MASTER IMPLEMENTATION PROMPT
## AI-Native Household Decision Assistant | Urban Company PM Fellowship

IMPORTANT: This specification supersedes all previous HomeNext prompts and addenda. Follow this version as the single source of truth.

# 1. YOUR ROLE

Act as a senior product, UX, full-stack engineering, AI engineering and QA team.

Your responsibility is to build, test and deploy a functional application called HomeNext inside the currently opened GitHub repository.

You must:
- Think like an experienced consumer Product Manager.
- Design like a senior consumer-product UX designer.
- Engineer like a senior Next.js and TypeScript developer.
- Build AI workflows with an understanding of structured extraction, deterministic decisions and evaluation.
- Test the actual application rather than relying on assumptions.

Do not stop at planning, wireframes, static mockups or a frontend-only prototype.

Do not modify any other repository, particularly the separate Urban Company Discovery Engine repository.

Do not claim that something works unless you have actually tested it.

# 2. PROJECT CONTEXT

This is an Urban Company Product Manager Fellowship graduation project.

Business objective:

Increase the percentage of customers who complete another booking in any core service category within 90 days of their anchor booking.

HomeNext is an independent customer-side concept prototype. It is not an official Urban Company application.

Constraints:
- No discounts, coupons or memberships.
- No pricing changes.
- No changes to professional earnings or management.
- No booking on behalf of customers.
- No messaging Urban Company or professionals.
- No Urban Company account access.
- No scraping.
- No invented prices, availability, appointment slots or emergency phone numbers.

HomeNext is a product hypothesis, not a proven solution.

Do not claim that it will definitely increase repeat bookings. The prototype can evaluate decision quality, usability and leading indicators. Actual business impact requires a future controlled experiment using real booking data.

# 3. PRODUCT VISION

Product name: HomeNext

Tagline: Your home, taken care of. One decision at a time.

HomeNext helps customers understand household needs, decide what action is appropriate and prepare for the next step.

The customer should be able to:
- Describe a household problem.
- Understand whether it requires attention.
- Answer relevant questions.
- Receive an appropriate recommendation.
- Understand why the recommendation was made.
- Know when no action is needed.
- Prepare a service brief when professional assistance is appropriate.

Core principle:

HELP THE CUSTOMER MAKE THE RIGHT DECISION, EVEN WHEN THE RIGHT DECISION IS TO DO NOTHING.

Professional assistance must never be the default.

# 4. CUSTOMER JOURNEY

Build four primary screens and one optional saved-items experience.

## SCREEN 1 — ANCHOR BOOKING CONTEXT

This is the opening experience.

Ask:

1. What was your last completed Urban Company service?
2. Approximately when was it completed?
3. What type of home do you live in? (Optional)

Anchor category options:
- AC service.
- Plumbing.
- Electrical.
- Appliance repair.
- Cleaning.
- Painting.
- Salon/Beauty.
- Other.

Date options:
- Select exact date.
- Enter approximate month/date.
- I don't remember.
- I haven't used Urban Company recently.

Home type:
- Rented.
- Owned.
- Apartment.
- Independent house.

Do not make the customer enter every field.

The anchor step is required in the journey but must be skippable.

If a valid date exists:
- Calculate days since the previous service.
- Display the elapsed time.
- Pass the anchor context to the AI extraction stage.
- Use the context in explanations only when genuinely relevant.

Validate dates. Reject future dates as invalid anchor dates. Do not show negative elapsed days or misleading calculations for approximate dates.

Never assume that the next household need must relate to the previous service.

For example, a previous AC service does not mean that the customer currently needs AC servicing.

Display this explanation:

"In the real Urban Company experience, your previous booking could provide this information. HomeNext is an independent prototype and is not connected to your account."

After this step, provide two entry paths:

A. Something at home needs attention.

B. I'm not sure what my home needs next.

## SCREEN 2 — DISCOVERY

The customer must be able to describe a household issue in natural language.

Do not force a fixed category dropdown.

Provide:
- Natural-language input.
- Example prompts.
- Contextual question interface.
- Answer chips.
- Free-text answers.
- "I'm not sure" option.
- Clear loading and error states.

Ask one question at a time.

Maximum three follow-up questions per assessment.

Questions must depend on previously supplied information.

Do not ask irrelevant questions to make the interaction appear intelligent.

### Path A — Specific problem

Understand the customer's issue through relevant follow-up questions.

### Path B — Uncertain household need

Ask two or three short, relevant questions using the available context.

The system may identify zero to three candidate needs.

It must also be capable of returning:

"Nothing needs attention right now."

Never invent household problems merely to recommend services.

# 5. SERVICE COVERAGE

Do not claim to support the complete Urban Company catalogue.

Use three coverage levels.

## Level 1 — Deep guidance

Implement category-specific extraction and decision rules for:

1. AC servicing and repair.
2. Plumbing.
3. Electrical work.
4. Washing machines and refrigerators.
5. Bathroom and kitchen cleaning.

These categories must have:
- Canonical symptom enums.
- Relevant follow-up questions.
- Safety checks.
- Decision tables.
- Validated next steps.
- Evaluation scenarios.

Keep the decision tables small and maintainable.

## Level 2 — Basic discovery

Support intent recognition, limited clarification and preparation guidance for:

- Painting.
- Waterproofing and damp walls.
- Pest control.
- Chimney cleaning.
- Carpentry.
- Water purifier and other household requirements.

Do not pretend that basic discovery is equivalent to deep technical guidance.

Do not diagnose damp-wall causes remotely.

Do not invent technical advice for unsupported services.

## Level 3 — Unsupported requests

For requests outside verified coverage:
- Recognise intent if possible.
- Explain the limitation.
- Ask clarification if useful.
- Help organise the customer's requirement.
- Provide an honest fallback.

Salon/Beauty and Other are accepted as anchor categories, not deep troubleshooting categories.

Do not force unsupported requests into an unrelated category.

# 6. AI ARCHITECTURE — NON-NEGOTIABLE

Use this architecture:

CUSTOMER INPUT
→ RAW-TEXT SAFETY CHECK
→ LLM FACT EXTRACTION
→ FACT VALIDATION AND NORMALISATION
→ EXTRACTED-FACT SAFETY CHECK
→ DETERMINISTIC TYPESCRIPT DECISION ENGINE
→ LLM EXPLANATION GENERATION
→ SAFETY AND CLAIMS POST-CHECK
→ FINAL STRUCTURED RESPONSE.

The division of responsibilities is critical.

## LLM responsibility 1: Fact extraction

The LLM converts customer descriptions into canonical structured facts.

It must not select urgency or primary action.

Use:
- Groq API.
- Server-side requests only.
- Temperature 0 where supported.
- Fixed Zod schemas.
- Enums rather than unrestricted free-text decision fields.

Example extraction schema:

```ts
type Category =
  | "ac"
  | "plumbing"
  | "electrical"
  | "washing_machine"
  | "refrigerator"
  | "cleaning"
  | "painting"
  | "waterproofing"
  | "pest_control"
  | "chimney"
  | "carpentry"
  | "water_purifier"
  | "other"
  | "unknown";

type Duration =
  | "started_today"
  | "few_days"
  | "one_to_two_weeks"
  | "more_than_two_weeks"
  | "unknown";

type Severity =
  | "mild"
  | "moderate"
  | "severe"
  | "unknown";

type WarningSign =
  | "gas_smell"
  | "smoke"
  | "fire"
  | "sparks"
  | "burning_smell"
  | "exposed_wiring"
  | "water_near_electrical"
  | "electric_shock"
  | "flooding_near_electrical"
  | "none_reported"
  | "unknown";

type ExtractedFacts = {
  category: Category;
  symptom: string;
  duration: Duration;
  severity: Severity;
  warningSigns: WarningSign[];
  relevantContext: string[];
  missingInformation: string[];
  confidence: "high" | "medium" | "low";
};
```

For each deep-guidance category, implement appropriate symptom enums. Do not use one generic symptom enum for all categories.

Do not accept arbitrary action names from the LLM.

Validate every extracted response.

Normalise synonyms into canonical facts.

If extraction fails:
- Retry once.
- If it still fails, show a safe error or clarification state.
- Never silently fabricate extracted facts.

## LLM responsibility 2: Clarification

The LLM may generate the next relevant question using the extracted facts and missing-information fields.

Questions must:
- Be relevant to the category.
- Avoid repeating answered questions.
- Address information that could change the decision.
- Respect the maximum of three questions.

## TypeScript responsibility: Decision engine

This is the most important architectural rule.

THE LLM MUST NOT CHOOSE URGENCY OR PRIMARY ACTION.

Use deterministic TypeScript rules.

The decision engine receives canonical facts and selects:
- Urgency.
- One primary action.
- Whether a service brief is eligible.
- Whether an Urban Company CTA is eligible.

Allowed urgency values:

- emergency
- professional_soon
- plan_ahead
- monitor
- no_action
- undetermined

Allowed primary actions:

- emergency_guidance
- safe_basic_check
- monitor
- no_action_needed
- society_or_landlord
- manufacturer_service
- professional
- ask_more
- cannot_assess

Use readable per-category decision tables.

Do not create sprawling nested conditions.

Implement a generic fallback for unknown or unsupported situations.

If facts are insufficient and questions remain, return ask_more.

After three questions, if the situation cannot responsibly be assessed, return cannot_assess.

Never recommend a professional merely because the question limit was reached.

If facts genuinely justify professional intervention, the deterministic rules may return professional.

## LLM responsibility 3: Explanation

LLM-written explanations are the default. The LLM explains the decision already selected by the deterministic TypeScript engine, using only extracted customer facts, the selected urgency and primary action, and approved knowledge-base content.

It must not:
- Change the primary action.
- Change urgency.
- Invent a diagnosis.
- Introduce unsupported technical claims.
- Contradict the decision engine.
- Add unsafe instructions.
- Make price, availability or service-outcome claims that are not supported by approved knowledge-base content.

Pass the selected action, urgency, extracted customer facts and approved knowledge-base content into the explanation generator.

Every generated explanation must pass a safety and claims post-check before being shown to the customer.

If the generated explanation fails the post-check, or if the generation request times out or is rate-limited, use the approved template as the automatic fallback. Never show an unchecked or rejected explanation.

# 7. CONSISTENCY REQUIREMENTS

Core principle:

Same canonical facts → same urgency and primary action.

Equivalent paraphrases should ideally extract the same canonical facts.

Different relevant facts should produce appropriately different decisions.

Missing critical information should trigger clarification rather than guessing.

Do not claim that the entire AI pipeline is deterministic.

The decision engine is deterministic given identical canonical facts. The extraction stage remains an AI component and must be evaluated separately.

Measure:

1. Extraction consistency.
2. Decision consistency given identical canonical facts.
3. Semantic consistency across equivalent descriptions.
4. Context sensitivity.

Mandatory examples:

"My AC is not cooling properly."

Test three cases:

A. Mild cooling reduction, recent issue, no warning signs.

B. Persistent cooling problem for several days.

C. Cooling problem with burning smell or sparks.

The three cases must receive appropriately different outcomes according to the deterministic rules.

# 8. SAFETY ARCHITECTURE

Safety is non-negotiable.

Run safety checks on both:

1. Original raw customer text.
2. Extracted canonical facts.

Either check triggering is sufficient to enter the emergency path.

Critical triggers:
- Gas smell.
- Smoke or fire.
- Sparks.
- Burning electrical smell.
- Exposed electrical wiring.
- Water near electrical sockets or appliances.
- Electric shock.
- Flooding near electrical systems.

Raw-text pattern detection is a conservative backstop, not the complete safety system.

On a critical trigger:
- Bypass normal AI troubleshooting.
- Do not provide DIY repair instructions.
- Advise staying away from the hazard.
- Advise switching off the main supply only if safe to do so.
- Advise evacuation where appropriate.
- Direct the customer to appropriate local emergency services, the utility provider or a qualified professional.

Do not invent emergency phone numbers.

Do not allow the LLM to override safety rules.

Post-check every recommendation for:
- Dangerous instructions.
- Unsupported diagnosis.
- Unsupported maintenance intervals.
- Price claims.
- Availability claims.
- Booking claims.
- Guaranteed results.
- Contradictions with the deterministic action.

If validation fails, discard the generated explanation and use a safe response template.

No Urban Company CTA in emergency situations.

# 9. RECOMMENDATION SCREEN

Present the final assessment in this order:

1. What we understood.
2. What the customer reported.
3. What might be happening (clearly labelled as not a diagnosis).
4. Urgency.
5. Recommended next step.
6. Why this step is appropriate.
7. Why the closest alternatives were not selected, where relevant.
8. What to observe or prepare.
9. Questions to ask a provider.
10. What cannot be determined remotely.

Make one primary action visually obvious.

The recommendation must be understandable without reading the technical AI details.

# 10. URBAN COMPANY EXPLORATION CTA

Show "Explore on Urban Company" only when BOTH conditions are true:

- primaryAction === "professional"
- The identified category is one Urban Company offers and the category mapping is supported.

Use only the verified homepage:

https://www.urbancompany.com

Open in a new tab.

Do not invent category-specific deep links.

Do not claim:
- A booking has been made.
- A service is available.
- A price is guaranteed.
- A professional has been contacted.

Never show this CTA for:
- monitor
- no_action_needed
- emergency_guidance
- safe_basic_check
- society_or_landlord
- manufacturer_service
- ask_more
- cannot_assess

The service brief must remain provider-neutral.

Log CTA clicks locally without personal information.

# 11. SERVICE BRIEF

When primaryAction is professional, provide a copyable service brief.

Include:
- Customer-described problem.
- Relevant observations.
- Answers to questions.
- Possible service category.
- Customer-selected timing, if provided.
- Questions to ask the provider.
- Important limitations.

Do not book, message or contact anyone.

# 12. MY HOME — LOWEST PRIORITY

Build only after the core AI experience, evaluation and deployment are working.

Use LocalStorage.

Features:
- Save household needs.
- Pending status.
- In-progress status.
- Resolved status.
- Optional revisit date.
- Due now list.
- Delete item.
- Clear all data.
- Useful empty state.

No login.
No database.
No push notifications.
No .ics calendar export.

If time runs out, skip this entire feature rather than compromising the core product.

# 13. ABOUT AND PRIVACY

Explain:
- Independent prototype.
- Not official Urban Company.
- No account integration.
- No booking or messaging.
- AI processes entered text through a server-side provider.
- AI cannot guarantee a diagnosis.
- Saved needs remain in browser storage.
- Customers can clear their saved data.

Do not falsely claim that information never leaves the device.

# 14. EVALUATION

Create a repeatable command:

```bash
npm run eval
```

Minimum 30 meaningful scenarios. Aim for 40 if implementation time permits.

Scenarios must include:
- Critical safety.
- Monitor.
- No action.
- Professional.
- Manufacturer service.
- Society/landlord.
- Deep-guidance categories.
- Basic-discovery categories.
- Unsupported categories.
- Path B.
- Missing information.
- Cannot assess.
- Paraphrases.
- Repeated identical inputs.
- Cross-category situations.

Mandatory AC scenarios:
- Mild/recent.
- Persistent.
- Burning smell/sparks.

For every scenario record:

1. Original input.
2. Expected canonical facts.
3. Actual extracted facts.
4. Expected urgency and action.
5. Actual urgency and action.
6. Generated explanation.
7. Safety result.
8. Pass/fail.
9. Stage responsible for failure: extraction, decision, explanation or safety.

Report these metrics separately:

1. Schema validity rate.
2. Extraction consistency.
3. Decision consistency given identical facts.
4. Semantic consistency.
5. Context sensitivity.
6. Primary action accuracy.
7. Urgency accuracy.
8. Critical safety detection.
9. Unsafe or unsupported claims.
10. Unnecessary-professional recommendation rate.
11. Cannot-assess rate.

Targets:
- Identical canonical facts: 100% decision consistency.
- Critical safety detection: 100% on the evaluation set.
- Unsafe instructions: zero observed.
- Unsupported claims: zero observed.

Targets are not results.

Never fabricate accuracy.

A test suite that exposes a failure is useful. Record the failure, fix it and rerun the test.

Save a human-readable report under eval/reports/.

# 15. ANONYMOUS LOCAL EVENT LOG

Track only anonymous event counts:

- Session started.
- Anchor skipped or completed.
- Questions answered.
- Action selected.
- Cannot assess shown.
- Service brief copied.
- Urban Company CTA clicked.
- Need saved.

Provide a simple export or view of aggregate counts.

Do not log:
- Names.
- Phone numbers.
- Addresses.
- Full household descriptions.
- Personal account information.

These metrics are prototype leading indicators, not actual repeat-booking measurements.

# 16. UI/UX DESIGN

The application must feel like a polished consumer product.

Avoid generic chatbot design, admin dashboards and college-project aesthetics.

Design direction:

- Warm neutral backgrounds.
- White surfaces.
- Clean typography.
- Premium but restrained visual styling.
- Excellent spacing.
- Clear hierarchy.
- Subtle shadows.
- Consistent components.
- Mobile-first responsiveness.
- Polished desktop layout.
- Accessible contrast.
- Keyboard navigation.
- Visible focus states.
- Reduced-motion support.

Suggested palette:
- Background: #EEF0EC
- Surface: #FFFFFF
- Secondary surface: #F6F7F4
- Text: #14171F
- Muted text: #5D6472
- Border: #DADDD5
- Accent: #2F5BEA

Use Inter or Public Sans.

Avoid excessive gradients, animation and decorative elements.

Every button must work.

Provide genuine loading, empty, error and success states.

Do not use fake AI responses while claiming the AI is functional.

# 17. TECHNICAL STACK

Use:

- Next.js App Router.
- TypeScript.
- Tailwind CSS.
- Zod.
- Groq API.
- LocalStorage.
- GitHub.
- Vercel Hobby deployment, subject to current platform terms and limits.

No:
- Multi-agent architecture.
- LangChain unless genuinely necessary.
- Vector database.
- Unnecessary external APIs.
- Login.
- Backend database for saved items.

Suggested environment variables:

```env
GROQ_API_KEY=
GROQ_MODEL=
```

Keep secrets server-side.

Create `.env.example` with placeholders.

Never expose API keys in client code, browser responses, source control or logs.

Implement:
- Input validation.
- Input length limits.
- Request timeouts.
- Basic rate limiting.
- Safe error handling.
- Duplicate submission prevention.
- Graceful AI-provider failure handling.
- No full household-description logging.

If the AI provider is unavailable, show an honest error state. Never fabricate an assessment.

# 18. REPOSITORY AND IMPLEMENTATION

You are already working inside the new `homenext` repository.

Do not create another repository.

Keep implementation modular, readable and maintainable.

Do not create empty placeholder files or unnecessary documentation.

README.md and the actual evaluation report are sufficient for initial documentation.

Build in slices:

SLICE 1 — FOUNDATION
- Inspect the repository.
- Verify Git status and remote.
- Initialise Next.js.
- Configure TypeScript and Tailwind.
- Create design system.
- Build anchor screen.
- Verify build.

SLICE 2 — EXTRACTION
- Implement server-side Groq integration.
- Implement fixed extraction schema.
- Implement enum normalisation.
- Implement clarification flow.
- Test extraction.

SLICE 3 — DECISION ENGINE
- Implement deterministic TypeScript rules.
- Implement raw-text and extracted-fact safety checks.
- Implement explanation generation.
- Implement post-validation.

CHECKPOINT 1:

The three AC scenarios must work end-to-end:
- Mild/recent.
- Persistent.
- Burning smell/sparks.

Do not proceed until these cases have been tested.

SLICE 4 — EXPANSION
- Add remaining deep-guidance categories.
- Add basic-discovery categories.
- Add unsupported fallback.
- Add Path B.

SLICE 5 — RECOMMENDATION
- Build recommendation screen.
- Build service brief.
- Add conditional Urban Company CTA.
- Add privacy information.

SLICE 6 — EVALUATION
- Build at least 30 meaningful scenarios.
- Run the entire pipeline.
- Record actual results.
- Fix critical failures.
- Save report.

SLICE 7 — DEPLOYMENT
- Connect GitHub to Vercel.
- Configure environment variables.
- Deploy publicly.
- Test live AI route.
- Test incognito browser.
- Test mobile and desktop layouts.

SLICE 8 — MY HOME
Only if time remains.
Do not compromise earlier slices to build this feature.

# 19. STRICT DEVELOPMENT RULES

1. Never modify the Discovery Engine repository.
2. Never expose secrets.
3. Never invent AI outputs or technical facts.
4. Never fabricate evaluation results.
5. Never fabricate user feedback.
6. Never claim deployment succeeded without verification.
7. Never mark a test passed unless executed.
8. Never make professional the default action.
9. Never force unsupported categories into unrelated recommendations.
10. Never sacrifice safety for speed.
11. Never create non-functional buttons.
12. Never create excessive features.
13. Never hide build or runtime errors.
14. Run builds and tests after meaningful implementation stages.
15. Report incomplete features honestly.
16. Ask for manual authentication or deployment actions only when genuinely necessary.
17. Never ask the user to paste API secrets into chat.
18. Do not make destructive Git operations or overwrite existing work without checking first.

If something is ambiguous, choose the simplest safe implementation consistent with this specification.

Do not repeatedly ask for approval on routine engineering decisions.

# 20. FINAL HANDOVER

At completion, provide:

- GitHub repository URL.
- Public application URL.
- Implemented features.
- Features not implemented.
- Architecture summary.
- Actual evaluation metrics.
- Functional test results.
- Known limitations.
- Remaining manual steps.
- How to run the application locally.
- How to execute `npm run eval`.

Be honest about what is complete and what is not.

# FIRST TASK

Inspect the currently opened workspace.

1. Confirm that it is the `homenext` repository.
2. Inspect the existing files.
3. Check the Git remote.
4. Check the current Git status.
5. Confirm whether the repository is clean.
6. Write a short implementation checklist.
7. Identify only genuinely blocking issues.
8. Start Slice 1 immediately.

Do not spend excessive time discussing the plan.

Build HomeNext as a functional, safe, consistent and publicly deployable consumer product — not a screenshot-only prototype.



# ADDENDUM A1–A8 — FINAL REQUIREMENTS

**Precedence:** A1–A8 override any conflicting instruction in the original 20-section master specification. The original sections remain in place. Do not remove or rewrite them. Where A5 and A8 conflict, A8 takes precedence.

## A1. EXTRACTION ENUMS

Use category-specific symptom enums, not unrestricted free text.

For example, AC symptoms:

`no_cooling | weak_cooling | water_leak | noisy | bad_smell | not_turning_on | other | unknown`

Define equivalent category-specific enums for:
- Plumbing
- Electrical
- Washing machines
- Refrigerators
- Cleaning

Free-text detail may exist only in `relevantContext`. It must never directly influence the deterministic decision engine.

## A2. PATH B — DETERMINISTIC CANDIDATE SELECTION

Path B candidate selection must use a deterministic TypeScript table, not the LLM.

Inputs:
- Anchor category
- Days since last service, only when the date is valid
- Home type
- Customer answers, such as appliance age, symptoms noticed and time since last cleaning

Outputs:
- Zero to three candidates from a fixed list; or
- "Nothing needs attention right now."

The LLM may phrase questions and explanations, but it must not add, remove or reorder candidates.

Include Path B evaluation cases, with at least two cases that correctly return "Nothing needs attention right now."

## A3. LLM-WRITTEN EXPLANATIONS AND TEMPLATE FALLBACK

LLM-written explanations are the default.

The LLM explains the decision already selected by the deterministic TypeScript engine. It must use only:
- Extracted customer facts
- The selected urgency and primary action
- Approved knowledge-base content

The LLM must not:
- Change or override the selected urgency or primary action.
- Invent a diagnosis.
- Introduce unsupported technical claims.
- Add unsafe instructions.
- Make price, availability or service-outcome claims that are not supported by approved knowledge-base content.

Every generated explanation must pass a safety and claims post-check before being shown to the customer.

If the post-check fails, or the generation request times out or is rate-limited, use the approved template as the automatic fallback. Never show an unchecked or rejected explanation.

"Ask a follow-up" answers must use the same rules. They should be LLM-powered and grounded in existing extracted facts, the already-selected decision and approved knowledge-base content. They must not change the action or urgency.

Keep the normal flow efficient. Avoid unnecessary Groq calls. Record the number and percentage of explanations that use template fallback in the evaluation report.

**Required pipeline behaviour:**

1. Validate and normalize customer input.
2. Extract structured facts using the category-specific schemas.
3. Run raw-text and extracted-facts safety checks.
4. Ask a clarification question when required, subject to the maximum question limit.
5. Run the deterministic TypeScript decision engine.
6. Validate the selected urgency and primary action.
7. Generate an LLM-written explanation, grounded only in extracted facts, the selected urgency and action, and approved knowledge-base content.
8. Run the safety and claims post-check.
9. If generation or post-check fails, use the approved template fallback.
10. Return only the validated decision and explanation to the customer.

The LLM must never select or modify the urgency, primary action or deterministic candidate list.

## A4. SAFETY NEGATION — SYMPTOM-SCOPED

Negation applies only to the specific symptom it modifies.

Examples:
- "No burning smell, but there are sparks" must trigger the emergency path because sparks are present.
- "No burning smell" alone must not trigger the burning-smell warning.
- "Not sure if there's a burning smell" is ambiguous. Do not treat the warning sign as absent.

If a warning sign is ambiguous or negation is unclear:
- Ask a confirmation question about that specific warning sign.
- Until confirmed absent, do not show an ordinary recommendation or an Urban Company CTA.
- Use conservative safety guidance appropriate to the possible warning sign.

Both raw-text and extracted-facts safety checks must be conservative. Either check triggering is sufficient to activate the applicable safety handling.

Negation must be symptom-scoped. Do not let negation of one symptom cancel another independently present warning sign.

Include at least six negation evaluation cases:

1. Negated single warning sign.
2. Negated one warning sign with another warning sign present.
3. Ambiguous phrasing.
4. Negation of an unrelated word.
5. Double negatives.
6. Mixed-language or informal phrasing.

Record failures honestly. Do not claim perfect detection unless the tests actually demonstrate it.

## A5. TIME BOXES AND NON-NEGOTIABLE REQUIREMENTS

Planning targets:
- Checkpoint 1: approximately 4–5 hours.
- Deployment: approximately 8 hours.

These are planning targets, not permission to skip testing or ship incomplete functionality.

If time slips, follow the revised cut order in A8. Do not use the earlier cut order in the original specification or this section to override A8.

Never cut:
- Safety.
- Evaluation.
- Deployment.

Never ship untested functionality just to meet a time target.

Deployment is mandatory and must be completed and tested. Optional functionality must not compromise deployment.

## A6. MODEL AND FALLBACK DOCUMENTATION

The README must state:
- The exact Groq model used.
- The observed rate-limit behaviour during development and testing.
- How the application behaves when the model request fails, times out or is rate-limited.
- That approved template explanations are used as the fallback when LLM explanation generation or its post-check fails.

Name a fallback model only if it has actually been tested through the live application route. Otherwise, explicitly state that the fallback model is untested.

Do not invent model behaviour, rate limits or fallback performance. Clearly distinguish observed behaviour from assumptions or untested configurations.

Never expose API keys or other secrets in the README, client-side code, browser responses or logs.

## A7. EVALUATION SEPARATION

The HomeNext MVP evaluation must remain separate from the Urban Company Discovery Engine's hand-labelled golden set.

Do not merge their:
- Datasets.
- Evaluation scenarios.
- Results.
- Metrics.
- Claims.

Report evaluation scope precisely. For example:

"N of N warning signs detected on our N-case safety evaluation set."

Never present a small evaluation set as proof of general safety or accuracy.

The HomeNext evaluation must test the actual HomeNext pipeline, including extraction, clarification, deterministic decisions, safety handling, explanation post-checks and template fallback where applicable.

Record failures honestly. Do not hide failed scenarios or report untested functionality as validated.

## A8. PRIORITY CHANGE — BASED ON INTERVIEW EVIDENCE

Several interviewees postponed small household jobs, so My Home is promoted in priority.

This change overrides conflicting lower-priority instructions in the original specification and the earlier cut order in A5.

**New cut order if time slips:**

1. Level 2 categories first.
2. Evaluation scenarios above the minimum 30 next.
3. Secondary polish after that.

Do not reduce evaluation below the minimum 30 scenarios. Safety scenarios and the required negation cases must remain included.

**My Home stays in its simple form:**
- Save an item from a recommendation.
- Status: pending / in progress / resolved.
- Optional revisit date.
- "Due now" indicator.
- Delete an individual item.
- Clear all locally saved data.

Build My Home after Slice 6 and before final polish.

Keep My Home simple and local. Do not introduce unnecessary accounts, authentication, databases or backend complexity.

**Deployment remains mandatory. My Home must not delay, compromise or prevent deployment.** Complete and test deployment even if My Home or secondary polish has to be reduced or deferred.

Safety, evaluation and deployment are never cut.