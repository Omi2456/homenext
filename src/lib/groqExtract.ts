import {
  normalizeAndValidateExtraction,
  type ExtractRequestInput,
} from "@/lib/extractionSchema";
import {
  AC_SYMPTOMS,
  BASIC_DISCOVERY_SYMPTOMS,
  CLEANING_SYMPTOMS,
  CONFIDENCE_VALUES,
  DURATION_VALUES,
  ELECTRICAL_SYMPTOMS,
  EXTRACTION_CATEGORIES,
  MAX_CLARIFICATION_QUESTIONS,
  PLUMBING_SYMPTOMS,
  REFRIGERATOR_SYMPTOMS,
  SEVERITY_VALUES,
  WARNING_SIGN_VALUES,
  WASHING_MACHINE_SYMPTOMS,
  type ExtractSuccessResponse,
} from "@/types/extraction";

const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
const REQUEST_TIMEOUT_MS = 15_000;

export class ExtractionError extends Error {
  readonly code:
    | "TIMEOUT"
    | "RATE_LIMITED"
    | "PROVIDER_ERROR"
    | "PROVIDER_UNAVAILABLE";
  readonly status: number;
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number;

  constructor(params: {
    code:
      | "TIMEOUT"
      | "RATE_LIMITED"
      | "PROVIDER_ERROR"
      | "PROVIDER_UNAVAILABLE";
    status: number;
    message: string;
    retryable: boolean;
    retryAfterSeconds?: number;
  }) {
    super(params.message);
    this.code = params.code;
    this.status = params.status;
    this.retryable = params.retryable;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

function buildSystemPrompt(remainingQuestions: number): string {
  return [
    "You are HomeNext's structured household fact-extraction assistant.",
    "Your job is ONLY to extract canonical structured facts and optionally propose ONE helpful next clarification question.",
    "STRICT RULES:",
    "- NEVER choose urgency or primary action.",
    "- NEVER invent diagnoses, prices, availability, or repair instructions.",
    "- NEVER assume the current household issue matches the previous booking category in anchorContext.",
    "- Output ONLY valid JSON matching the exact schema below. No markdown fences or extra commentary.",
    "",
    "ALLOWED CATEGORIES:",
    EXTRACTION_CATEGORIES.join(" | "),
    "",
    "CATEGORY-SPECIFIC SYMPTOM ENUMS (you MUST pick a symptom from the enum matching your chosen category):",
    `- ac: ${AC_SYMPTOMS.join(" | ")}`,
    `- plumbing: ${PLUMBING_SYMPTOMS.join(" | ")}`,
    `- electrical: ${ELECTRICAL_SYMPTOMS.join(" | ")}`,
    `- washing_machine: ${WASHING_MACHINE_SYMPTOMS.join(" | ")}`,
    `- refrigerator: ${REFRIGERATOR_SYMPTOMS.join(" | ")}`,
    `- cleaning: ${CLEANING_SYMPTOMS.join(" | ")}`,
    `- painting | waterproofing | pest_control | chimney | carpentry | water_purifier | other | unknown: ${BASIC_DISCOVERY_SYMPTOMS.join(" | ")}`,
    "",
    `ALLOWED DURATION: ${DURATION_VALUES.join(" | ")}`,
    `ALLOWED SEVERITY: ${SEVERITY_VALUES.join(" | ")}`,
    `ALLOWED WARNING SIGNS (array): ${WARNING_SIGN_VALUES.join(" | ")}`,
    `ALLOWED CONFIDENCE: ${CONFIDENCE_VALUES.join(" | ")}`,
    "",
    "CLARIFICATION RULES:",
    `- Remaining questions allowed: ${remainingQuestions} (maximum ${MAX_CLARIFICATION_QUESTIONS} total).`,
    "- Ask at most ONE question only if decision-relevant facts (category, symptom, duration, severity, or warning signs) are still unclear or missing.",
    "- Never repeat a question already present in clarificationHistory.",
    "- When remaining questions allowed is 0, set clarification.needsMoreInfo = false and clarification.nextQuestion = null.",
    "- Always include 2 to 4 concise answerChips plus \"I'm not sure\".",
    "- If the customer used Path B ('not_sure') with no specific problem yet, ask a concise grounded question using anchorContext to uncover whether anything at home needs attention.",
    "",
    "REQUIRED JSON SHAPE:",
    JSON.stringify({
      facts: {
        category: "ac",
        symptom: "weak_cooling",
        duration: "few_days",
        severity: "mild",
        warningSigns: ["none_reported"],
        relevantContext: ["concise factual detail"],
        missingInformation: ["duration"],
        confidence: "medium",
      },
      clarification: {
        needsMoreInfo: true,
        nextQuestion: {
          id: "duration_check",
          question: "How long have you noticed this issue?",
          answerChips: ["Started today", "A few days", "More than a week", "I'm not sure"],
          reason: "Helps understand whether this is sudden or ongoing.",
        },
      },
    }),
  ].join("\n");
}

function buildUserPrompt(input: ExtractRequestInput): string {
  const payload = {
    entryPath: input.entryPath,
    anchorContext: input.anchorContext,
    customerDescription:
      input.description.trim() ||
      "(Customer selected 'I am not sure what my home needs next' and has not described a specific issue yet.)",
    clarificationHistory: input.clarificationHistory,
  };
  return JSON.stringify(payload);
}

function parseModelJson(content: string): unknown {
  const trimmed = content.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(unfenced);
}

async function callGroqCompletion(params: {
  apiKey: string;
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
}): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        temperature: 0,
        max_completion_tokens: 2048,
        response_format: { type: "json_object" },
        messages: params.messages,
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      const retryHeader = response.headers.get("retry-after");
      const retryAfterSeconds = retryHeader ? Math.max(1, Number(retryHeader) || 15) : 15;
      throw new ExtractionError({
        code: "RATE_LIMITED",
        status: 429,
        message: "The AI service is temporarily rate-limited. Please wait a moment and try again.",
        retryable: true,
        retryAfterSeconds,
      });
    }

    if (!response.ok) {
      let groqErrCode = "";
      try {
        const errPayload = (await response.json()) as { error?: { code?: string } };
        groqErrCode = errPayload?.error?.code ?? "";
      } catch {
        // ignore non-json error body
      }
      if (response.status === 400 && groqErrCode === "json_validate_failed") {
        throw new ExtractionError({
          code: "PROVIDER_ERROR",
          status: 502,
          message: "The AI extraction service returned malformed JSON. Please try again.",
          retryable: true,
        });
      }
      throw new ExtractionError({
        code: response.status >= 500 ? "PROVIDER_UNAVAILABLE" : "PROVIDER_ERROR",
        status: response.status >= 500 ? 503 : 502,
        message: "The AI extraction service returned an error. Please try again shortly.",
        retryable: true,
      });
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new ExtractionError({
        code: "PROVIDER_ERROR",
        status: 502,
        message: "The AI service returned an empty response. Please try again.",
        retryable: true,
      });
    }

    return content;
  } catch (err) {
    if (err instanceof ExtractionError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new ExtractionError({
        code: "TIMEOUT",
        status: 504,
        message: "The AI extraction request timed out. Please try again.",
        retryable: true,
      });
    }
    throw new ExtractionError({
      code: "PROVIDER_UNAVAILABLE",
      status: 503,
      message: "Unable to reach the AI extraction service right now. Please try again.",
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function extractWithGroq(
  input: ExtractRequestInput
): Promise<ExtractSuccessResponse> {
  if (typeof window !== "undefined") {
    throw new Error("extractWithGroq must only run on the server.");
  }

  const apiKey = process.env.GROQ_API_KEY?.trim();
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;

  if (!apiKey) {
    throw new ExtractionError({
      code: "PROVIDER_UNAVAILABLE",
      status: 503,
      message:
        "Server AI extraction is not configured yet. Please check server environment settings.",
      retryable: false,
    });
  }

  const askedQuestionsCount = input.clarificationHistory.length;
  const remainingQuestions = Math.max(0, MAX_CLARIFICATION_QUESTIONS - askedQuestionsCount);
  const askedQuestions = input.clarificationHistory.map((turn) => turn.question);

  const baseMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: buildSystemPrompt(remainingQuestions) },
    { role: "user", content: buildUserPrompt(input) },
  ];

  let lastValidationError = "Invalid extraction payload.";

  for (let attempt = 1; attempt <= 2; attempt++) {
    const messages =
      attempt === 1
        ? baseMessages
        : [
            ...baseMessages,
            {
              role: "user" as const,
              content: `Your previous JSON response failed strict schema validation (${lastValidationError}). Return valid JSON using only the exact allowed category and symptom enums.`,
            },
          ];

    let rawText: string;
    try {
      rawText = await callGroqCompletion({
        apiKey,
        model,
        messages,
      });
    } catch (err) {
      if (
        err instanceof ExtractionError &&
        err.code === "PROVIDER_ERROR" &&
        attempt === 1
      ) {
        lastValidationError = "Previous attempt failed JSON generation.";
        continue;
      }
      throw err;
    }

    let parsedJson: unknown;
    try {
      parsedJson = parseModelJson(rawText);
    } catch {
      lastValidationError = "Response was not valid JSON.";
      continue;
    }

    const validated = normalizeAndValidateExtraction(parsedJson, {
      askedQuestionsCount,
      askedQuestions,
    });

    if (validated.success) {
      const nextQuestion =
        remainingQuestions > 0 ? validated.data.clarification.nextQuestion : null;
      return {
        facts: validated.data.facts,
        clarification: {
          question: nextQuestion,
          questionCount: askedQuestionsCount,
          maxQuestions: MAX_CLARIFICATION_QUESTIONS,
          isComplete: nextQuestion === null || askedQuestionsCount >= MAX_CLARIFICATION_QUESTIONS,
        },
        meta: {
          model,
          attemptCount: attempt,
        },
      };
    }

    lastValidationError = validated.error;
  }

  throw new ExtractionError({
    code: "PROVIDER_ERROR",
    status: 502,
    message:
      "We could not structure those details reliably right now. Please try rephrasing or try again.",
    retryable: true,
  });
}
