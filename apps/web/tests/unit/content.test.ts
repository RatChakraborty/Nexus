import { describe, expect, it } from "vitest";
import { RAW_PROJECTS, experience, profile, projects, validateProjects } from "@/lib/content/registry";
import { filmsSchema, radioSchema } from "@/lib/content/schema";

describe("content registry", () => {
  it("validates every committed project with unique slugs", () => {
    expect(projects.length).toBe(RAW_PROJECTS.length);
    expect(new Set(projects.map((p) => p.slug)).size).toBe(projects.length);
  });

  it("requires context and a source for every quantitative result", () => {
    for (const p of projects) for (const r of p.results) {
      expect(r.context.length).toBeGreaterThan(10);
      expect(r.source.length).toBeGreaterThan(0);
    }
  });

  it("only links over https", () => {
    for (const l of [...profile.links, ...projects.flatMap((p) => p.links)]) expect(l.href.startsWith("https://")).toBe(true);
  });

  it("rejects an invalid project", () => {
    const bad = { ...(RAW_PROJECTS[0] as object), slug: "Not A Slug" };
    expect(() => validateProjects([bad])).toThrow(/slug/);
  });

  it("rejects duplicate slugs", () => {
    expect(() => validateProjects([RAW_PROJECTS[0], RAW_PROJECTS[0]])).toThrow(/Duplicate/);
  });

  it("rejects results without measurement context", () => {
    const p = structuredClone(RAW_PROJECTS[0]) as { results: { context: string }[] };
    p.results[0].context = "";
    expect(() => validateProjects([p])).toThrow();
  });

  it("does not publish invented education or employment", () => {
    expect(experience.education).toEqual([]);
    expect(experience.experience).toEqual([]);
  });

  it("rejects non-Spotify radio links and dangling film references", () => {
    expect(radioSchema.safeParse({ intro: null, spotifyProfile: null, stations: [{ id: "a", frequency: "88.1", title: "x", kind: "album", spotifyUrl: "https://evil.example/album/123", note: null, artwork: null }] }).success).toBe(false);
    expect(filmsSchema.safeParse({ intro: null, letterboxdUsername: null, nowScreening: "missing", favorites: [], diary: [], collections: [] }).success).toBe(false);
  });
});
