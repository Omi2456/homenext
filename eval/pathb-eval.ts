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

  const categoryPrompt = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Something is not working properly",
    },
  ]);
  assert.equal(categoryPrompt.clarification.question?.id, "path_b_choose_area");
  assert.equal(categoryPrompt.clarification.question?.answerChips?.length, 12);

  const concernPrompt = await run([
    {
      question: "Is there anything in your home that you have noticed or would like to check?",
      answer: "Something is not working properly",
    },
    {
      question: "Which part of your home would you like to check?",
      answer: "AC",
    },
  ]);
  assert.equal(concernPrompt.clarification.question?.id, "path_b_ac_concern");

  console.log("HomeNext Path B evaluation: 6/6 passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
