import { NextResponse } from "next/server";
import { actionEnvelopeSchema } from "@/lib/actions/schema";
import { localRespond } from "@/lib/assistant/local";
import { clientKey, limitFromEnv, take } from "@/lib/assistant/rate-limit";
import { chatRequestSchema, type ChatResponse } from "@/lib/assistant/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const PER_MINUTE = limitFromEnv(process.env.ASSISTANT_RATE_PER_MINUTE, 8);
const PER_HOUR = limitFromEnv(process.env.ASSISTANT_RATE_PER_HOUR, 60);

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 24_000) return NextResponse.json({ error: "too_large" }, { status: 413 });

  const key = clientKey(request.headers);
  const minute = take(`chat:m:${key}`, PER_MINUTE, 60_000);
  // A question refused by the minute limit was never answered, so it doesn't use up the hour.
  const hour = minute.ok ? take(`chat:h:${key}`, PER_HOUR, 3_600_000) : { ok: true, retryAfter: 0 };
  if (!minute.ok || !hour.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "retry-after": String(Math.max(minute.retryAfter, hour.retryAfter)) } });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request", message: parsed.error.issues[0]?.message }, { status: 400 });
  }

  // Answers come only from the local, keyword-based responder over approved site content.
  const response: ChatResponse = localRespond(parsed.data);

  // Defence in depth: only schema-valid actions leave the server.
  response.actions = response.actions.filter((a) => actionEnvelopeSchema.safeParse(a).success);
  return NextResponse.json(response, { headers: { "cache-control": "no-store" } });
}
