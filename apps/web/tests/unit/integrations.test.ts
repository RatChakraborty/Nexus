import { describe, expect, it, vi } from "vitest";
import { fetchLetterboxdDiary, parseLetterboxdRss } from "@/lib/integrations/letterboxd";
import { spotifyEmbedUrl } from "@/lib/integrations/spotify";
import { _resetForTests, take } from "@/lib/assistant/rate-limit";

const RSS = `<?xml version="1.0"?><rss><channel>
<item><title>Film A, 1968 - ★★★★★</title><link>https://letterboxd.com/someone/film/film-a/</link>
<letterboxd:watchedDate>2026-11-20</letterboxd:watchedDate><letterboxd:rewatch>No</letterboxd:rewatch>
<letterboxd:filmTitle><![CDATA[Film A & Co]]></letterboxd:filmTitle><letterboxd:filmYear>1968</letterboxd:filmYear><letterboxd:memberRating>5.0</letterboxd:memberRating>
<description><![CDATA[<p>review text that must not be ingested</p>]]></description></item>
<item><title>Duplicate</title><link>https://letterboxd.com/someone/film/film-a/</link><letterboxd:watchedDate>2026-11-20</letterboxd:watchedDate>
<letterboxd:filmTitle>Film A</letterboxd:filmTitle><letterboxd:filmYear>1968</letterboxd:filmYear></item>
<item><title>A list</title><link>https://letterboxd.com/someone/list/x/</link></item>
<item><title>Bad link</title><link>https://evil.example/film/x/</link><letterboxd:filmTitle>X</letterboxd:filmTitle></item>
</channel></rss>`;

describe("letterboxd", () => {
  it("parses diary entries, decodes CDATA, drops lists, bad links and duplicates", () => {
    const entries = parseLetterboxdRss(RSS);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ title: "Film A & Co", year: 1968, rating: 5, watched: "2026-11-20", rewatch: false, liked: false, poster: null });
    expect(JSON.stringify(entries)).not.toContain("review text");
  });
  it("reads the poster (Letterboxd CDN only) and like flag, never the review text, and caps at 50", () => {
    const item = (n: number, img: string) =>
      `<item><link>https://letterboxd.com/someone/film/f-${n}/</link><letterboxd:watchedDate>2026-11-20</letterboxd:watchedDate><letterboxd:filmTitle>F ${n}</letterboxd:filmTitle><letterboxd:filmYear>2001</letterboxd:filmYear><letterboxd:memberLike>Yes</letterboxd:memberLike><description><![CDATA[ <p><img src="${img}"/></p> <p>Loved it, a long review.</p> ]]></description></item>`;
    const good = "https://a.ltrbxd.com/resized/film-poster/1/2/12-f-0-600-0-900-crop.jpg?v=abc";
    const entries = parseLetterboxdRss(`<rss>${item(0, good)}${item(1, "https://evil.example/x.jpg")}${Array.from({ length: 60 }, (_, i) => item(i + 2, good)).join("")}</rss>`);
    expect(entries).toHaveLength(50);
    expect(entries[0]).toMatchObject({ liked: true, poster: good, rating: null });
    expect(entries[1].poster).toBeNull();
    expect(JSON.stringify(entries)).not.toContain("review");
  });
  it("keeps the last good snapshot when the feed fails", async () => {
    const ok = vi.fn().mockResolvedValue(new Response(RSS, { status: 200 }));
    expect((await fetchLetterboxdDiary("someone", ok as unknown as typeof fetch)).status).toBe("fresh");
    const fail = vi.fn().mockRejectedValue(new Error("down"));
    const r = await fetchLetterboxdDiary("someone", fail as unknown as typeof fetch);
    expect(r.status).toBe("stale");
    expect(r.snapshot?.entries).toHaveLength(1);
  });
  it("refuses invalid usernames without fetching", async () => {
    const f = vi.fn();
    expect((await fetchLetterboxdDiary("../etc", f as unknown as typeof fetch)).status).toBe("unavailable");
    expect(f).not.toHaveBeenCalled();
  });
});

describe("spotify", () => {
  it("builds official embed URLs only for open.spotify.com links", () => {
    expect(spotifyEmbedUrl("https://open.spotify.com/album/4LH4d3cOWNNsVw41Gqt2kv?si=x")).toBe("https://open.spotify.com/embed/album/4LH4d3cOWNNsVw41Gqt2kv?utm_source=generator");
    expect(spotifyEmbedUrl("https://evil.example/album/4LH4d3cOWNNsVw41Gqt2kv")).toBeNull();
    expect(spotifyEmbedUrl(null)).toBeNull();
  });
});

describe("rate limit", () => {
  it("limits per key per window", () => {
    _resetForTests();
    const t = 1_000_000;
    expect(take("k", 2, 1000, t).ok).toBe(true);
    expect(take("k", 2, 1000, t).ok).toBe(true);
    expect(take("k", 2, 1000, t).ok).toBe(false);
    expect(take("other", 2, 1000, t).ok).toBe(true);
    expect(take("k", 2, 1000, t + 1001).ok).toBe(true);
  });
});
