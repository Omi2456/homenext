import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runAssessmentPipeline } from "@/lib/assessmentPipeline";
import { ExtractRequestSchema } from "@/lib/extractionSchema";
import { ExtractionError } from "@/lib/groqExtract";
import {
  checkRateLimit,
  releaseSubmissionLock,
  tryAcquireSubmissionLock,
} from "@/lib/rateLimit";
import type { ExtractErrorResponse } from "@/types/extraction";

function getClientKey(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

function buildDedupeKey(clientKey: string, body: {
  entryPath: string;
  description: string;
  clarificationHistory: Array<{ question: string; answer: string }>;
  submissionId?: string;
}): string {
  const payload = body.submissionId
    ? `${clientKey}:${body.submissionId}`
    : JSON.stringify({
        clientKey,
        entryPath: body.entryPath,
        description: body.description.trim(),
        clarificationHistory: body.clarificationHistory,
      });
  return crypto.createHash("sha256").update(payload).digest("hex");
}

function errorResponse(
  status: number,
  body: ExtractErrorResponse["error"],
  headers?: HeadersInit
): NextResponse<ExtractErrorResponse> {
  return NextResponse.json({ error: body }, { status, headers });
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const clientKey = getClientKey(req);

  const rateLimit = checkRateLimit(clientKey);
  if (!rateLimit.allowed) {
    return errorResponse(
      429,
      {
        code: "RATE_LIMITED",
        message: "Too many requests in a short time. Please wait a moment and try again.",
        retryable: true,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      { "Retry-After": String(rateLimit.retryAfterSeconds) }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return errorResponse(400, {
      code: "VALIDATION_ERROR",
      message: "Request body must be valid JSON.",
      retryable: false,
    });
  }

  const parsed = ExtractRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message || "Please check your input and try again.";
    return errorResponse(400, {
      code: "VALIDATION_ERROR",
      message: firstMessage,
      retryable: false,
    });
  }

  const dedupeKey = buildDedupeKey(clientKey, parsed.data);
  if (!tryAcquireSubmissionLock(dedupeKey)) {
    return errorResponse(409, {
      code: "DUPLICATE_SUBMISSION",
      message: "This request was just submitted. Please wait for the current response.",
      retryable: false,
    });
  }

  let succeeded = false;
  try {
    const result = await runAssessmentPipeline(parsed.data);
    succeeded = true;
    console.info(
      JSON.stringify({
        event: "extract_success",
        entryPath: parsed.data.entryPath,
        category: result.facts.category,
        urgency: result.decision?.urgency,
        primaryAction: result.decision?.primaryAction,
        explanationSource: result.explanation?.source ?? null,
        explanationFallbackReason: result.explanation?.fallbackReason ?? null,
        questionCount: result.clarification.questionCount,
        attemptCount: result.meta.attemptCount,
        durationMs: Date.now() - startedAt,
      })
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof ExtractionError) {
      console.warn(
        JSON.stringify({
          event: "extract_failed",
          code: err.code,
          status: err.status,
          durationMs: Date.now() - startedAt,
        })
      );
      return errorResponse(
        err.status,
        {
          code: err.code,
          message: err.message,
          retryable: err.retryable,
          ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
        },
        err.retryAfterSeconds
          ? { "Retry-After": String(err.retryAfterSeconds) }
          : undefined
      );
    }

    console.error(
      JSON.stringify({
        event: "extract_unexpected_error",
        durationMs: Date.now() - startedAt,
      })
    );
    return errorResponse(503, {
      code: "PROVIDER_UNAVAILABLE",
      message: "An unexpected error occurred while processing your request. Please try again.",
      retryable: true,
    });
  } finally {
    releaseSubmissionLock(dedupeKey, succeeded);
  }
}
