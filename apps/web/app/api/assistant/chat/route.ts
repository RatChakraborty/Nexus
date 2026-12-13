import { NextResponse } from "next/server";
import { actionEnvelopeSchema } from "@/lib/actions/schema";
import { isModelConfigured, modelRespond } from "@/lib/assistant/claude";
import { localRespond } from "@/lib/assistant/local";
import { clientKey, take } from "@/lib/assistant/rate-limit";
import { chatRequestSchema, type ChatResponse } from "@/lib/assistant/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const PER_MINUTE = Number(process.env.ASSISTANT_RATE_PER_MINUTE || 8);
const PER_HOUR = Number(process.env.ASSISTANT_RATE_PER_HOUR || 60);
/** Model calls per instance per day; beyond this the local responder answers. */
const DAILY_MODEL_CAP = Number(process.env.ASSISTANT_DAILY_MODEL_CAP || 400);

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 24_000) return NextResponse.json({ error: "too_large" }, { status: 413 });

  const key = clientKey(request.headers);
  const minute = take(`chat:m:${key}`, PER_MINUTE, 60_000);
  const hour = take(`chat:h:${key}`, PER_HOUR, 3_600_000);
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

  const requestId = `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  let response: ChatResponse;
  const useModel = process.env.ASSISTANT_DISABLE_MODEL !== "1" && isModelConfigured() && take("chat:model:day", DAILY_MODEL_CAP, 86_400_000).ok;
  if (useModel) {
    try {
      response = await modelRespond(parsed.data, requestId);
    } catch (err) {
      // Never log conversation content; log only the failure class.
      console.error("assistant model call failed:", (err as Error).name);
      response = localRespond(parsed.data);
    }
  } else {
    response = localRespond(parsed.data);
  }

  // Defence in depth: only schema-valid actions leave the server.
  response.actions = response.actions.filter((a) => actionEnvelopeSchema.safeParse(a).success);
  return NextResponse.json(response, { headers: { "cache-control": "no-store" } });
}
