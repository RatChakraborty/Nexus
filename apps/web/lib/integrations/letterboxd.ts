/**
 * Letterboxd diary sync from the public RSS feed (letterboxd.com/<user>/rss/).
 * The username comes from content/films (LETTERBOXD_USERNAME overrides it). Parsing is
 * deliberately strict: entries that do not validate are dropped, and review text is never read.
 */
import { z } from "zod";

export const feedEntrySchema = z.object({
  title: z.string().min(1).max(300),
  year: z.number().int().min(1870).max(2100).nullable(),
  rating: z.number().min(0.5).max(5).nullable(),
  watched: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  rewatch: z.boolean(),
  liked: z.boolean(),
  poster: z.string().regex(/^https:\/\/a\.ltrbxd\.com\/[^\s"'<>]+$/).nullable(),
  url: z.string().regex(/^https:\/\/letterboxd\.com\/[A-Za-z0-9_]+\/film\/[a-z0-9-]+\/(\d+\/)?$/),
});
export type FeedEntry = z.infer<typeof feedEntrySchema>;

function decode(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .trim();
}

function tag(block: string, name: string): string | null {
  const escaped = name.replace(":", "\\:");
  const m = block.match(new RegExp(`<${escaped}>([\\s\\S]*?)</${escaped}>`));
  return m ? decode(m[1]) : null;
}

/** Parse a Letterboxd RSS document into validated, de-duplicated diary entries (review text is not ingested). */
export const FEED_LIMIT = 50;

function posterFrom(description: string | null): string | null {
  const m = description?.match(/<img src="(https:\/\/a\.ltrbxd\.com\/[^"\s<>]+)"/);
  return m ? m[1] : null;
}

export function parseLetterboxdRss(xml: string, limit = FEED_LIMIT): FeedEntry[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  const out: FeedEntry[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const title = tag(item, "letterboxd:filmTitle");
    if (!title) continue; // lists and other non-diary items
    const yearRaw = tag(item, "letterboxd:filmYear");
    const ratingRaw = tag(item, "letterboxd:memberRating");
    const candidate = {
      title,
      year: yearRaw ? Number(yearRaw) : null,
      rating: ratingRaw ? Number(ratingRaw) : null,
      watched: tag(item, "letterboxd:watchedDate"),
      rewatch: tag(item, "letterboxd:rewatch") === "Yes",
      liked: tag(item, "letterboxd:memberLike") === "Yes",
      poster: posterFrom(tag(item, "description")),
      url: tag(item, "link") ?? "",
    };
    const parsed = feedEntrySchema.safeParse(candidate);
    if (!parsed.success) continue;
    const key = `${parsed.data.url}|${parsed.data.watched}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(parsed.data);
    if (out.length >= limit) break;
  }
  return out;
}

type Snapshot = { entries: FeedEntry[]; fetchedAt: string };
let lastGood: Snapshot | null = null;

export async function fetchLetterboxdDiary(username: string, fetchImpl: typeof fetch = fetch): Promise<{ status: "fresh" | "stale" | "unavailable"; snapshot: Snapshot | null }> {
  if (!/^[A-Za-z0-9_]{2,40}$/.test(username)) return { status: "unavailable", snapshot: null };
  try {
    const res = await fetchImpl(`https://letterboxd.com/${username}/rss/`, {
      headers: { accept: "application/rss+xml" },
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 3600 },
    } as RequestInit);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const entries = parseLetterboxdRss(await res.text());
    if (entries.length === 0 && lastGood) return { status: "stale", snapshot: lastGood };
    lastGood = { entries, fetchedAt: new Date().toISOString() };
    return { status: "fresh", snapshot: lastGood };
  } catch {
    return lastGood ? { status: "stale", snapshot: lastGood } : { status: "unavailable", snapshot: null };
  }
}
