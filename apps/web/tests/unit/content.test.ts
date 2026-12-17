import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RAW_PROJECTS, allProjects, experience, profile, projects, resumes, validateProjects } from "@/lib/content/registry";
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
    for (const l of [...profile.links, ...allProjects.flatMap((p) => p.links)]) expect(/^(https:\/\/|\/)/.test(l.href)).toBe(true);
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

  it("publishes email only where Ratul chose (profile.emails) and the phone number only in the résumé PDFs", () => {
    expect(profile.emails[0]).toBe("ratulc@andrew.cmu.edu");
    const all = JSON.stringify({ profile: { ...profile, emails: [] }, experience, allProjects, resumes });
    expect(all).not.toMatch(/\(408\)|498-3371/);
    expect(all).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });

  it("offers each résumé version as a PDF on this site", () => {
    expect(resumes.tracks.map((t) => t.id).sort()).toEqual(["general", "ml", "research", "swe"]);
    for (const t of resumes.tracks) {
      expect(t.pdf).toBe(`/resume/ratul-chakraborty-resume-${t.id}.pdf`);
      expect(existsSync(join(__dirname, "../../public", t.pdf!))).toBe(true);
    }
    expect(profile.resumePdf).toBeNull();
  });

  it("only links to files that exist on this site", async () => {
    const { existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    for (const l of allProjects.flatMap((p) => p.links).filter((x) => x.href.startsWith("/"))) {
      expect(existsSync(join(process.cwd(), "public", l.href))).toBe(true);
    }
  });

  it("routes projects with their own page there, and everything else to a case study", async () => {
    const { projectHref, perimeterPage } = await import("@/lib/content/registry");
    const { existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    for (const p of allProjects) expect(projectHref(p)).toBe(p.page ?? `/work/${p.slug}`);
    expect(allProjects.find((p) => p.slug === "perimeter")?.page).toBe("/perimeter");
    expect(existsSync(join(process.cwd(), "public", perimeterPage.deck))).toBe(true);
  });

  it("marks projects without a public repository as private", () => {
    for (const p of allProjects.filter((x) => !x.links.some((l) => l.kind === "repository"))) {
      if (p.slug === "nexus" || p.slug === "perimeter") continue;
      expect(p.limitations.join(" ")).toMatch(/Private project|No public repository/);
    }
  });

  it("rejects non-Spotify radio links and dangling film references", () => {
    expect(radioSchema.safeParse({ intro: null, spotifyProfile: null, stations: [{ id: "a", frequency: "88.1", title: "x", kind: "album", spotifyUrl: "https://evil.example/album/123", note: null, artwork: null }] }).success).toBe(false);
    expect(filmsSchema.safeParse({ intro: null, letterboxdUsername: null, nowScreening: "missing", favorites: [], diary: [], collections: [] }).success).toBe(false);
  });
});
