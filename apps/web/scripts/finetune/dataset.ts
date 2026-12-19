/**
 * Builds supervised examples for fine-tuning the on-device model to reword the
 * site's checked answers faithfully. Each example is exactly what the browser
 * sends (system prompt + question + answer to rewrite); the target is a
 * template rewording that uses only facts in that answer, names Ratul, and
 * never says "I" or "he". Three projects and some question phrasings are held
 * out entirely, so the test split measures generalisation.
 */
import { experience, formatMonth, profile, projects, STATUS_LABEL } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import { planDeviceAnswer } from "@/lib/assistant/device/plan";

export const HELD_OUT_PROJECTS = ["minerva", "greek-linguistic-evolution", "pact"];

type Example = { split: "train" | "test"; kind: string; slug: string | null; q: string; messages: { role: string; content: string }[]; target: string; reference: string };

const name = profile.shortName;
const sentences = (t: string) => t.match(/[^.!?]+[.!?]+(\s|$)/g)?.map((s) => s.trim()) ?? [t];
const lcFirst = (s: string) => (/^(A|An) |^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const dot = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

function statusLine(p: Project): string {
  const st = { completed: "complete", experimental: "experimental", "in-progress": "still in progress", planned: "planned", archived: "archived" }[p.status];
  return `It's ${st}${p.statusNote ? ` (${p.statusNote.toLowerCase()})` : ""}.`;
}

/** Content written in the first person becomes third person, naming Ratul. */
const thirdPerson = (t: string) => t.replace(/\bmy own\b/g, `${name}'s own`).replace(/\bmy\b/g, `${name}'s`);

export function describeTarget(p: Project, v: number): string {
  const [first, ...rest] = sentences(thirdPerson(p.summary));
  const lead = /^(A|An) /.test(first) ? `${p.title} is ${lcFirst(first)}` : `${p.title}: ${first}`;
  const parts = [lead, ...rest, statusLine(p)];
  if (p.results[0]) parts.push(`One documented result is ${p.results[0].label.toLowerCase()}: ${p.results[0].value}.`);
  if (v % 3 === 1) parts.push(`It's one of ${name}'s projects; the page has the details.`);
  return parts.join(" ");
}

export function limitationsTarget(p: Project, v: number): string {
  const lims = p.limitations.slice(0, 3).map(dot);
  if (!lims.length) return `No limitations are recorded for ${p.title}.`;
  return [v % 2 ? `The main caveats for ${p.title}:` : `${p.title} has a few limitations.`, ...lims].join(" ");
}

export function architectureTarget(p: Project, v: number): string {
  if (!p.architecture) return `${p.title}, in brief: ${dot(p.approach[0])}`;
  if (!p.architecture.flow) return `Here's how ${p.title} works. ${dot(p.architecture.text)}`;
  const flow = `In order: ${p.architecture.flow.join(", then ")}.`;
  return v % 2 ? `Here's how ${p.title} works. ${dot(p.architecture.text)} ${flow}` : `${p.title} works in steps. ${flow} ${dot(p.architecture.text)}`;
}

const T = {
  describe: { train: ["Tell me about {T}", "What is {T}?", "Can you explain {T}?", "What's {T} about?", "Give me an overview of {T}"], test: ["I'd like to know more about {T}", "Describe {T} for me"] },
  limitations: { train: ["What are the limitations of {T}?", "What are the weaknesses of {T}?", "Any caveats with {T}?"], test: ["What's missing from {T}?"] },
  architecture: { train: ["How does {T} work?", "What's the architecture of {T}?", "How is {T} designed?"], test: ["Explain the design of {T}"] },
};

const CURRENT = { train: ["What is he working on right now?", "What is Ratul doing currently?", "What's Ratul up to these days?", "What is she working on at the moment?", "What are they working on currently?", "What's he up to right now?"], test: ["What is Ratul working on now?", "What keeps Ratul busy at the moment?"] };
const EVENTS = { train: ["What hackathons has he done?", "Has Ratul won any competitions?", "Which hackathons did Ratul take part in?", "Any awards or prizes?"], test: ["Tell me about Ratul's hackathons"] };
const ABOUT = { train: ["Where does Ratul study?", "What is Ratul's background?", "Tell me about his education", "What research does Ratul do?", "Who is Ratul?", "What degree is Ratul doing?"], test: ["What university does Ratul go to?", "What's Ratul's academic background?"] };

export function currentTarget(): string {
  const c = profile.current!.text.replace(/^Since ([A-Z][a-z]+ \d{4}), co-founding/, `Since $1, ${name} has been co-founding`);
  return dot(c);
}

export function eventsTarget(): string {
  return [`${name} has taken part in these:`, ...experience.events.map((e) => `${e.title}, ${formatMonth(e.date)}: ${dot(e.summary)}`)].join(" ");
}

export function aboutTarget(v: number): string {
  const edu = experience.education.map((e) => `${name} is studying for a ${e.degree} at ${e.institution} (${e.period.toLowerCase()}).`);
  const roles = experience.experience.map((e) => `${e.title} at ${e.organization}, ${e.period}`);
  const parts = v % 2 ? [...edu, `Research and roles: ${roles.join("; ")}.`] : [`${profile.name}: ${dot(profile.role)}`, ...edu, `Research and roles: ${roles.join("; ")}.`];
  parts.push("No industry employment is listed beyond that.");
  return parts.join(" ");
}

export function buildExamples(): Example[] {
  const out: Example[] = [];
  const add = (split: Example["split"], kind: string, slug: string | null, q: string, target: string, expectSources?: string[]) => {
    const plan = planDeviceAnswer({ messages: [{ role: "user", text: q }], pathname: "/", actionResults: [] });
    if (!plan.prompt || !plan.reference) return;
    if (expectSources && JSON.stringify(plan.base.explain?.sources) !== JSON.stringify(expectSources)) return;
    out.push({ split, kind, slug, q, messages: plan.prompt, target, reference: plan.reference });
  };
  for (const p of projects) {
    const held = HELD_OUT_PROJECTS.includes(p.slug);
    for (const [kind, sets] of Object.entries(T)) {
      for (const split of ["train", "test"] as const) {
        sets[split].forEach((tpl, i) => {
          const q = tpl.replace("{T}", p.title);
          const target = kind === "describe" ? describeTarget(p, i) : kind === "limitations" ? limitationsTarget(p, i) : architectureTarget(p, i);
          add(held || split === "test" ? "test" : "train", kind, p.slug, q, target, [p.slug]);
        });
      }
    }
  }
  for (const split of ["train", "test"] as const) {
    CURRENT[split].forEach((q) => add(split, "current", null, q, currentTarget()));
    EVENTS[split].forEach((q) => add(split, "events", null, q, eventsTarget()));
    ABOUT[split].forEach((q, i) => add(split, "about", null, q, aboutTarget(i)));
  }
  return out;
}

export { STATUS_LABEL };
