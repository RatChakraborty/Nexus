import { describe, expect, it } from "vitest";
import { RAW_PROJECTS, allProjects, experience, profile, projects, validateProjects } from "@/lib/content/registry";
import { filmsSchema, radioSchema } from "@/lib/content/schema";

describe("content registry", () => {
  it("validates every committed project with unique slugs", () => {
    expect(allProjects.length).toBe(RAW_PROJECTS.length);
    expect(new Set(allProjects.map((p) => p.slug)).size).toBe(allProjects.length);
  });

  it("keeps projects that need owner permission off the public registry", () => {
    for (const p of allProjects.filter((x) => x.review.status === "needs-owner")) {
      expect(projects.some((x) => x.slug === p.slug)).toBe(false);
    }
    expect(projects.some((p) => p.slug === "stochastic-inference-engine")).toBe(true);
  });

  it("requires context and a source for every quantitative result", () => {
    for (const p of allProjects) for (const r of p.results) {
      expect(r.context.length).toBeGreaterThan(10);
      expect(r.source.length).toBeGreaterThan(0);
    }
  });

  it("only links over https", () => {
    for (const l of [...profile.links, ...allProjects.flatMap((p) => p.links)]) expect(l.href.startsWith("https://")).toBe(true);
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

  it("does not publish the phone number or an email address", () => {
    const all = JSON.stringify({ profile, experience, allProjects });
    expect(all).not.toMatch(/\(408\)|498-3371/);
    expect(all).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });

  it("marks projects without a public repository as private", () => {
    for (const p of allProjects.filter((x) => !x.links.some((l) => l.kind === "repository"))) {
      if (p.slug === "nexus") continue;
      expect(p.limitations.join(" ")).toMatch(/Private project/);
    }
  });

  it("rejects non-Spotify radio links and dangling film references", () => {
    expect(radioSchema.safeParse({ intro: null, spotifyProfile: null, stations: [{ id: "a", frequency: "88.1", title: "x", kind: "album", spotifyUrl: "https://evil.example/album/123", note: null, artwork: null }] }).success).toBe(false);
    expect(filmsSchema.safeParse({ intro: null, letterboxdUsername: null, nowScreening: "missing", favorites: [], diary: [], collections: [] }).success).toBe(false);
  });
});
