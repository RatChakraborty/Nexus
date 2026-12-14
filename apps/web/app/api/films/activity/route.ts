import { NextResponse } from "next/server";
import { films } from "@/lib/content/registry";
import { fetchLetterboxdDiary } from "@/lib/integrations/letterboxd";

// Rendered per request so a failed fetch at build time is never frozen into a static response.
// The feed fetch itself is cached for an hour, and successful responses are cached at the edge.
export const dynamic = "force-dynamic";

export async function GET() {
  const username = process.env.LETTERBOXD_USERNAME || (films.isExample ? null : films.letterboxdUsername);
  if (!username) return NextResponse.json({ status: "disabled" });
  const { status, snapshot } = await fetchLetterboxdDiary(username);
  const cache = status === "fresh" ? "public, s-maxage=3600, stale-while-revalidate=86400" : "no-store";
  return NextResponse.json({ status, snapshot }, { headers: { "cache-control": cache } });
}
