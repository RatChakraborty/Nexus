import { WORK_KINDS, type Project, type WorkKind } from "@/lib/content/schema";

/** Presentation only: which projects lead the gallery, and the real images shown for them. Facts stay in content/. */
export type Visual = { src: string; width: number; height: number; alt: string; mat: "paper" | "deep" | "dark" | "blue" };

// Products and engineering first, the research-leaning project last.
export const GALLERY: readonly string[] = ["stochastic-inference-engine", "intent", "nautilus", "pact", "nexus", "minerva"];

/** Column spans on the 12-column grid, so rows alternate wide and narrow. */
export const GALLERY_SPAN: Record<string, 5 | 6 | 7> = {
  "stochastic-inference-engine": 7,
  intent: 5,
  nautilus: 5,
  pact: 7,
  nexus: 5,
  minerva: 7,
};

export const VISUALS: Record<string, Visual> = {
  "stochastic-inference-engine": {
    src: "/work/stochastic-inference-engine.png",
    width: 1730,
    height: 570,
    alt: "Simulated price paths and the terminal price distribution, computed live by the library",
    mat: "paper",
  },
  nautilus: { src: "/work/nautilus.png", width: 1200, height: 630, alt: "Nautilus evidence workspace comparing candidate controller traces", mat: "deep" },
  nexus: { src: "/work/nexus.png", width: 780, height: 1186, alt: "The NEXUS conversation panel answering a question about the site", mat: "blue" },
  pact: { src: "/work/pact.png", width: 1440, height: 900, alt: "Pact guided demo at the approval stage", mat: "dark" },
  intent: { src: "/work/intent.png", width: 1280, height: 720, alt: "Intent's build dashboard for a demo ticket: 3 of 3 decisions followed, 4 calls stopped, and the timeline of blocked and allowed changes", mat: "paper" },
  minerva: { src: "/work/minerva.png", width: 1124, height: 800, alt: "Minerva's owl, a line drawing of an owl perched on a branch", mat: "paper" },
  marketbugs: { src: "/work/marketbugs.png", width: 1374, height: 978, alt: "The MarketBugs mascot, a round black bug with yellow antennae", mat: "paper" },
  perimeter: { src: "/work/perimeter.png", width: 2200, height: 1238, alt: "Cover of the Perimeter pitch deck", mat: "paper" },
};

/** The gallery image as a link-preview image, for the projects that have one. */
export function shareImages(slug: string): { url: string; width: number; height: number; alt: string }[] {
  const v = VISUALS[slug];
  return v ? [{ url: v.src, width: v.width, height: v.height, alt: v.alt }] : [];
}

/** What would make a good image, shown until the owner supplies one. */
export const VISUAL_WANTED: Record<string, string> = {};

export type Kind = WorkKind;
export const KINDS: readonly Kind[] = WORK_KINDS;

/** The project's main kind: the label on its card. */
export function kindOf(p: Pick<Project, "kinds">): Kind {
  return p.kinds[0];
}

/** Whether a Work filter lists the project (a project can be in several). */
export function inKind(p: Pick<Project, "kinds">, kind: Kind): boolean {
  return p.kinds.includes(kind);
}

/** A short label from the first two categories. */
export function tagOf(p: Pick<Project, "categories">): string {
  return p.categories.slice(0, 2).join(" / ");
}

export function oneLine(p: Pick<Project, "hook" | "summary">): string {
  return p.hook ?? p.summary.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? p.summary;
}
