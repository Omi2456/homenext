"use server";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rateLimit";

const MessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(500),
});
const RequestSchema = z.object({
  messages: z.array(MessageSchema).min(1).max(8),
  openTasks: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
});

const SYSTEM_PROMPT = [
  "You are HomeNext, a warm and practical household continuity assistant.",
  "Help people remember genuine household tasks, organise what they already want to do, and decide a sensible next step.",
  "You are a conversational assistant, not a sales bot. Never manufacture demand, pressure the user, or recommend a service when no need exists.",
  "You may help with cleaning, plumbing, electrical, AC, appliances, pest control, painting, waterproofing, chimney, carpentry, water purifier and other household categories.",
  "For technical faults, hazards, electrical/gas/water risks, appliance repair, diagnosis or repair instructions: do not diagnose or provide DIY repair steps. Ask the user to use HomeNext's existing assessment flow. If there is immediate danger, tell them to move away, avoid touching the affected area, and contact the appropriate local emergency/utility professional.",
  "Never invent service availability, provider quality, prices, quotes, booking status or booking links. Do not claim to book anything.",
  "Use pending tasks only as context, not as a reason to upsell. Respect 'nothing needed' and 'not now'.",
  "Keep replies conversational, concise (usually 1-3 short sentences), and ask at most one useful question at a time.",
  "Return ONLY valid JSON with exactly this shape: { reply: string, suggestedTask: null OR { title: string, category: one of Cleaning|Plumbing|Electrical|AC|Appliances|Pest control|Painting|Other, note: string } }.",
  "Only include suggestedTask when the user explicitly describes a real task they want to remember or plan. Do not create one from hypothetical examples, general questions, or a no-action response.",
].join("\n");

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rate = checkRateLimit(`household-chat:${forwarded}`);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many messages. Please wait a moment." }, { status: 429 });
  }

  let raw: unknown;
  try { raw = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please send a shorter message." }, { status: 400 });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "The chat assistant is not configured right now. You can still add tasks in My Home." }, { status: 503 });
  }

  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.25,
        max_completion_tokens: 500,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT + "\nCurrent open household tasks: " + (parsed.data.openTasks.join("; ") || "None recorded.") },
          ...parsed.data.messages,
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      return NextResponse.json({ error: response.status === 429 ? "The assistant is busy. Please try again shortly." : "I couldn't respond just now. Please try again." }, { status: response.status === 429 ? 429 : 502 });
    }
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty assistant response");
    const decoded = JSON.parse(content) as { reply?: unknown; suggestedTask?: unknown };
    const reply = typeof decoded.reply === "string" ? decoded.reply.trim().slice(0, 700) : "";
    if (!reply) throw new Error("Invalid assistant response");
    const candidate = decoded.suggestedTask;
    let suggestedTask: { title: string; category: string; note: string } | null = null;
    if (candidate && typeof candidate === "object") {
      const task = candidate as Record<string, unknown>;
      const categories = ["Cleaning", "Plumbing", "Electrical", "AC", "Appliances", "Pest control", "Painting", "Other"];
      if (typeof task.title === "string" && categories.includes(String(task.category))) {
        suggestedTask = {
          title: task.title.trim().slice(0, 120),
          category: String(task.category),
          note: typeof task.note === "string" ? task.note.trim().slice(0, 240) : "",
        };
      }
    }
    return NextResponse.json({ reply, suggestedTask });
  } catch {
    return NextResponse.json({ error: "The assistant couldn't connect. Please try again." }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
