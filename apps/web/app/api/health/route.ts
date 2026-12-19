import { films } from "@/lib/content/registry";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Reports which optional services are configured. Never reveals values. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    assistant: "local",
    simulation: Boolean(process.env.SIMULATION_API_URL),
    letterboxd: Boolean(process.env.LETTERBOXD_USERNAME || (!films.isExample && films.letterboxdUsername)),
  });
}
