/**
 * Builds the approved, public knowledge the assistant may use. Everything here
 * comes from the validated content registry; nothing else reaches a visitor.
 */
import { experience, films, perimeterPage, profile, projectHref, projects, radio, resumes, STATUS_LABEL, formatDate, formatMonth, updates } from "@/lib/content/registry";
import { aboutOwner } from "./third-person";
import type { Source } from "./types";

export const SOURCE_INDEX: Record<string, Source> = Object.fromEntries([
  ...projects.map((p) => [p.slug, { id: p.slug, title: p.title, href: projectHref(p) }] as const),
  ["profile", { id: "profile", title: "About", href: "/about" }],
  ["experience", { id: "experience", title: "Experience", href: "/about#experience" }],
  ["resume", { id: "resume", title: "Résumé", href: "/resume" }],
  ["radio", { id: "radio", title: "Radio", href: "/radio" }],
  ["films", { id: "films", title: "Screening Room", href: "/screening-room" }],
  ["contact", { id: "contact", title: "Contact", href: "/contact" }],
  ["weekly", { id: "weekly", title: "Weekly", href: "/weekly" }],
]);

export function resolveSources(ids: string[]): Source[] {
  const seen = new Set<string>();
  const out: Source[] = [];
  for (const id of ids) {
    const s = SOURCE_INDEX[id];
    if (s && !seen.has(id)) {
      seen.add(id);
      out.push(s);
    }
  }
  return out.slice(0, 4);
}

function bullet(items: string[]) {
  return items.map((i) => `  - ${i}`).join("\n");
}

/** A compact, deterministic text rendering of the public registry (deterministic). */
export function buildKnowledge(): string {
  const parts: string[] = [];
  parts.push(
    `[source:profile]\nName: ${profile.name}\nRole: ${profile.role}\nSummary: ${aboutOwner(profile.summary)}\n${profile.current ? `Currently: ${profile.current.text}\n` : ""}Interests: ${profile.interests.join(", ")}\nPublic links: ${profile.links.map((l) => `${l.label} ${l.href}`).join("; ")}`,
  );
  const exp = experience;
  parts.push(
    `[source:experience]\nEducation: ${exp.education.length ? exp.education.map((e) => `${e.degree}, ${e.institution} (${e.period}). ${e.notes.join(" ")}`).join("; ") : "not yet published on this site"}\n` +
      `Research and work experience (nothing else is listed): ${exp.experience.length ? exp.experience.map((e) => `${e.title}, ${e.organization} (${e.period}).\n${bullet(e.highlights)}`).join("\n") : "not yet published on this site"}\n` +
      `Events:\n${bullet(exp.events.map((e) => `${e.title} (${formatMonth(e.date)}): ${e.summary}`))}\n` +
      `Skills:\n${bullet(exp.skills.map((s) => `${s.group}: ${s.items.join(", ")}`))}`,
  );
  parts.push(
    `[source:resume]\nThe résumé comes in versions for different roles, each at /resume/<track>: ${resumes.tracks.map((t) => `${t.id} (${t.label}: ${t.blurb})`).join("; ")}. ` +
      "There is no downloadable résumé file; Ratul shares role-specific versions directly.",
  );
  for (const p of projects) {
    const lines = [
      `[source:${p.slug}] ${p.title}`,
      `Status: ${STATUS_LABEL[p.status]}${p.statusNote ? ` (${p.statusNote})` : ""}. Last updated ${formatMonth(p.updated)}. Featured: ${p.featured ? "yes" : "no"}.`,
      `Summary: ${aboutOwner(p.summary)}`,
      `Technologies: ${p.technologies.join(", ")}`,
      `Problem: ${p.problem}`,
      `Approach:\n${bullet(p.approach)}`,
    ];
    if (p.architecture) lines.push(`Architecture: ${p.architecture.text}${p.architecture.flow ? ` Flow: ${p.architecture.flow.join(" → ")}` : ""}`);
    lines.push(`Personal contribution: ${p.contribution ? aboutOwner(p.contribution) : "not stated in the approved material"}`);
    if (p.collaborators.length) lines.push(`Collaborators: ${p.collaborators.join(", ")}`);
    if (p.decisions.length) lines.push(`Engineering decisions:\n${bullet(p.decisions.map((d) => `${d.title}: ${d.body}`))}`);
    if (p.results.length) lines.push(`Results (with context):\n${bullet(p.results.map((r) => `${r.label}: ${r.value}. ${r.context}`))}`);
    if (p.limitations.length) lines.push(`Limitations:\n${bullet(p.limitations.map(aboutOwner))}`);
    lines.push(`Tests: ${p.testEvidence ?? "no test evidence published"}`);
    if (p.demo) lines.push(`Interactive demo on its page: ${p.demo.label} (${p.demo.provenance} computation).`);
    if (p.slug === "perimeter") {
      const pp = perimeterPage;
      lines.push(
        `Perimeter page (${projectHref(p)}): ${pp.tagline} ${pp.meta.join(". ")}. Founders: ${pp.founders.join(", ")}.`,
        `Product: ${pp.product.body} ${pp.howItWorks.note}`,
        `Principles:\n${bullet(pp.principles.map(([k, v]) => `${k}: ${v}`))}`,
        `What is being built:\n${bullet(pp.building.map(([k, v]) => `${k}: ${v}`))}`,
        `Who it serves:\n${bullet(pp.audience)}`,
        `Pricing model:\n${bullet(pp.pricing.rows.map(([k, v]) => `${k}: ${v}`))}`,
        `Market (as stated in the deck, no source given): ${pp.market.value} ${pp.market.label}. ${pp.market.note}`,
        `Fundraising: planning to raise ${pp.raise.amount}. ${pp.raise.uses.join(" ")} ${pp.raise.bottleneck}`,
        `Pitch deck PDF: ${pp.deck}`,
      );
    }
    lines.push(`Links: ${p.links.map((l) => `${l.label} ${l.href}`).join("; ")}`);
    parts.push(lines.join("\n"));
  }
  parts.push(
    `[source:radio]\n${radio.stations.length && !radio.isExample ? radio.stations.map((s) => `${s.title} (${s.kind})${s.note ? `: ${s.note}` : ""}`).join("\n") : "The music collection has not been published yet."}`,
  );
  parts.push(
    `[source:films]\n${films.diary.length && !films.isExample ? [films.letterboxdUsername ? `On Letterboxd as ${films.letterboxdUsername}. Ratul rates films rather than writing reviews; the Screening Room also shows the 50 most recent diary entries from Letterboxd.` : null, films.favorites.length ? `Four favourite films, in order: ${films.favorites.map((id, i) => { const f = films.diary.find((d) => d.id === id)!; return `${i + 1}. ${f.title} (${f.year}${f.director ? `, ${f.director}` : ""})`; }).join("; ")}.` : null, ...films.diary.filter((f) => !films.favorites.includes(f.id)).map((f) => `${f.title} (${f.year})${f.rating ? `, ${f.rating}/5` : ""}${f.note ? `: ${f.note}` : ""}`)].filter(Boolean).join("\n") : "The film diary has not been published yet."}`,
  );
  parts.push(
    `[source:weekly]\nThe Weekly page (/weekly) lists weekly projects, hackathon projects and news, newest first:\n${bullet(updates.map((u) => `${u.title} (${formatDate(u.date)}, ${u.kind === "weekly" ? "weekly project" : u.kind}): ${u.summary}`))}`,
  );
  parts.push(
    `[source:contact]\nContact details are listed on /contact. Email: ${profile.emails.join(" (preferred), ")}. Public channels: ${profile.links.map((l) => l.label).join(", ")}.`,
  );
  return parts.join("\n\n");
}

let blocks: Record<string, string> | null = null;

/** The knowledge text split by source id, so a caller can pick only the relevant parts. */
export function knowledgeBlocks(): Record<string, string> {
  if (blocks) return blocks;
  blocks = {};
  for (const part of buildKnowledge().split("\n\n")) {
    const m = part.match(/^\[source:([\w-]+)\]/);
    if (m) blocks[m[1]] = part;
  }
  return blocks;
}

/** Approved text for the given sources, each trimmed, for a small model's limited context. */
export function groundingFor(ids: string[], maxPerSource = 1800): string {
  const all = knowledgeBlocks();
  return ids
    .map((id) => all[id])
    .filter((b): b is string => Boolean(b))
    .map((b) => (b.length > maxPerSource ? `${b.slice(0, maxPerSource).replace(/\s+\S*$/, "")} …` : b))
    .join("\n\n");
}
