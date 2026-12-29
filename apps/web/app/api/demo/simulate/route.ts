import { NextResponse } from "next/server";
import { clientKey, take } from "@/lib/assistant/rate-limit";
import { simulationParamsSchema, simulationResultSchema } from "@/lib/demo/params";
import { readJson } from "@/lib/request-body";

export const runtime = "nodejs";
export const maxDuration = 20;

const PER_MINUTE = Number(process.env.DEMO_RATE_PER_MINUTE || 10);

/** The eleven parameters take about 200 bytes. */
const MAX_BODY_BYTES = 2_000;

/** Validates parameters, applies quotas, and forwards to the bounded Python simulation service. */
export async function POST(request: Request) {
  const base = process.env.SIMULATION_API_URL;
  if (!base) return NextResponse.json({ error: "demo_unavailable" }, { status: 503 });

  const key = clientKey(request.headers);
  const limit = take(`demo:${key}`, PER_MINUTE, 60_000);
  if (!limit.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "retry-after": String(limit.retryAfter) } });

  const body = await readJson(request, MAX_BODY_BYTES);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.error === "too_large" ? 413 : 400 });
  const parsed = simulationParamsSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_parameters", message: parsed.error.issues[0]?.message }, { status: 422 });
  }

  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/simulate`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(process.env.SIMULATION_SHARED_SECRET ? { "x-nexus-key": process.env.SIMULATION_SHARED_SECRET } : {}) },
      body: JSON.stringify(parsed.data),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (res.status === 504) return NextResponse.json({ error: "timeout" }, { status: 504 });
    if (res.status === 503) return NextResponse.json({ error: "busy", message: "The simulation service is busy. Try again shortly." }, { status: 503 });
    if (!res.ok) return NextResponse.json({ error: "service_error", message: "The simulation service rejected the run." }, { status: 502 });
    const result = simulationResultSchema.safeParse(await res.json());
    if (!result.success) return NextResponse.json({ error: "bad_response", message: "The simulation service returned an unexpected response." }, { status: 502 });
    return NextResponse.json(result.data, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const timeout = (err as Error).name === "TimeoutError";
    return NextResponse.json({ error: timeout ? "timeout" : "unreachable" }, { status: timeout ? 504 : 502 });
  }
}
