# HomeNext — AI Evidence Log

**Purpose:** Submission evidence for the HomeNext customer-side household decision assistant prototype.  
**Repository:** `Omi2456/homenext`  
**Branch:** `feat/proactive-90-day-lifecycle`  
**Evidence updated:** 13 December 2026  
**Important:** This log separates implementation evidence, offline test evidence, live integration evidence and items that remain unverified. Do not present the offline suites as end-to-end AI accuracy.

## 1. Product hypothesis

HomeNext explores whether a customer-side household decision assistant can help a customer identify a relevant next household action after an anchor service, including the valid outcome of taking no action. The business hypothesis is that better-timed, more relevant household guidance may support repeat service consideration. This prototype does not establish an increase in 90-day repeat bookings; that requires a controlled experiment using real booking data.

## 2. AI-native architecture

The implemented architecture is intentionally a constrained AI workflow rather than an autonomous agent:

1. Customer input and optional anchor context.
2. Raw-text safety screening before model use.
3. Server-side Groq structured fact extraction.
4. Zod schema validation and normalization into typed facts.
5. Safety screening on extracted facts as well as raw text.
6. Deterministic TypeScript decision engine selects urgency and primary action.
7. Groq explanation generation grounded in extracted facts, selected decision and approved knowledge-base content.
8. Explanation post-check for unsafe instructions, unsupported diagnosis, price/availability/booking claims and decision contradictions.
9. Approved template fallback when generation is unavailable, times out, is rate-limited, returns invalid output or fails the post-check.
10. Structured response to the customer.

**Responsibility boundary:** The model extracts facts and explains a decision. It does not choose urgency, primary action, or deterministic Path B candidates. Safety overrides normal guidance.

**Stack:** Next.js App Router, TypeScript, Tailwind CSS, Zod, Groq Chat Completions API, localStorage. Configured model: `openai/gpt-oss-20b`. API key is server-side only.

## 3. Implemented product surface

**Category coverage:** HomeNext is not an AC-only product. Its extraction taxonomy covers AC, plumbing, electrical, washing machines, refrigerators, cleaning, painting, waterproofing, pest control, chimney, carpentry and water purifiers, plus a conservative unsupported/other path. Decision logic includes dedicated AC, plumbing and electrical rules, category-aware rules for washing machines, refrigerators, cleaning and basic household maintenance, and a conservative fallback for unsupported cases. The depth of guidance is not identical across categories; the UI and explanation must not imply that every category has the same level of validated troubleshooting.

**Visual direction:** The interface uses a clean, white-surface and neutral-background layout with a restrained green primary accent inspired by Urban Company’s visual language. This is a design reference only, not an official Urban Company product or brand affiliation.

- Anchor context: previous service category, exact/approximate/unknown date choices, optional home ownership and home type, date validation, and independent-prototype disclaimer.
- Path A: natural-language issue description, examples, clarification flow, free-text/chip answers, loading/error/retry handling.
- Path B: deterministic check-in, up to three customer-selected areas, per-area AI fact extraction and deterministic decisions, plus explicit no-current-need outcomes. Multi-area live integration remains unverified.
- Decision and recommendation: deterministic urgency/action, explanatory output, safety handling, approved knowledge-base guidance and limitations.
- Safety: raw-text and extracted-fact checks, emergency bypass, ambiguous-warning confirmation, and no ordinary recommendation/Urban Company CTA during safety handling.
- Provider exploration: conditional Urban Company homepage CTA only when decision eligibility permits; no booking or contact is performed.
- Service brief: provider-neutral, copyable customer brief when eligible.
- My Home: browser-local saved needs, pending/in-progress/resolved status, optional revisit date, due indicator, transparent counts for tracked/to-do/in-progress/due items (no arbitrary health score), delete and clear-all.
- About & Privacy: prototype and data-use limitations.

## 3A. Proactive post-service lifecycle experience (feature branch)

The feature branch adds a deterministic post-service pulse to the anchor screen. For a known service category and a date that can be converted to elapsed days, it displays a lifecycle stage:
- Days 0–30: settle-in check-in.
- Days 31–60: preventive pulse.
- Days 61–90: 90-day momentum.
- Day 91 onward: reconnect, explicitly outside the first 90-day window.

The pulse contains optional, observational cross-category prompts. It does not assert that maintenance is due, infer a fault from the prior booking, recommend a paid service automatically, or claim an increase in repeat bookings. Exact dates and approximate weeks are supported; unknown dates and approximate month/year dates do not receive false-precision day counts.

Three illustrative one-click scenarios are available: day-68 AC follow-up, day-42 kitchen check, and an electrical burning-smell safety scenario. The scenarios populate a previous-service date and a customer description and enter the existing assessment flow. They are synthetic demo fixtures, not real customer data. The UI also makes clear that HomeNext is independent and is not connected to a customer's Urban Company account.

The Home Health Score and cost-of-delay price estimates were deliberately not implemented: no defensible scoring model or validated repair-cost evidence is available.

## 3B. Clarification reliability improvements

The extraction normalization now maps clarification prompts to semantic slots (duration, severity, warning signs, symptom, other). It suppresses repeated duration/severity/warning-sign questions even when wording differs, and suppresses a question when the corresponding structured fact is already known. For AC weak-cooling severity, the choices distinguish slightly reduced cooling, noticeably reduced cooling, and barely cooling; they do not offer a generic "not working at all" choice.

## 4. Validation evidence actually observed

The following results were run by the project owner locally on the feature branch after pulling commit `99b6ed3`:

| Check | Observed result | Scope |
|---|---:|---|
| `git pull --ff-only` | Fast-forward succeeded | Latest branch revision pulled |
| `npm run typecheck` | Passed | TypeScript static type check |
| Safety evaluation | **39/39 passed** | Offline safety regression cases |
| Decision evaluation | **31/31 passed** | Offline deterministic decision cases using fixed canonical facts |
| Decision repeatability | Passed | Same canonical inputs produced same decisions in the runner |
| `npm run build` | Passed | Next.js production build and static generation |

Node emitted an experimental type-stripping warning and a module-type warning during evaluation. They did not cause either suite or the build to fail.

### What these numbers do and do not mean

- 39/39 means all 39 included safety regression cases passed. It is not proof of general safety.
- 31/31 means all 31 included deterministic decision cases passed for their supplied canonical facts. It does not measure whether Groq extracts those facts correctly from real customer language.
- Repeatability is measured for the deterministic decision engine, not for the complete AI pipeline.
- The decision suite explicitly records that it does not measure live Groq extraction, end-to-end clarification quality, or live LLM explanation quality.
- A successful production build proves the application compiles; it does not prove live API credentials, deployment, browser flows or mobile usability.

## 5. AI evaluation status and known evidence gaps

| Evaluation dimension | Evidence status |
|---|---|
| Safety regression | Offline suite executed: 39/39 passed |
| Deterministic decision accuracy on fixed facts | Offline suite previously executed: 31/31 passed; expanded category cases added and require a fresh run |
| Decision repeatability on identical canonical facts | Executed: passed |
| Live extraction schema validity | Not yet measured as a representative evaluation set |
| Extraction consistency across paraphrases | Not yet measured |
| Semantic consistency across paraphrases | Not yet measured |
| Context sensitivity across anchor/home context | Partially represented in decision cases; not a full AI pipeline metric |
| Path B category selection and no-action | Eight deterministic routing and anchor-context checks are defined; fresh execution in CI is pending |
| Multi-candidate Path B output (0–3 needs) | Multi-area flow implemented in code; live Groq extraction and independent result quality not yet validated |
| LLM explanation quality and groundedness | Not yet measured as a representative evaluation set |
| Explanation post-check and fallback rate | Code path exists; aggregate evaluation rate not yet measured |
| Follow-up answer groundedness | Not yet measured end-to-end |
| Mocked end-to-end pipeline | Six mocked-provider regression scenarios are defined for extraction, decisioning, explanation post-check/fallback, ambiguous safety, rate-limit fallback and emergency bypass; execution in CI pending |
| Full live end-to-end pipeline | Not yet evidenced by an executed live-provider integration test |
| Public deployment and incognito test | Not yet completed |
| Responsive visual QA on deployed build | Not yet completed |

## 6. Path B scope and limitation to disclose

Path B exposes 12 household areas and lets the customer select up to three in one answer. When the anchor category is one of the explicitly mapped categories, the prompt also offers a customer-confirmed shortcut to check that same area and displays available elapsed-time and home-type context. Anchor history is context only; it is never treated as proof of a current need. It then asks for a short description and runs a separate Groq extraction plus deterministic decision for each selected area. Results are ordered by deterministic urgency; the LLM cannot add categories or choose actions. If extraction does not return the selected category, the system falls back to unknown facts for that area rather than silently changing the category. The primary result receives the grounded AI explanation; secondary results are shown as action and urgency only to limit model calls. This multi-area path is implemented but not yet live-tested end to end. A selected area is not evidence of a fault, and the system may return cannot-assess when the description is insufficient.

## 7. Provider and privacy behaviour

- Groq requests are made server-side; the key must not be exposed in client code or logs.
- The application does not connect to Urban Company accounts, book services, message providers, scrape sites or claim prices/availability.
- My Home data is stored in browser localStorage and can be cleared by the customer.
- The optional local event counters are not business outcome data and should not be represented as actual repeat-booking measurements.
- No user household descriptions should be written to analytics logs.

## 8. Manual validation still required before submission

Record date, browser/device and actual result for each test; do not mark pass without running it.

- [ ] Path A: AC mild/recent case; inspect extracted facts, clarification and recommendation.
- [ ] Path A: persistent AC case; confirm deterministic action changes appropriately.
- [ ] Path A: AC with burning smell/sparks; confirm emergency bypass and no UC CTA.
- [ ] Negation: “No burning smell, but there are sparks.”
- [ ] Ambiguity: “Not sure if there is a burning smell.”
- [ ] Path B: no concerns; verify no-action result.
- [ ] Path B: select a category and a concern; verify category remains locked and no invented duration/severity.
- [ ] Explanation: confirm source is LLM when available, otherwise approved template fallback; inspect post-check status.
- [ ] Provider unavailable/rate-limited: confirm honest error or approved fallback, never fabricated AI output.
- [ ] Service brief and conditional UC CTA.
- [ ] My Home save, status update, revisit date, due indicator, delete and clear-all.
- [ ] About & Privacy wording.
- [ ] Desktop and mobile layout; keyboard/focus states.
- [ ] Deployed preview, live Groq route, private/incognito session.

## 8A. Feature-branch verification (13 December 2026)

On the feature branch, a clean Vercel sandbox checkout ran:
- `npm run typecheck`: passed after removal of an unsupported local analytics event.
- `npm run eval`: passed — safety 43/43, deterministic decisions 38/38 with repeatability passed, Path B 8 deterministic routing checks, mocked pipeline 6/6, and new lifecycle/clarification regression checks passed.
- `npm run build`: passed; Next.js production compilation and static generation completed.

These are code-level/offline checks. They do not prove live Groq credentials, live model availability, or browser-level end-to-end flows.

## 9. Submission-safe claims

You may say:

- “HomeNext uses a constrained AI workflow: Groq extracts structured facts and generates grounded explanations, while deterministic TypeScript rules select urgency and the next action.”
- “Safety checks run before and after extraction; emergency and ambiguous cases take precedence over ordinary recommendations.”
- “The earlier offline run passed 39/39 safety cases and 31/31 deterministic decision cases. The expanded 38-case decision suite and 7 deterministic Path B routing checks still require a fresh run.”
- “The model is not allowed to select the final action or invent Path B candidates.”
- “The prototype supports a no-action outcome and does not push a service booking when no current need is reported.”

Do not say:

- “The AI is 100% accurate/safe.”
- “The entire AI pipeline passed 70/70 end-to-end tests.”
- “Path B accurately identifies up to three real household needs” until the multi-area live flow is evaluated.
- “The product increases repeat bookings” without a controlled impact experiment.
- “The MVP is deployed/live” until a public preview and live API flow have been tested.

## 10. Next actions in order

1. Run the current expanded decision suite (38 cases) and Path B suite (7 routing checks); fix any failures.
2. Live-test Path B with two and three selected areas, including mismatched category extraction and an insufficient-detail case.
3. Live-test Path A across AC, plumbing, washing machine and refrigerator, plus safety/negation cases.
4. Deploy a preview from `fix/path-b-no-action-and-safety`, configure `GROQ_API_KEY` privately in Vercel, and run the manual smoke tests.
5. Update this log with actual results only.


## 3C. Household continuity hub (feature branch)

The isolated branch `feat/household-continuity-hub` adds a customer-facing continuity layer while preserving the existing assessment flow and design system:
- A home-screen hub with add-task, organise-tasks and explicit no-action choices.
- A simple 90-day journey indicator using the existing elapsed-day context only when known.
- Household task capture with category, optional note and 7/15/30-day or later revisit preference.
- Revisit dates are surfaced in-app when the customer returns; no push notification, background reminder, SMS or email is claimed.
- Open and due-to-revisit counts, linked to the existing browser-local My Home list.
- A copyable provider-neutral service brief based only on the customer's saved task details, plus a generic Urban Company homepage link for customer-led exploration. No category-specific deep link, diagnosis, availability, price or booking is claimed.
- "Everything is fine" remains a valid no-task/no-service outcome.

**Validation observed for code commit `61caef16`:** GitHub Actions PR run `49080815458` and push run `49080820199` both completed successfully, including dependency installation, TypeScript typecheck, offline evaluation suites and production build. Vercel preview deployment `dpl_75WWvd7BQRBGYBxejjKRyexm7ycn` reached READY and returned HTTP 200. The later code change adding the optional generic Urban Company homepage link and local click/copy event tracking, plus subsequent documentation commits, still require a fresh CI/deployment pass. Browser interaction QA and live Groq verification remain outstanding. The UI is not evidence of a repeat-booking lift. See `docs/HOUSEHOLD_CONTINUITY_HUB.md` for manual QA and limitations.


## 3D. Service follow-through and 30-day planner
- Added an optional self-reported previous-service outcome check-in: resolved, partially resolved, or still needs help.
- Resolved creates no automatic task; the customer can optionally add another genuine household need.
- Partial/unresolved allows a customer-authored follow-up note to be saved to My Home.
- Added a 30-day planner that assigns existing open My Home tasks to Week 1–4 or leaves them unscheduled. It does not create maintenance recommendations.
- Added local aggregate event counters for follow-through and planner interactions.
- Limitations: self-reported only; no provider-performance verification, scheduled reminders, server sync or evidence of repeat-booking lift.
