"use client";

import { useRef, useState } from "react";
import type { AnchorContext, EntryPath } from "@/types/anchor";
import { saveHomeNeed } from "@/components/MyHomePanel";
import { getKnowledgeBaseEntry } from "@/lib/knowledgeBase";
import { recordLocalEvent } from "@/lib/localEvents";
import type {
  FollowUpAnswerResult,
  PrimaryAction,
  Urgency,
} from "@/types/decision";
import {
  MAX_CLARIFICATION_ANSWER_LENGTH,
  MAX_CLARIFICATION_QUESTIONS,
  MAX_DESCRIPTION_LENGTH,
  type ClarificationTurn,
  type ExtractErrorResponse,
  type ExtractSuccessResponse,
} from "@/types/extraction";

interface DiscoveryScreenProps {
  anchorContext: AnchorContext;
  entryPath: EntryPath;
  onEditContext: () => void;
  initialDescription?: string;
}

const PATH_A_EXAMPLES = [
  "My AC is running, but it isn't cooling the room well since yesterday.",
  "The pipe under my kitchen sink has started dripping slowly.",
  "A wall switch tripped the breaker when we turned on the geyser.",
  "My washing machine finishes washing but isn't draining water.",
];

const PATH_B_EXAMPLES = [
  "Just checking if anything needs seasonal attention around the home.",
  "We haven't had our cooling or plumbing checked in a while.",
];

function formatToken(token: string): string {
  return token
    .split("_")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

const URGENCY_LABELS: Record<Urgency, string> = {
  emergency: "Emergency safety check",
  professional_soon: "Professional attention soon",
  plan_ahead: "Plan ahead",
  monitor: "Monitor / low urgency",
  no_action: "No action needed",
  undetermined: "Undetermined",
};

const ACTION_LABELS: Record<PrimaryAction, string> = {
  emergency_guidance: "Follow immediate safety steps",
  safe_basic_check: "Do safe basic checks first",
  monitor: "Monitor for now",
  no_action_needed: "No action needed right now",
  society_or_landlord: "Contact building maintenance or landlord",
  manufacturer_service: "Check manufacturer warranty service",
  professional: "Schedule a qualified technician",
  ask_more: "Answer a quick clarification",
  cannot_assess: "Cannot assess reliably remotely",
};

function buildContextSummary(anchorContext: AnchorContext): string[] {
  const parts: string[] = [];
  if (anchorContext.category) {
    parts.push(`Previous service: ${formatToken(anchorContext.category)}`);
  }
  parts.push(`Timing: ${anchorContext.date.displayLabel}`);
  if (anchorContext.ownership) {
    parts.push(formatToken(anchorContext.ownership));
  }
  if (anchorContext.homeType) {
    parts.push(formatToken(anchorContext.homeType));
  }
  return parts;
}

export function DiscoveryScreen({
  anchorContext,
  entryPath,
  onEditContext,
  initialDescription = "",
}: DiscoveryScreenProps) {
  const [description, setDescription] = useState(initialDescription);
  const [clarificationHistory, setClarificationHistory] = useState<ClarificationTurn[]>([]);
  const [customAnswer, setCustomAnswer] = useState("");
  const [result, setResult] = useState<ExtractSuccessResponse | null>(null);
  const [savedToMyHome, setSavedToMyHome] = useState(false);
  const [saveToMyHomeError, setSaveToMyHomeError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [followUpQuestion, setFollowUpQuestion] = useState("");
  const [followUpResult, setFollowUpResult] = useState<FollowUpAnswerResult | null>(null);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [briefCopied, setBriefCopied] = useState(false);
  const [briefCopyError, setBriefCopyError] = useState(false);

  const inFlightRef = useRef(false);
  const lastPayloadRef = useRef<{
    description: string;
    history: ClarificationTurn[];
  } | null>(null);

  const examples = entryPath === "attention" ? PATH_A_EXAMPLES : PATH_B_EXAMPLES;
  const trimmedLength = description.trim().length;
  const charCount = description.length;
  const isOverLimit = charCount > MAX_DESCRIPTION_LENGTH;

  const runExtraction = async (
    nextDescription: string,
    nextHistory: ClarificationTurn[]
  ) => {
    if (inFlightRef.current) {
      return;
    }

    if (entryPath === "attention" && nextDescription.trim().length === 0) {
      setErrorMessage("Please describe what at home needs attention before continuing.");
      setCanRetry(false);
      return;
    }

    if (nextDescription.length > MAX_DESCRIPTION_LENGTH) {
      setErrorMessage(
        `Please keep your description within ${MAX_DESCRIPTION_LENGTH} characters (currently ${nextDescription.length}).`
      );
      setCanRetry(false);
      return;
    }

    inFlightRef.current = true;
    setIsLoading(true);
    setErrorMessage(null);
    setCanRetry(false);
    lastPayloadRef.current = {
      description: nextDescription,
      history: nextHistory,
    };

    try {
      const submissionId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const response = await fetch("/api/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          entryPath,
          anchorContext,
          description: nextDescription,
          clarificationHistory: nextHistory,
          submissionId,
        }),
      });

      const body = (await response.json()) as
        | ExtractSuccessResponse
        | ExtractErrorResponse;

      if (!response.ok || "error" in body) {
        const apiError = "error" in body ? body.error : null;
        setErrorMessage(
          apiError?.message ||
            "We could not process that request right now. Please try again."
        );
        setCanRetry(apiError?.retryable ?? true);
        return;
      }

      setClarificationHistory(nextHistory);
      setResult(body);
      recordLocalEvent("assessment_completed");
      if (body.clarification.isComplete && body.decision) {
        recordLocalEvent("action_selected");
        if (body.decision.primaryAction === "cannot_assess") {
          recordLocalEvent("cannot_assess_shown");
        }
      }
      setSavedToMyHome(false);
      setSaveToMyHomeError(false);
      setCustomAnswer("");
      setFollowUpQuestion("");
      setFollowUpResult(null);
      setFollowUpError(null);
    } catch {
      setErrorMessage(
        "Unable to reach the extraction service right now. Please check your connection and try again."
      );
      setCanRetry(true);
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  };

  const handleInitialSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setResult(null);
    setClarificationHistory([]);
    void runExtraction(description, []);
  };

  const handleAnswerClarification = (answerText: string) => {
    const activeQuestion = result?.clarification.question;
    if (!activeQuestion || isLoading) return;

    const cleaned = answerText.trim();
    if (!cleaned) {
      setErrorMessage("Please choose an option or enter a brief answer.");
      setCanRetry(false);
      return;
    }
    if (cleaned.length > MAX_CLARIFICATION_ANSWER_LENGTH) {
      setErrorMessage(
        `Please keep your answer within ${MAX_CLARIFICATION_ANSWER_LENGTH} characters.`
      );
      setCanRetry(false);
      return;
    }

    const nextHistory: ClarificationTurn[] = [
      ...clarificationHistory,
      { question: activeQuestion.question, answer: cleaned },
    ];
    recordLocalEvent("questions_answered");
    void runExtraction(description, nextHistory);
  };

  const handleResetDiscovery = () => {
    setResult(null);
    setClarificationHistory([]);
    setCustomAnswer("");
    setErrorMessage(null);
    setCanRetry(false);
    setFollowUpQuestion("");
    setFollowUpResult(null);
    setFollowUpError(null);
  };

  const handleFollowUpSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!result?.decision || !result.safety || followUpLoading) return;
    const trimmed = followUpQuestion.trim();
    if (!trimmed) {
      setFollowUpError("Please enter a brief follow-up question.");
      return;
    }

    setFollowUpLoading(true);
    setFollowUpError(null);
    try {
      const response = await fetch("/api/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facts: result.facts,
          decision: result.decision,
          safetyStatus: result.safety.status,
          question: trimmed,
        }),
      });
      const body = (await response.json()) as
        | FollowUpAnswerResult
        | { error?: { message?: string } };
      if (!response.ok || "error" in body) {
        setFollowUpError(
          ("error" in body ? body.error?.message : null) ||
            "Could not answer that follow-up right now."
        );
        return;
      }
      setFollowUpResult(body as FollowUpAnswerResult);
    } catch {
      setFollowUpError("Unable to reach the follow-up service right now.");
    } finally {
      setFollowUpLoading(false);
    }
  };

  const contextItems = buildContextSummary(anchorContext);
  const canShowProfessionalActions =
    result?.decision?.primaryAction === "professional" &&
    result.decision.serviceBriefEligible &&
    result.decision.urbanCompanyCtaEligible;
  const serviceBrief = result?.decision?.serviceBriefEligible && result.explanation
    ? [
        "HOMENEXT — SERVICE BRIEF",
        `Possible category: ${getKnowledgeBaseEntry(result.facts.category).displayName}`,
        `Customer-described concern: ${description.trim() || "Not provided"}`,
        `Observed symptom: ${formatToken(result.facts.symptom)}`,
        `Duration: ${formatToken(result.facts.duration)}`,
        `Severity: ${formatToken(result.facts.severity)}`,
        `Relevant observations: ${result.facts.relevantContext.join("; ") || "None recorded"}`,
        `Clarification answers: ${clarificationHistory.map((turn) => turn.question + " — " + turn.answer).join("; ") || "None"}`,
        `Suggested next step: ${ACTION_LABELS[result.decision.primaryAction]}`,
        `Questions to ask the provider: ${result.explanation.questionsForProvider.join("; ") || "Ask what inspection is needed, what work is included, and whether any parts are required."}`,
        `Limitations: ${result.explanation.cannotDetermineRemotely.join("; ") || "The cause and exact scope cannot be confirmed remotely."}`,
        "This brief is customer-prepared. HomeNext has not booked or contacted a provider."
      ].join("\n")
    : "";


  return (
    <div className="space-y-6" data-testid="discovery-screen">
      {/* Connected Anchor Context Summary */}
      <section className="rounded-2xl border border-[#E3E6EF] bg-[#FFFFFF] p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">
              {entryPath === "attention"
                ? "Path A — Something needs attention"
                : "Path B — Not sure what my home needs"}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {contextItems.map((item) => (
                <span
                  key={item}
                  className="rounded-lg border border-[#E3E6EF] bg-[#F4F6FC] px-2.5 py-1 text-xs text-[#5D6472]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onEditContext}
            disabled={isLoading}
            className="shrink-0 rounded-lg border border-[#E3E6EF] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#14171F] transition-colors hover:border-[#2F5BEA] hover:text-[#2F5BEA] disabled:opacity-50"
          >
            Edit context
          </button>
        </div>
      </section>

      {/* Natural Language Discovery Form */}
      <section
        aria-labelledby="discovery-heading"
        className="rounded-2xl border border-[#E3E6EF] bg-[#FFFFFF] p-5 shadow-xs sm:p-7"
      >
        <h2 id="discovery-heading" className="text-lg font-semibold text-[#14171F]">
          {entryPath === "attention"
            ? "Describe what needs attention at home"
            : "Tell us a little about your home check-in"}
        </h2>
        <p className="mt-1 text-sm text-[#5D6472]">
          {entryPath === "attention"
            ? "Share what you noticed in your own words. No category dropdown is required."
            : "If you already know what is bothering you, describe it here. Otherwise leave it blank and we’ll guide you through up to three short questions."}
        </p>

        {/* Example Prompts */}
        <div className="mt-4">
          <span className="block text-xs font-medium text-[#5D6472]">
            Example prompts
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setDescription(example);
                  setErrorMessage(null);
                  setCanRetry(false);
                }}
                className="rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] px-3 py-1.5 text-left text-xs text-[#14171F] transition-colors hover:border-[#2F5BEA] hover:bg-[#2F5BEA]/[0.06] disabled:opacity-50"
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleInitialSubmit} className="mt-5">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="discovery-description"
              className="text-sm font-medium text-[#14171F]"
            >
              {entryPath === "attention"
                ? "Your description"
                : "What have you noticed? (Optional)"}
            </label>
            <span
              data-testid="description-char-count"
              className={`text-xs ${
                isOverLimit ? "font-semibold text-red-700" : "text-[#5D6472]"
              }`}
            >
              {charCount} / {MAX_DESCRIPTION_LENGTH}
            </span>
          </div>

          <textarea
            id="discovery-description"
            rows={4}
            value={description}
            disabled={isLoading}
            onChange={(event) => {
              setDescription(event.target.value);
              if (errorMessage) {
                setErrorMessage(null);
                setCanRetry(false);
              }
            }}
            placeholder={
              entryPath === "attention"
                ? "For example: My bedroom AC has been blowing warm air for 3 days..."
                : "For example: The kitchen tap drips, or the AC is not cooling. Leave blank if you are unsure."
            }
            className="mt-2 w-full rounded-xl border border-[#E3E6EF] bg-[#FFFFFF] p-3.5 text-sm leading-relaxed text-[#14171F] placeholder:text-[#5D6472]/70 focus:border-[#2F5BEA] focus:outline-none disabled:bg-[#F4F6FC]"
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                data-testid="discovery-submit"
                disabled={isLoading}
                className="rounded-xl bg-[#2F5BEA] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2448C4] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading
                  ? "Understanding details..."
                  : entryPath === "attention"
                  ? "Continue"
                  : trimmedLength > 0
                  ? "Continue"
                  : "Start guided check"}
              </button>

              {(result || description) && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    setDescription("");
                    handleResetDiscovery();
                  }}
                  className="rounded-xl border border-[#E3E6EF] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-medium text-[#5D6472] transition-colors hover:border-[#14171F] hover:text-[#14171F] disabled:opacity-50"
                >
                  Start over
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Loading State */}
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            data-testid="discovery-loading"
            className="mt-5 flex items-center gap-3 rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] px-4 py-3 text-sm text-[#5D6472]"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[#2F5BEA] border-t-transparent"
            />
            <span>Extracting structured facts...</span>
          </div>
        )}

        {/* Error State */}
        {errorMessage && (
          <div
            role="alert"
            data-testid="discovery-error"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{errorMessage}</span>
            {canRetry && lastPayloadRef.current && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => {
                  const last = lastPayloadRef.current;
                  if (last) {
                    void runExtraction(last.description, last.history);
                  }
                }}
                className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
              >
                Try again
              </button>
            )}
          </div>
        )}
      </section>

      {/* Clarification Question (One at a time, Max 3) */}
      {result && result.clarification.question && (
        <section
          aria-labelledby="clarification-heading"
          data-testid="clarification-card"
          className="rounded-2xl border border-[#2F5BEA]/40 bg-[#FFFFFF] p-5 shadow-xs sm:p-7"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">
              Quick clarification
            </span>
            <span className="text-xs font-medium text-[#5D6472]">
              Question {result.clarification.questionCount + 1} of{" "}
              {result.clarification.maxQuestions}
            </span>
          </div>

          <h3
            id="clarification-heading"
            className="mt-2 text-base font-semibold text-[#14171F]"
          >
            {result.clarification.question.question}
          </h3>

          {result.clarification.question.reason && (
            <p className="mt-1 text-xs text-[#5D6472]">
              {result.clarification.question.reason}
            </p>
          )}

          {/* Answer Chips */}
          <div
            role="group"
            aria-label="Suggested answers"
            className="mt-4 flex flex-wrap gap-2"
          >
            {result.clarification.question.answerChips.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isLoading}
                onClick={() => handleAnswerClarification(chip)}
                className="rounded-xl border border-[#E3E6EF] bg-[#FFFFFF] px-3.5 py-2 text-sm font-medium text-[#14171F] transition-colors hover:border-[#2F5BEA] hover:bg-[#2F5BEA]/[0.07] hover:text-[#2F5BEA] disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Free-text Answer */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleAnswerClarification(customAnswer);
            }}
            className="mt-4 flex flex-col gap-2 border-t border-[#E3E6EF] pt-4 sm:flex-row"
          >
            <input
              type="text"
              value={customAnswer}
              disabled={isLoading}
              onChange={(event) => setCustomAnswer(event.target.value)}
              placeholder="Or type your own answer..."
              aria-label="Type your own answer"
              className="min-w-0 flex-1 rounded-xl border border-[#E3E6EF] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#14171F] placeholder:text-[#5D6472]/70 focus:border-[#2F5BEA] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !customAnswer.trim()}
              className="shrink-0 rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] px-4 py-2 text-sm font-medium text-[#14171F] transition-colors hover:border-[#2F5BEA] hover:text-[#2F5BEA] disabled:opacity-50"
            >
              Send answer
            </button>
          </form>
        </section>
      )}

      {/* Answered Clarification History */}
      {clarificationHistory.length > 0 && (
        <section className="rounded-2xl border border-[#E3E6EF] bg-[#FFFFFF] p-5 shadow-xs sm:p-6">
          <h3 className="text-sm font-semibold text-[#14171F]">
            Your answers ({clarificationHistory.length} / {MAX_CLARIFICATION_QUESTIONS})
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm">
            {clarificationHistory.map((turn, idx) => (
              <li
                key={`${turn.question}-${idx}`}
                className="rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] px-3.5 py-2.5"
              >
                <p className="text-xs text-[#5D6472]">{turn.question}</p>
                <p className="mt-0.5 font-medium text-[#14171F]">{turn.answer}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Safety Notice (Emergency or Ambiguous Warning Sign) */}
      {result?.safety && result.safety.status !== "clear" && (
        <section
          role="alert"
          data-testid="safety-notice-card"
          className={`rounded-2xl border p-5 shadow-xs sm:p-7 ${
            result.safety.status === "emergency"
              ? "border-red-300 bg-red-50/70"
              : "border-amber-300 bg-amber-50/70"
          }`}
        >
          <p
            className={`text-xs font-semibold uppercase tracking-wider ${
              result.safety.status === "emergency"
                ? "text-red-700"
                : "text-amber-800"
            }`}
          >
            {result.safety.status === "emergency"
              ? "Safety priority — stop troubleshooting"
              : "Safety confirmation needed"}
          </p>
          <h3 className="mt-1 text-base font-semibold text-[#14171F]">
            {result.safety.status === "emergency"
              ? "Possible hazard detected"
              : "Please confirm whether a warning sign is present"}
          </h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#14171F]">
            {result.safety.guidanceSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </section>
      )}


      {/* Plain-language result overview */}
      {result?.decision && result.clarification.isComplete && (
        <section aria-live="polite" data-testid="result-overview-card" className="result-reveal overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-white via-emerald-50 to-teal-50 p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-800">Your HomeNext result</p>
            <span className="rounded-full border border-emerald-200 bg-white/80 px-3 py-1 text-xs font-semibold text-emerald-800">Assessment complete</span>
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{ACTION_LABELS[result.decision.primaryAction]}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700">{result.explanation?.summary ?? "We have understood the information you shared. Review the next step below."}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white bg-white/85 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Area</p><p className="mt-1 text-sm font-semibold text-slate-900">{getKnowledgeBaseEntry(result.facts.category).displayName}</p></div>
            <div className="rounded-xl border border-white bg-white/85 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">What we picked up</p><p className="mt-1 text-sm font-semibold text-slate-900">{formatToken(result.facts.symptom)}</p></div>
            <div className="rounded-xl border border-white bg-white/85 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Urgency</p><p className="mt-1 text-sm font-semibold text-slate-900">{URGENCY_LABELS[result.decision.urgency]}</p></div>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-3" aria-label="How HomeNext works">
            <div className="rounded-xl border border-violet-100 bg-[#EFEAFF] p-3">
              <p className="text-xs font-bold text-[#6D4BE0]">✦ AI understood</p>
              <p className="mt-1 text-xs leading-5 text-[#41356F]">Your description was converted into structured household facts.</p>
            </div>
            <div className="rounded-xl border border-teal-100 bg-[#E3F6F2] p-3">
              <p className="text-xs font-bold text-[#0E8F7E]">✓ Rules decided</p>
              <p className="mt-1 text-xs leading-5 text-[#155B52]">The decision engine selected {URGENCY_LABELS[result.decision.urgency].toLowerCase()} and {ACTION_LABELS[result.decision.primaryAction].toLowerCase()}.</p>
              <p className="mt-1 text-[11px] text-[#155B52]">Rule signals: {result.decision.reasonCodes.join(", ") || "Deterministic decision"}</p>
            </div>
            <div className="rounded-xl border border-blue-100 bg-[#E8EEFF] p-3">
              <p className="text-xs font-bold text-[#2F5BEA]">{result.explanation?.source === "llm" ? "✦ AI explained" : "Template explanation"}</p>
              <p className="mt-1 text-xs leading-5 text-[#263B78]">{result.explanation?.source === "llm" ? "The explanation was generated and safety-checked." : "Approved guidance was used because generated text was unavailable or not applicable."}</p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-600">This is a decision guide, not a diagnosis. The recommended action is selected by HomeNext’s rule-based decision engine; AI helps interpret and explain your description.</p>
          <a href="#decision-summary-card" className="mt-4 inline-flex items-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2">See why this is recommended ↓</a>
        </section>
      )}

      {/* Deterministic Decision & Grounded Explanation (Slice 3) */}
      {result?.decision &&
        result.decision.primaryAction !== "ask_more" &&
        result.explanation && (
          <section
            aria-live="polite"
            id="decision-summary-card"
            data-testid="decision-summary-card"
            className="rounded-2xl border border-[#2F5BEA]/40 bg-[#FFFFFF] p-5 shadow-xs sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E3E6EF] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">
                  Next step
                </p>
                <h3
                  data-testid="decision-primary-action"
                  className="mt-1 text-lg font-semibold text-[#14171F]"
                >
                  {ACTION_LABELS[result.decision.primaryAction]}
                </h3>
              </div>
              <span
                data-testid="decision-urgency"
                className="rounded-full border border-[#E3E6EF] bg-[#F4F6FC] px-3 py-1 text-xs font-medium text-[#14171F]"
              >
                {URGENCY_LABELS[result.decision.urgency]}
              </span>
            </div>

            {result.decision.primaryAction !== "no_action_needed" && result.decision.primaryAction !== "emergency_guidance" && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F4F6FC] p-3">
                <div>
                  <p className="text-sm font-medium text-[#14171F]">Keep track of this at home</p>
                  <p className="text-xs text-[#5D6472]">Save this next step to your device-local My Home list.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const saved = saveHomeNeed({
                      title: result.explanation?.summary ?? ACTION_LABELS[result.decision!.primaryAction],
                      category: formatToken(result.facts.category),
                      nextStep: ACTION_LABELS[result.decision!.primaryAction],
                    });
                    setSavedToMyHome(saved);
                    setSaveToMyHomeError(!saved);
                  }}
                  disabled={savedToMyHome}
                  className="rounded-lg border border-[#2F5BEA] bg-white px-3 py-2 text-xs font-semibold text-[#2F5BEA] disabled:opacity-60"
                >
                  {savedToMyHome ? "Saved to My Home" : "Save to My Home"}
                </button>
                {saveToMyHomeError && <p role="alert" className="w-full text-xs text-red-700">Browser storage is unavailable. You can still use this recommendation, but it could not be saved.</p>}
              </div>
            )}
            {canShowProfessionalActions && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] p-4">
                <a
                  href="https://www.urbancompany.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => recordLocalEvent("urban_company_cta_clicked")}
                  className="rounded-xl bg-[#2F5BEA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2448C4]"
                >
                  Explore on Urban Company
                </a>
                <p className="text-xs text-[#5D6472]">Opens the Urban Company homepage. No booking is made by HomeNext.</p>
              </div>
            )}
            {result.decision.serviceBriefEligible && serviceBrief && (
              <div className="mt-4 rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#14171F]">Your service brief</p>
                    <p className="text-xs text-[#5D6472]">A provider-neutral summary you can copy and share yourself.</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(serviceBrief);
                        setBriefCopied(true);
                        setBriefCopyError(false);
                        recordLocalEvent("service_brief_copied");
                      } catch {
                        setBriefCopied(false);
                        setBriefCopyError(true);
                      }
                    }}
                    className="rounded-lg border border-[#2F5BEA] bg-white px-3 py-2 text-xs font-semibold text-[#2F5BEA]"
                  >
                    {briefCopied ? "Copied" : "Copy service brief"}
                  </button>
                </div>
                {briefCopyError && <p role="alert" className="mt-2 text-xs text-red-700">Clipboard access was unavailable. You can select and copy the brief below.</p>}
                <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-[#E3E6EF] bg-white p-3 text-xs leading-relaxed text-[#5D6472]">{serviceBrief}</pre>
              </div>
            )}
            <div className="mt-4 space-y-4 text-sm leading-relaxed text-[#14171F]">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-[#5D6472]">
                  What we understood
                </p>
                <p className="mt-1">{result.explanation.summary}</p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-[#5D6472]">
                  What might be happening (not a diagnosis)
                </p>
                <p className="mt-1 text-[#5D6472]">
                  {result.explanation.whatMightBeHappening}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-[#5D6472]">
                  Why this step makes sense
                </p>
                <p className="mt-1">{result.explanation.whyThisStep}</p>
              </div>

              {result.explanation.whatToObserveOrPrepare.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[#5D6472]">
                    What to do or observe safely
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[#5D6472]">
                    {result.explanation.whatToObserveOrPrepare.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E6EF] pt-3 text-xs text-[#5D6472]">
                <span>
                  {result.explanation.source === "llm"
                    ? "AI explanation · safety-checked"
                    : result.explanation.fallbackReason === "safety_bypass"
                    ? "Safety-first guidance · AI intentionally bypassed"
                    : result.explanation.fallbackReason === "not_applicable"
                    ? "Standard guidance · AI explanation not needed"
                    : "Pre-approved explanation · AI response unavailable or not verified"}
                </span>
                <span>
                  Recommendation selected by HomeNext rules
                </span>
              </div>
            </div>

            {/* Grounded Follow-up Question (A3) */}
            <form
              onSubmit={handleFollowUpSubmit}
              className="mt-4 border-t border-[#E3E6EF] pt-4"
            >
              <label
                htmlFor="followup-question"
                className="block text-xs font-medium text-[#5D6472]"
              >
                Have a question about this step?
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="followup-question"
                  type="text"
                  maxLength={400}
                  value={followUpQuestion}
                  disabled={followUpLoading}
                  onChange={(event) => setFollowUpQuestion(event.target.value)}
                  placeholder="Ask a follow-up question..."
                  className="min-w-0 flex-1 rounded-xl border border-[#E3E6EF] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#14171F] placeholder:text-[#5D6472]/70 focus:border-[#2F5BEA] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={followUpLoading || !followUpQuestion.trim()}
                  className="shrink-0 rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] px-4 py-2 text-sm font-medium text-[#14171F] transition-colors hover:border-[#2F5BEA] hover:text-[#2F5BEA] disabled:opacity-50"
                >
                  {followUpLoading ? "Checking..." : "Ask follow-up"}
                </button>
              </div>
              {followUpError && (
                <p role="alert" className="mt-2 text-xs text-red-700">
                  {followUpError}
                </p>
              )}
              {followUpResult && (
                <div
                  data-testid="followup-answer"
                  className="mt-3 rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] p-3 text-sm text-[#14171F]"
                >
                  <p>{followUpResult.answer}</p>
                </div>
              )}
            </form>
          </section>
        )}

      {/* Additional independently assessed Path B needs */}
      {entryPath === "not_sure" && result?.pathBNeeds && result.pathBNeeds.length > 1 && (
        <section
          aria-labelledby="additional-needs-heading"
          data-testid="path-b-additional-needs"
          className="rounded-2xl border border-[#E3E6EF] bg-[#FFFFFF] p-5 shadow-xs sm:p-7"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">
            Your other selected areas
          </p>
          <h3 id="additional-needs-heading" className="mt-1 text-base font-semibold text-[#14171F]">
            We assessed {result.pathBNeeds.length} areas separately
          </h3>
          <p className="mt-1 text-sm text-[#5D6472]">
            Each next step is based on the facts extracted for that area. A selected area is not automatically a service recommendation.
          </p>
          <div className="mt-4 space-y-3">
            {result.pathBNeeds.slice(1).map((need) => (
              <article key={need.facts.category} className="rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#14171F]">
                    {getKnowledgeBaseEntry(need.facts.category).displayName}
                  </h4>
                  <span className="rounded-full border border-[#E3E6EF] bg-white px-3 py-1 text-xs text-[#5D6472]">
                    {URGENCY_LABELS[need.decision.urgency]}
                  </span>
                </div>
                <p className="mt-2 text-sm font-medium text-[#14171F]">
                  {ACTION_LABELS[need.decision.primaryAction]}
                </p>
                {need.explanation && (
                  <p className="mt-1 text-sm text-[#5D6472]">{need.explanation.summary}</p>
                )}
                <p className="mt-2 text-xs text-[#5D6472]">
                  {need.explanation ? (need.explanation.source === "llm" ? "AI-written & post-checked" : "Approved template / safe fallback") : "Deterministic action; no separate explanation generated for this secondary area"}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Extracted Facts Output */}
      {result && (
        <section
          aria-live="polite"
          data-testid="extracted-facts-card"
          className="rounded-2xl border border-[#E3E6EF] bg-[#FFFFFF] p-5 shadow-xs sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E6EF] pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5BEA]">
                What HomeNext understood
              </p>
              <h3 className="mt-0.5 text-base font-semibold text-[#14171F]">
                {result.clarification.isComplete
                  ? "Information picked up from your note"
                  : "Facts understood so far"}
              </h3>
            </div>
            <span className="rounded-lg border border-[#E3E6EF] bg-[#F4F6FC] px-2.5 py-1 text-xs text-[#5D6472]">
              Understanding confidence: {formatToken(result.facts.confidence)}
            </span>
          </div>

          <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#5D6472]">Category</dt>
              <dd className="mt-0.5 font-medium text-[#14171F]">
                {getKnowledgeBaseEntry(result.facts.category).displayName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#5D6472]">Symptom</dt>
              <dd className="mt-0.5 font-medium text-[#14171F]">
                {formatToken(result.facts.symptom)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#5D6472]">Duration</dt>
              <dd className="mt-0.5 font-medium text-[#14171F]">
                {formatToken(result.facts.duration)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#5D6472]">Severity</dt>
              <dd className="mt-0.5 font-medium text-[#14171F]">
                {formatToken(result.facts.severity)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#5D6472]">Warning signs</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {result.facts.warningSigns.map((sign) => (
                  <span
                    key={sign}
                    className="rounded-md border border-[#E3E6EF] bg-[#F4F6FC] px-2 py-0.5 text-xs font-medium text-[#14171F]"
                  >
                    {formatToken(sign)}
                  </span>
                ))}
              </dd>
            </div>
            {result.facts.relevantContext.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#5D6472]">Relevant context</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {result.facts.relevantContext.map((item) => (
                    <span
                      key={item}
                      className="rounded-md border border-[#E3E6EF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#5D6472]"
                    >
                      {item}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {result.facts.missingInformation.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#5D6472]">Missing information</dt>
                <dd className="mt-0.5 text-xs text-[#5D6472]">
                  {result.facts.missingInformation.map(formatToken).join(", ")}
                </dd>
              </div>
            )}
          </dl>

          {result.clarification.isComplete && !result.decision && (
            <p className="mt-4 rounded-xl border border-[#E3E6EF] bg-[#F4F6FC] px-3.5 py-2.5 text-xs text-[#5D6472]">
              Discovery step complete ({result.clarification.questionCount} of{" "}
              {result.clarification.maxQuestions} follow-up questions used).
            </p>
          )}
        </section>
      )}
    </div>
  );
}
