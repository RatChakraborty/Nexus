import { NextResponse } from "next/server";
import { actionEnvelopeSchema } from "@/lib/actions/schema";
import { localRespond } from "@/lib/assistant/local";
import { clientKey, take } from "@/lib/assistant/rate-limit";
import { chatRequestSchema, type ChatResponse } from "@/lib/assistant/types";
import { readJson } from "@/lib/request-body";

export const runtime = "nodejs";
export const maxDuration = 30;

const PER_MINUTE = Number(process.env.ASSISTANT_RATE_PER_MINUTE || 8);
const PER_HOUR = Number(process.env.ASSISTANT_RATE_PER_HOUR || 60);

const MAX_BODY_BYTES = 24_000;

export async function POST(request: Request) {
  const key = clientKey(request.headers);
  const minute = take(`chat:m:${key}`, PER_MINUTE, 60_000);
  const hour = take(`chat:h:${key}`, PER_HOUR, 3_600_000);
  if (!minute.ok || !hour.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "retry-after": String(Math.max(minute.retryAfter, hour.retryAfter)) } });
  }

  const body = await readJson(request, MAX_BODY_BYTES);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.error === "too_large" ? 413 : 400 });
  const parsed = chatRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request", message: parsed.error.issues[0]?.message }, { status: 400 });
  }

  // Answers come only from the local, keyword-based responder over approved site content.
  const response: ChatResponse = localRespond(parsed.data);

  // Defence in depth: only schema-valid actions leave the server.
  response.actions = response.actions.filter((a) => actionEnvelopeSchema.safeParse(a).success);
  return NextResponse.json(response, { headers: { "cache-control": "no-store" } });
}
