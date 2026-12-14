import { films } from "@/lib/content/registry";
import { NextResponse } from "next/server";
import { isModelConfigured } from "@/lib/assistant/claude";

export const dynamic = "force-dynamic";

/** Reports which optional services are configured. Never reveals values. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    assistant: isModelConfigured() && process.env.ASSISTANT_DISABLE_MODEL !== "1" ? "model" : "local",
    simulation: Boolean(process.env.SIMULATION_API_URL),
    letterboxd: Boolean(process.env.LETTERBOXD_USERNAME || (!films.isExample && films.letterboxdUsername)),
  });
}
