# HomeNext

**Your home, taken care of. One decision at a time.**

HomeNext is an independent customer-side household decision assistant prototype built for a product fellowship project. It helps a customer describe a household concern, answer relevant questions, understand a deterministic next-step recommendation, and optionally save a follow-up item locally.

HomeNext is not an official Urban Company product and is not connected to Urban Company accounts.

## Product boundaries

- No account access, booking, messaging, scraping, discounts, or price/availability claims.
- A recommendation may be to take no action.
- The TypeScript decision engine owns the action and urgency. The language model may explain a selected decision but cannot change it.
- Safety checks take precedence over ordinary guidance. Ambiguous warning signs pause normal recommendations.
- Guidance is informational, not a remote diagnosis. For immediate danger, move to safety and contact local emergency services or the relevant utility provider.
- My Home is optional and stores saved items in this browser's local storage. It does not send notifications or create appointments.
- The 90-day journey offers Day 7, 30, 60 and 90 in-app check-ins, a progress timeline, and an optional self-reported repeat-service completion record. This is a retention mechanism and prototype leading indicator, not verified Urban Company repeat-booking data.


## 90-day retention hypothesis and measurement

HomeNext is designed to support the business objective of increasing the share of customers who complete another core-category service within 90 days of an anchor booking. The product mechanism is a lightweight follow-up journey: customers can save a genuine household need in My Home, set a revisit date, and complete Day 7, Day 30, Day 60 and Day 90 check-ins. The journey encourages timely reconsideration of needs without discounts, memberships, price changes or automatic bookings.

The prototype stores the anchor date, check-in completion and an optional self-reported repeat-service date/category locally in the browser. It can therefore demonstrate the intended journey and collect a self-reported proxy. It cannot verify that a repeat booking occurred, attribute a booking to HomeNext, or calculate the actual business KPI. Actual impact must be measured using server-side/first-party booking events in a controlled experiment. The experiment should randomize eligible customers after a completed anchor booking, compare treatment and control, and measure: repeat-booking rate = customers with at least one completed core-category booking within 90 days / eligible customers with a full 90-day observation window. Report absolute percentage-point lift, relative lift, confidence intervals, and guardrails such as cancellations, complaints and unnecessary bookings. Exclude customers who have not yet completed the full observation window from the primary denominator.

## Technology

- Next.js App Router, React, TypeScript and Tailwind CSS.
- Zod validation for structured extraction.
- Groq Chat Completions API for extraction and explanation.
- Default model: `openai/gpt-oss-20b`. Set `GROQ_MODEL` only when intentionally changing the model.
- The Groq key is read server-side from `GROQ_API_KEY`; never expose it in client code or commit `.env.local`.

## Run locally

Requirements: Node.js 22.6+ (for the built-in TypeScript strip-types flag used by the evaluation script) and npm.

```bash
npm install
npm run dev
```

Create `.env.local` in the project root:

```env
GROQ_API_KEY=your_groq_api_key
# Optional; defaults to openai/gpt-oss-20b
# GROQ_MODEL=openai/gpt-oss-20b
```

Do not commit secrets. The committed `.env.example` is a placeholder only.

## Validation

```bash
npm run typecheck
npm run eval
npm run build
```

The current evaluation command runs three offline suites: (1) 39 raw-text and extracted-fact safety regression cases, written to `eval/reports/latest.json`; (2) 38 deterministic decision-engine scenarios across deep-guidance, basic-discovery and unsupported categories, written to `eval/reports/decision-latest.json`; and (3) deterministic Path B routing checks, including the initial check-in, no-concern outcome, cleaning no-action outcome, 12 category choices and multi-area selection routing. These offline suites do **not** measure live Groq extraction accuracy, full end-to-end clarification quality, or live LLM explanation quality. The Path B suite exercises deterministic pipeline branches that do not require a live model request. Path B now allows the customer to select up to three areas and submits each selected area for independent fact extraction and deterministic decisioning. The mocked pipeline suite does not validate live Groq extraction quality or deployed API behaviour. The multi-area live Groq path still requires end-to-end validation; a selected area is not automatically treated as a confirmed need. The model cannot add or reorder the customer-selected categories.

## Rate limits and fallbacks

Groq rate limits depend on the account, model and current provider limits. **Observed rate-limit evidence:** no live HTTP 429 event has been recorded in the committed validation evidence, so no account-specific limit or observed rate-limit frequency is claimed. **Implemented behaviour:** an extraction request that receives HTTP 429 returns a retryable, user-facing rate-limit error; it does not fabricate facts. An explanation request that receives HTTP 429 uses the approved deterministic explanation template. The same approved template is used when explanation generation times out, is unavailable, returns invalid output or fails the post-check. No alternate fallback model is configured or claimed as tested. Do not assume a fixed request-per-minute allowance; check the current limits shown in the Groq account.

## Deployment checklist

Configure `GROQ_API_KEY` in the deployment environment (server-side only), deploy the feature branch preview, then validate:
- Home screen and discovery flow on desktop and mobile.
- Path A and Path B, including category selection, concern mapping, and both confirmed no-action outcomes.
- Emergency and ambiguous safety cases.
- Groq extraction and explanation with the deployed environment variable.
- Template fallback when the provider is unavailable or rate-limited.
- My Home save, status update, revisit date, delete and clear-all behaviour.
- Anonymous local event summary and copy/export behaviour.
- Private/incognito session and local-storage empty state.

## Project status

This repository is an evolving prototype. Evaluation results must be generated by running the included command; no pass rate or business impact is claimed in advance. A real repeat-booking impact claim would require a controlled experiment using production booking data.
