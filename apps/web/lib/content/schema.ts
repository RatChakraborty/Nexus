import { z } from "zod";
import { RESUME_TRACKS } from "./resume-tracks";

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must be kebab-case");
const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "expected YYYY-MM");
const httpsUrl = z.url({ protocol: /^https$/ });

/** The Work page filters (besides "All"). A project can be in several. */
export const WORK_KINDS = ["Research", "AI & ML", "Software"] as const;
export type WorkKind = (typeof WORK_KINDS)[number];

export const reviewSchema = z.object({
  status: z.enum(["draft", "needs-owner", "approved"]),
  note: z.string(),
});

// External links must be HTTPS; files hosted on this site use a root-relative path.
const sitePath = z.string().regex(/^\/[\w./-]+$/, "expected an https URL or a /path on this site");
export const linkSchema = z.object({
  label: z.string().min(1),
  href: z.union([httpsUrl, sitePath]),
  kind: z.enum(["repository", "demo", "paper", "docs", "deck", "github", "linkedin", "x", "email", "other"]),
});

export const projectStatus = z.enum(["completed", "experimental", "in-progress", "planned", "archived"]);
export type ProjectStatus = z.infer<typeof projectStatus>;

export const demoProvenance = z.enum(["live", "recorded", "illustrative", "planned"]);

export const projectSchema = z
  .object({
    slug,
    title: z.string().min(1),
    summary: z.string().min(20).max(320),
    /** One memorable line for recruiters, shown large on the home and work pages. */
    hook: z.string().min(10).max(110).optional(),
    status: projectStatus,
    statusNote: z.string().optional(),
    /** A project with its own page (outside /work) links there instead of to a case study. */
    page: z.string().regex(/^\/[\w-]+$/).optional(),
    featured: z.boolean(),
    order: z.number().int().positive(),
    updated: yearMonth,
    categories: z.array(z.string()).min(1),
    /** Which Work filters list the project; the first is the label shown on its card and decides its home-page column. */
    kinds: z
      .array(z.enum(WORK_KINDS))
      .min(1)
      .refine((k) => new Set(k).size === k.length, "a kind is listed twice"),
    technologies: z.array(z.string()).min(1),
    problem: z.string().min(1),
    approach: z.array(z.string()).min(1),
    architecture: z
      .object({ text: z.string(), flow: z.array(z.string()).min(2).optional() })
      .nullable(),
    contribution: z.string().nullable(),
    decisions: z.array(z.object({ title: z.string(), body: z.string() })),
    challenges: z.array(z.string()),
    results: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
        // Quantitative claims need measurement context and a source.
        context: z.string().min(10),
        source: z.string().min(1),
      }),
    ),
    limitations: z.array(z.string()),
    testEvidence: z.string().nullable(),
    links: z.array(linkSchema),
    demo: z
      .object({ id: z.enum(["stochastic-simulation"]), provenance: demoProvenance, label: z.string() })
      .nullable(),
    collaborators: z.array(z.string()),
    sources: z.array(z.string()),
    /** False shows source files as plain text, e.g. when they are not on the repository's main branch. */
    linkSources: z.boolean().default(true),
    /** An invitation shown at the end of the case study, pointing to a page on this site. */
    cta: z.object({ text: z.string().min(5), label: z.string().min(2), href: z.string().regex(/^\/[\w-]*$/) }).optional(),
    review: reviewSchema,
  })
  .strict();
export type Project = z.infer<typeof projectSchema>;

export const profileSchema = z
  .object({
    name: z.string(),
    shortName: z.string(),
    pronouns: z.string().nullable(),
    role: z.string(),
    /** One short line shown large on the home page. */
    headline: z.string().max(400).optional(),
    summary: z.string(),
    interests: z.array(z.string()),
    location: z.string().nullable(),
    /** What Ratul is working on now, shown on the home and About pages. */
    current: z.object({ text: z.string().min(10), href: z.string().regex(/^\/[\w./-]*$/) }).nullable(),
    /** Published email addresses, the preferred one first. */
    emails: z.array(z.string().email()).default([]),
    links: z.array(linkSchema),
    resumePdf: z.string().regex(/^\/[\w./-]+\.pdf$/).nullable(),
    review: reviewSchema,
  })
  .strict();
export type Profile = z.infer<typeof profileSchema>;

export const experienceSchema = z
  .object({
    education: z.array(
      z.object({ id: z.string(), institution: z.string(), degree: z.string(), period: z.string(), notes: z.array(z.string()).default([]) }),
    ),
    experience: z.array(
      z.object({ id: z.string(), organization: z.string(), href: z.string().url().optional(), title: z.string(), period: z.string(), highlights: z.array(z.string()) }),
    ),
    events: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        kind: z.enum(["hackathon", "research", "award", "talk", "paper", "other"]),
        date: yearMonth,
        summary: z.string(),
        projectSlug: slug.optional(),
      }),
    ),
    skills: z.array(z.object({ group: z.string(), items: z.array(z.string()).min(1) })),
    review: reviewSchema,
  })
  .strict();
export type Experience = z.infer<typeof experienceSchema>;

const spotifyUrl = z
  .string()
  .regex(/^https:\/\/open\.spotify\.com\/(playlist|album|track|artist|episode|show)\/[A-Za-z0-9]{22}(\?.*)?$/, "must be an open.spotify.com URL");

export const stationSchema = z.object({
  id: slug,
  frequency: z.string().regex(/^\d{2,3}\.\d$/),
  title: z.string(),
  kind: z.enum(["playlist", "album", "track", "artist", "episode", "show"]),
  spotifyUrl: spotifyUrl.nullable(),
  note: z.string().nullable(),
  artwork: z.string().nullable(),
});
export type Station = z.infer<typeof stationSchema>;

export const radioSchema = z.object({
  intro: z.string().nullable(),
  spotifyProfile: z
    .string()
    .regex(/^https:\/\/open\.spotify\.com\/user\/[A-Za-z0-9._-]{1,64}$/, "must be an open.spotify.com/user/ profile URL")
    .nullable(),
  stations: z.array(stationSchema),
  review: reviewSchema.optional(),
});
export type Radio = z.infer<typeof radioSchema>;

export const filmSchema = z.object({
  id: slug,
  title: z.string(),
  year: z.number().int().min(1870).max(2100),
  director: z.string().nullable(),
  rating: z.number().min(0.5).max(5).multipleOf(0.5).nullable(),
  watched: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  note: z.string().nullable(),
  letterboxdUrl: z.string().regex(/^https:\/\/letterboxd\.com\//).nullable(),
  /** Poster art served by Letterboxd's image CDN; without it a typographic poster is drawn. */
  poster: z.string().regex(/^https:\/\/a\.ltrbxd\.com\/[^\s"'<>]+$/).nullable().optional(),
});
export type Film = z.infer<typeof filmSchema>;

export const filmsSchema = z
  .object({
    intro: z.string().nullable(),
    letterboxdUsername: z.string().regex(/^[A-Za-z0-9_]{2,40}$/).nullable(),
    nowScreening: slug.nullable(),
    favorites: z.array(slug),
    diary: z.array(filmSchema),
    collections: z.array(z.object({ id: slug, title: z.string(), filmIds: z.array(slug), note: z.string().nullable() })),
    review: reviewSchema.optional(),
  })
  .superRefine((value, ctx) => {
    const ids = new Set(value.diary.map((f) => f.id));
    const refs = [...value.favorites, ...value.collections.flatMap((c) => c.filmIds)];
    if (value.nowScreening) refs.push(value.nowScreening);
    for (const ref of refs) {
      if (!ids.has(ref)) ctx.addIssue({ code: "custom", message: `unknown film id "${ref}"` });
    }
  });
export type Films = z.infer<typeof filmsSchema>;

export const resumesSchema = z
  .object({
    intro: z.string(),
    defaultTrack: z.enum(RESUME_TRACKS),
    tracks: z
      .array(
        z
          .object({
            id: z.enum(RESUME_TRACKS),
            label: z.string(),
            blurb: z.string(),
            // Owner's choice: no downloadable résumé for now. A per-role PDF can be added here later.
            pdf: z.string().regex(/^\/[\w./-]+\.pdf$/).nullable(),
            sections: z.array(
              z.object({
                heading: z.string(),
                entries: z.array(z.object({ title: z.string(), projectSlug: slug.optional(), period: z.string(), bullets: z.array(z.string()).min(1) })).min(1),
              }),
            ),
            skills: z.array(z.object({ group: z.string(), items: z.array(z.string()).min(1) })),
          })
          .strict(),
      )
      .min(1),
    review: reviewSchema,
  })
  .strict()
  .superRefine((v, ctx) => {
    const ids = v.tracks.map((t) => t.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "duplicate résumé track" });
    if (!ids.includes(v.defaultTrack)) ctx.addIssue({ code: "custom", message: "defaultTrack is not one of the tracks" });
  });
export type Resumes = z.infer<typeof resumesSchema>;
export type ResumeTrack = Resumes["tracks"][number];

export const perimeterPageSchema = z
  .object({
    tagline: z.string(),
    meta: z.array(z.string()),
    founders: z.array(z.string()).min(1),
    problem: z.object({ title: z.string(), points: z.array(z.string()) }),
    comparison: z.object({ title: z.string(), rows: z.array(z.tuple([z.string(), z.string()])) }),
    product: z.object({ title: z.string(), body: z.string() }),
    howItWorks: z.object({ flow: z.array(z.string()).min(2), safe: z.string(), unsafe: z.string(), note: z.string() }),
    demo: z
      .array(z.object({ id: z.enum(["allowed", "blocked", "learned"]), label: z.string(), title: z.string(), request: z.string(), verdict: z.string(), caption: z.string() }))
      .length(3),
    principles: z.array(z.tuple([z.string(), z.string()])),
    market: z.object({ value: z.string(), label: z.string(), note: z.string() }),
    raise: z.object({ amount: z.string(), uses: z.array(z.string()).min(1), bottleneck: z.string() }),
    building: z.array(z.tuple([z.string(), z.enum(["Built", "In development", "Planned"])])),
    audience: z.array(z.string()),
    audienceNote: z.string(),
    pricing: z.object({ title: z.string(), rows: z.array(z.tuple([z.string(), z.string()])) }),
    fit: z.object({ before: z.array(z.string()), with: z.string() }),
    closing: z.string(),
    deck: z.string().regex(/^\/[\w./-]+\.pdf$/),
    review: reviewSchema,
  })
  .strict();
export type PerimeterPage = z.infer<typeof perimeterPageSchema>;

const isoDate = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/, "expected YYYY-MM-DD or YYYY-MM");

/** The Weekly page: weekly builds, hackathon projects and news, added over time. */
export const weeklySchema = z
  .object({
    intro: z.string().nullable(),
    /** Ids of experience events to leave off the Weekly page (they stay on About). */
    exclude: z.array(slug).default([]),
    entries: z.array(
      z
        .object({
          id: slug,
          date: isoDate,
          kind: z.enum(["weekly", "hackathon", "news"]),
          title: z.string().min(1).max(120),
          summary: z.string().min(1).max(600),
          links: z.array(linkSchema).default([]),
          projectSlug: slug.optional(),
        })
        .strict(),
    ),
    review: reviewSchema,
  })
  .strict();
export type Weekly = z.infer<typeof weeklySchema>;
export type WeeklyEntry = Weekly["entries"][number];
