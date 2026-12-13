import { NextResponse } from "next/server";
import { fetchLetterboxdDiary } from "@/lib/integrations/letterboxd";

export const revalidate = 3600;

export async function GET() {
  const username = process.env.LETTERBOXD_USERNAME;
  if (!username) return NextResponse.json({ status: "disabled" });
  const { status, snapshot } = await fetchLetterboxdDiary(username);
  return NextResponse.json({ status, snapshot });
}
