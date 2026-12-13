import assert from "node:assert/strict";
import { runAssessmentPipeline } from "../src/lib/assessmentPipeline";
import type { AnchorContext } from "../src/types/anchor";
import type { ExtractRequestInput } from "../src/lib/extractionSchema";

async function main() {
  const anchorContext: AnchorContext = {
    category: "ac",
    dateMethod: "unknown",
    date: { method: "unknown", displayLabel: "I don't remember" },
    skipped: true,
  };

  const run = (clarificationHistory: ExtractRequestInput["clarificationHistory"] = []) =>
    runAssessmentPipeline({
      entryPath: "not_sure",
      anchorContext,
      description: "",
      clarificationHistory,
    });

  const initial = await run();
  assert.equal(initial.clarification.question?.id, "path_b_general_checkin");
  assert.equal(initial.meta.model, "deterministic_path_b_checkin");

  const noConcerns = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "No concerns right now",
    },
  ]);
  assert.equal(noConcerns.decision?.primaryAction, "no_action_needed");
  assert.equal(noConcerns.decision?.urgency, "no_action");
  assert.equal(noConcerns.decision?.urbanCompanyCtaEligible, false);

  const cleaningPrompt = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Routine upkeep or cleaning",
    },
  ]);
  assert.equal(cleaningPrompt.clarification.question?.id, "path_b_cleaning_concern");

  const noCleaningNeed = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Routine upkeep or cleaning",
    },
    {
      question: "Which cleaning or upkeep need do you have in mind?",
      answer: "No cleaning needed",
    },
  ]);
  assert.equal(noCleaningNeed.decision?.primaryAction, "no_action_needed");
  assert.equal(noCleaningNeed.decision?.urgency, "no_action");
  assert.equal(noCleaningNeed.meta.model, "deterministic_path_b_candidates");

  const falseAcMatch = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Everything is back to normal",
    },
  ]);
  assert.equal(falseAcMatch.clarification.question?.id, "path_b_choose_area");

  const categoryPrompt = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Something is not working properly",
    },
  ]);
  assert.equal(categoryPrompt.clarification.question?.id, "path_b_choose_area");
  assert.ok((categoryPrompt.clarification.question?.answerChips?.length ?? 0) >= 12);

  const anchoredCategoryPrompt = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Something is not working properly",
    },
  ]);
  assert.ok(anchoredCategoryPrompt.clarification.question?.answerChips.some((chip) => chip.includes("last service area")));
  const anchoredSelection = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Something is not working properly",
    },
    {
      question: anchoredCategoryPrompt.clarification.question?.question ?? "",
      answer: "Check my last service area (ac)",
    },
  ]);
  assert.equal(anchoredSelection.clarification.question?.id, "path_b_describe_selected_areas");
  assert.match(anchoredSelection.clarification.question?.question ?? "", /ac/);

  const concernPrompt = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Something is not working properly",
    },
    {
      question: "Which areas would you like to check? You can list up to three, separated by commas.",
      answer: "AC",
    },
  ]);
  assert.equal(concernPrompt.clarification.question?.id, "path_b_describe_selected_areas");
  assert.match(concernPrompt.clarification.question?.question ?? "", /AC/);

  const multiAreaPrompt = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Something is not working properly",
    },
    {
      question: "Which areas would you like to check? You can list up to three, separated by commas.",
      answer: "AC, plumbing and washing machine",
    },
  ]);
  assert.equal(multiAreaPrompt.clarification.question?.id, "path_b_describe_selected_areas");
  assert.match(multiAreaPrompt.clarification.question?.question ?? "", /AC, Plumbing, Washing machine/);

  console.log("HomeNext Path B evaluation: 8 deterministic routing checks passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
