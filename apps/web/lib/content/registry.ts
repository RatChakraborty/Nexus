/**
 * The canonical, validated public content registry. The website and the
 * assistant both read from here; nothing outside this module is public.
 */
import { GALLERY } from "@/lib/work/gallery";
import profileJson from "@content/profile.json";
import experienceJson from "@content/experience/experience.json";
import radioJson from "@content/radio/collection.json";
import radioExample from "@content/radio/example.json";
import filmsJson from "@content/films/collection.json";
import filmsExample from "@content/films/example.json";
import p1 from "@content/projects/stochastic-inference-engine.json";
import p2 from "@content/projects/nautilus.json";
import p3 from "@content/projects/pact.json";
import p4 from "@content/projects/marketbugs.json";
import p5 from "@content/projects/frontendslm.json";
import p6 from "@content/projects/intent.json";
import p7 from "@content/projects/assembly-snake.json";
import p8 from "@content/projects/nexus.json";
import p9 from "@content/projects/minerva.json";
import p10 from "@content/projects/insight.json";
import p11 from "@content/projects/asl-translation-benchmark.json";
import p12 from "@content/projects/molecular-embeddings.json";
import p13 from "@content/projects/greek-linguistic-evolution.json";
import p14 from "@content/projects/perimeter.json";
import p15 from "@content/projects/exodus.json";
import p16 from "@content/projects/halo.json";
import resumesJson from "@content/resumes.json";
import perimeterJson from "@content/perimeter/page.json";
import weeklyJson from "@content/weekly/log.json";
import {
  experienceSchema,
  filmsSchema,
  profileSchema,
  projectSchema,
  perimeterPageSchema,
  radioSchema,
  resumesSchema,
  type Experience,
  type Films,
  type Profile,
  type Project,
  type PerimeterPage,
  type Radio,
  type Resumes,
  weeklySchema,
  type Weekly,
  type WeeklyEntry,
} from "./schema";

export const RAW_PROJECTS: unknown[] = [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16];

function parse<T>(label: string, schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const detail = result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    throw new Error(`Invalid content in ${label}: ${detail}`);
  }
  return result.data;
}

export function validateProjects(raw: unknown[]): Project[] {
  const projects = raw.map((p, i) => parse<Project>(`project #${i}`, projectSchema, p));
  const seen = new Set<string>();
  for (const p of projects) {
    if (seen.has(p.slug)) throw new Error(`Duplicate project slug "${p.slug}"`);
    seen.add(p.slug);
  }
  return projects.sort((a, b) => a.order - b.order);
}

/** Every committed project, validated (used by tests and content checks). */
export const allProjects: Project[] = validateProjects(RAW_PROJECTS);

/**
 * Projects marked "needs-owner" (for example, a collaborator's repository that needs permission) stay off
 * public pages and out of the assistant until approved. NEXUS_SHOW_UNREVIEWED=1 shows them for local review.
 */
export const showUnreviewed = process.env.NEXUS_SHOW_UNREVIEWED === "1";
export const projects: Project[] = allProjects.filter((p) => showUnreviewed || p.review.status !== "needs-owner");
export const profile: Profile = parse("profile.json", profileSchema, profileJson);
/** The bio split at blank lines; the first paragraph doubles as the page description. */
export const bioParagraphs = profile.summary.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
export const profileDescription = bioParagraphs[0];
export const experience: Experience = parse("experience.json", experienceSchema, experienceJson);
export const resumes: Resumes = parse("resumes.json", resumesSchema, resumesJson);
export const perimeterPage: PerimeterPage = parse("perimeter/page.json", perimeterPageSchema, perimeterJson);

/** Where a project lives on the site: its own page if it has one, otherwise its case study. */
export function projectHref(p: Pick<Project, "slug" | "page">): string {
  return p.page ?? `/work/${p.slug}`;
}
for (const track of resumes.tracks) {
  for (const entry of track.sections.flatMap((s) => s.entries)) {
    if (entry.projectSlug && !allProjects.some((p) => p.slug === entry.projectSlug)) {
      throw new Error(`résumé ${track.id} references unknown project ${entry.projectSlug}`);
    }
  }
}
export function getResumeTrack(id: string) {
  return resumes.tracks.find((t) => t.id === id);
}

export const weekly: Weekly = parse("weekly/log.json", weeklySchema, weeklyJson);

/** One item on the Weekly page: an entry from weekly/log.json, or an event from experience.json. */
export type Update = Pick<WeeklyEntry, "id" | "date" | "kind" | "title" | "summary" | "links" | "projectSlug">;

/** Everything on the Weekly page, newest first. Experience events are included so they never need entering twice. */
export const updates: Update[] = (() => {
  const own = weekly.entries.map((e) => ({ ...e }));
  const ids = new Set(own.map((e) => e.id));
  const fromEvents: Update[] = experience.events
    .filter((e) => !ids.has(e.id) && !weekly.exclude.includes(e.id))
    .map((e) => ({ id: e.id, date: e.date, kind: e.kind === "hackathon" ? "hackathon" : "news", title: e.title, summary: e.summary, links: [], projectSlug: e.projectSlug }));
  const key = (d: string) => (d.length === 7 ? `${d}-00` : d);
  return [...own, ...fromEvents].sort((a, b) => key(b.date).localeCompare(key(a.date)) || a.title.localeCompare(b.title));
})();

/** "12 Dec 2026" for a full date, "Dec 2026" for a month. */
export function formatDate(d: string): string {
  if (d.length === 7) return formatMonth(d);
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

{
  const seen = new Set<string>();
  for (const e of weekly.entries) {
    if (seen.has(e.id)) throw new Error(`Duplicate weekly entry id "${e.id}"`);
    seen.add(e.id);
    if (e.projectSlug && !allProjects.some((p) => p.slug === e.projectSlug)) {
      throw new Error(`weekly entry ${e.id} references unknown project ${e.projectSlug}`);
    }
  }
}

for (const id of weekly.exclude) {
  if (!experience.events.some((e) => e.id === id)) throw new Error(`weekly exclude lists unknown event ${id}`);
}

for (const event of experience.events) {
  if (event.projectSlug && !allProjects.some((p) => p.slug === event.projectSlug)) {
    throw new Error(`experience event ${event.id} references unknown project ${event.projectSlug}`);
  }
}

/** Example fixtures are only ever shown when explicitly enabled, with a visible banner. */
export const previewFixtures = process.env.NEXUS_PREVIEW_FIXTURES === "1";

const realRadio = parse<Radio>("radio/collection.json", radioSchema, radioJson);
const realFilms = parse<Films>("films/collection.json", filmsSchema, filmsJson);
const exampleRadio = parse<Radio>("radio/example.json", radioSchema, radioExample);
const exampleFilms = parse<Films>("films/example.json", filmsSchema, filmsExample);

export const radio: Radio & { isExample: boolean } =
  realRadio.stations.length === 0 && previewFixtures ? { ...exampleRadio, isExample: true } : { ...realRadio, isExample: false };
export const films: Films & { isExample: boolean } =
  realFilms.diary.length === 0 && previewFixtures ? { ...exampleFilms, isExample: true } : { ...realFilms, isExample: false };

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}

/** Projects listed under Work. Those with their own page (Perimeter) live only there. */
export const workProjects = projects.filter((p) => !p.page);
/** Featured projects: the six on the home page and on /work, in the order shown there. */
export const featuredProjects = GALLERY.map((slug) => projects.find((p) => p.slug === slug)).filter((p): p is Project => p !== undefined);
export const archiveProjects = workProjects.filter((p) => !p.featured);

export const STATUS_LABEL: Record<Project["status"], string> = {
  completed: "Completed",
  experimental: "Experimental",
  "in-progress": "In progress",
  planned: "Planned",
  archived: "Archive",
};

export function formatMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}
