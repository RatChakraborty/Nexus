import { describe, expect, it } from "vitest";
import { getProject, profile, projects } from "@/lib/content/registry";
import { GALLERY, GALLERY_SPAN, KINDS, VISUAL_WANTED, VISUALS, inKind, kindOf, oneLine } from "@/lib/work/gallery";

describe("work gallery", () => {
  it("leads with six real projects, each with an image or a stated need", () => {
    expect(GALLERY).toHaveLength(6);
    for (const slug of GALLERY) {
      expect(getProject(slug), slug).toBeDefined();
      expect(Boolean(VISUALS[slug]) || Boolean(VISUAL_WANTED[slug]), slug).toBe(true);
      expect(GALLERY_SPAN[slug], slug).toBeDefined();
    }
  });

  it("pairs card widths so each row fills twelve columns", () => {
    const spans = GALLERY.map((s) => GALLERY_SPAN[s]);
    for (let i = 0; i < spans.length; i += 2) expect(spans[i] + spans[i + 1]).toBe(12);
  });

  it("gives every image alt text and a file under /work", () => {
    for (const [slug, v] of Object.entries(VISUALS)) {
      expect(v.alt.length, slug).toBeGreaterThan(10);
      expect(v.src).toMatch(/^\/work\/[\w-]+\.png$/);
    }
  });

  it("lists exactly the intended projects under each Work filter", () => {
    const under = (k: (typeof KINDS)[number]) => projects.filter((p) => inKind(p, k)).map((p) => p.slug).sort();
    expect(under("Research")).toEqual(
      ["asl-translation-benchmark", "frontendslm", "greek-linguistic-evolution", "marketbugs", "minerva", "molecular-embeddings"].sort(),
    );
    expect(under("AI & ML")).toEqual(
      ["asl-translation-benchmark", "frontendslm", "halo", "insight", "marketbugs", "minerva", "molecular-embeddings", "nautilus", "nexus", "pact", "perimeter"].sort(),
    );
    expect(under("Software")).toEqual(
      ["assembly-snake", "exodus", "halo", "insight", "intent", "nautilus", "nexus", "pact", "perimeter", "stochastic-inference-engine"].sort(),
    );
    // "All" is every project once; every project is under at least one filter, and its card label is one of its kinds.
    expect(new Set(projects.map((p) => p.slug)).size).toBe(projects.length);
    for (const p of projects) {
      expect(p.kinds.length, p.slug).toBeGreaterThan(0);
      expect(p.kinds, p.slug).toContain(kindOf(p));
    }
  });

  it("uses the hook, or else the first sentence, as the one-line description", () => {
    for (const p of projects) {
      const line = oneLine(p);
      expect(line.length).toBeGreaterThan(0);
      if (p.hook) expect(line).toBe(p.hook);
    }
  });

  it("opens the home page with a bio that names Perimeter, so it can link there", () => {
    expect(profile.headline).toMatch(/^I study math and machine learning at Carnegie Mellon/);
    expect(profile.headline).toContain("Perimeter");
  });
});
