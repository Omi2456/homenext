import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateFollowUpAnswer } from "@/lib/explanationGenerator";
import { ExtractedFactsSchema } from "@/lib/extractionSchema";
import { checkRateLimit } from "@/lib/rateLimit";
import { PRIMARY_ACTION_VALUES, URGENCY_VALUES } from "@/types/decision";

const FollowUpRequestSchema = z.object({
  facts: ExtractedFactsSchema,
  decision: z.object({
    urgency: z.enum(URGENCY_VALUES),
    primaryAction: z.enum(PRIMARY_ACTION_VALUES),
    reasonCodes: z.array(z.string()).max(10),
    approvedExplanationFacts: z.array(z.string()).max(10),
    needsClarification: z.boolean(),
    serviceBriefEligible: z.boolean(),
    urbanCompanyCtaEligible: z.boolean(),
  }),
  safetyStatus: z.enum(["clear", "ambiguous", "emergency"]),
  question: z.string().trim().min(2).max(400),
});

function getClientKey(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`followup:${getClientKey(req)}`);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Too many follow-up requests. Please wait a moment.",
          retryAfterSeconds: rate.retryAfterSeconds,
        },
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid JSON body." } },
      { status: 400 }
    );
  }

  const parsed = FollowUpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Invalid follow-up request.",
        },
      },
      { status: 400 }
    );
  }

  const result = await generateFollowUpAnswer(parsed.data);
  return NextResponse.json(result, { status: 200 });
}
