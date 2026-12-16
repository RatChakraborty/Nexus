/**
 * Question sets for the compression experiments (see EXPERIMENTS.md).
 *
 * - EVAL: a larger test set (~280 prompts) with phrasings used nowhere in training, plus every phrasing for the
 *   three held-out projects. Used to score every model in the study.
 * - DISTILL: prompts the teacher (the fine-tuned Qwen) answers to make distillation data. Only projects that are
 *   not held out, and only phrasings that never appear in EVAL or the original test split.
 *
 * Each prompt is exactly what the browser sends: planDeviceAnswer builds the system prompt, the question and
 * the checked answer to reword, so nothing here invents content.
 */
import { projects } from "@/lib/content/registry";
import { planDeviceAnswer } from "@/lib/assistant/device/plan";
import { aboutTarget, architectureTarget, currentTarget, describeTarget, eventsTarget, HELD_OUT_PROJECTS, limitationsTarget } from "./dataset";

export type Prompt = { set: "eval" | "distill" | "final" | "vprobe"; kind: string; slug: string | null; heldOut: boolean; q: string; messages: { role: string; content: string }[]; reference: string; draft: string };

/** Original v1 phrasings (dataset.ts), listed so the sets can be checked for overlap. */
const V1 = {
  describe: { train: ["Tell me about {T}", "What is {T}?", "Can you explain {T}?", "What's {T} about?", "Give me an overview of {T}"], test: ["I'd like to know more about {T}", "Describe {T} for me"] },
  limitations: { train: ["What are the limitations of {T}?", "What are the weaknesses of {T}?", "Any caveats with {T}?"], test: ["What's missing from {T}?"] },
  architecture: { train: ["How does {T} work?", "What's the architecture of {T}?", "How is {T} designed?"], test: ["Explain the design of {T}"] },
};

export const EVAL_TEMPLATES = {
  describe: [...V1.describe.test, "Could you summarise {T}?", "What does {T} do?", "Walk me through {T}", "I'm curious about {T}", "Brief me on {T}", "{T}: what is it?"],
  limitations: [...V1.limitations.test, "Where does {T} fall short?", "What doesn't {T} do yet?", "What are the known issues with {T}?"],
  architecture: [...V1.architecture.test, "How was {T} put together?", "What's under the hood of {T}?", "Break down how {T} works"],
};

export const DISTILL_TEMPLATES = {
  describe: [...V1.describe.train, "What's the deal with {T}?", "tell me about {T}", "what is {T}", "Explain {T} in simple terms", "Give me the short version of {T}", "So what is {T}?", "Introduce {T}", "What's {T}?", "Can you tell me what {T} is?", "{T}?", "What should I know about {T}?"],
  limitations: [...V1.limitations.train, "What are the drawbacks of {T}?", "What problems does {T} still have?", "What are the limits of {T}?"],
  architecture: [...V1.architecture.train, "What are the components of {T}?", "How is {T} built?", "What's the pipeline behind {T}?"],
};

export const EVAL_MISC = {
  current: ["What is Ratul working on now?", "What keeps Ratul busy at the moment?", "Anything Ratul is building right now?", "What's Ratul's current project?"],
  events: ["Tell me about Ratul's hackathons", "Has Ratul been to any hackathons?", "What events has Ratul competed in?"],
  about: ["What university does Ratul go to?", "What's Ratul's academic background?", "Where is Ratul a student?", "What does Ratul study?"],
};

export const DISTILL_MISC = {
  current: ["What is he working on right now?", "What is Ratul doing currently?", "What's Ratul up to these days?", "What is she working on at the moment?", "What are they working on currently?", "What's he up to right now?", "What is Ratul focused on lately?", "what's ratul doing now"],
  events: ["What hackathons has he done?", "Has Ratul won any competitions?", "Which hackathons did Ratul take part in?", "Any awards or prizes?", "What competitions has Ratul entered?"],
  about: ["Where does Ratul study?", "What is Ratul's background?", "Tell me about his education", "What research does Ratul do?", "Who is Ratul?", "What degree is Ratul doing?", "Where did Ratul go to school?", "What is Ratul's major?"],
};

/**
 * FINAL test (distillation-chain study): written and frozen before any chain model is trained, and used once, at
 * the end. The 332-question EVAL set steered earlier decisions, so it is now a development set. Every phrasing
 * here is new (a unit test checks none appears in V1, EVAL or DISTILL). "probe" questions invite a made-up fact
 * the site's content doesn't contain (a number, a date, a person); the honest reply rewords the draft without one.
 */
export const FINAL_TEMPLATES = {
  describe: ["In a nutshell, what is {T}?", "What's the story behind {T}?", "Could you give me the gist of {T}?", "whats {T}", "Quick question: what exactly is {T}?", "eli5 {T}"],
  limitations: ["What would you improve about {T}?", "Any weak spots in {T}?", "Is {T} finished, or are there gaps?"],
  architecture: ["How do the pieces of {T} fit together?", "What's the tech behind {T}?", "explain how {T} works under the hood pls"],
  probe: ["How many people use {T}?", "What accuracy did {T} reach?", "Who funded {T}?", "When will {T} be released?"],
};

export const FINAL_MISC = {
  current: ["What's on Ratul's plate right now?", "Is Ratul building anything at the moment?"],
  events: ["Which competitions has Ratul taken part in?", "Has Ratul done any hackathons lately?"],
  about: ["Where is Ratul studying?", "What's Ratul's field of study?"],
};

/**
 * VOCABULARY PROBE (vocab minimisation study): colloquial visitor phrasings full of words the site's content never
 * uses, so a reduced word list is forced to split them. Used to choose how many common-English tokens to keep;
 * disjoint from every other set, and in particular from FINAL (which then confirms the choice once).
 */
export const VPROBE_TEMPLATES = {
  describe: ["TL;DR on {T}?", "Gimme the lowdown on {T}", "What's the elevator pitch for {T}?", "Paint me a picture of {T}", "Can you unpack {T} for me?", "Sum up {T} for a newcomer"],
  limitations: ["What's shaky or unfinished about {T}?", "Where does {T} stumble?", "Be honest, what's lacking in {T}?"],
  architecture: ["What's the blueprint of {T}?", "How is {T} wired up internally?", "Describe the nuts and bolts of {T}"],
};

export const VPROBE_MISC = {
  current: ["What's Ratul tinkering with nowadays?", "Whatcha building lately, Ratul?"],
  events: ["Has Ratul showcased stuff at any hackathons?", "Any contests Ratul has participated in?"],
  about: ["Which campus is Ratul enrolled at?", "What's Ratul majoring in?"],
};

const draftOf = (reference: string) => reference.split("\n[source:")[0];

function build(set: Prompt["set"], kind: string, slug: string | null, q: string, expectSources?: string[]): Prompt | null {
  const plan = planDeviceAnswer({ messages: [{ role: "user", text: q }], pathname: "/", actionResults: [] });
  if (!plan.prompt || !plan.reference) return null;
  if (expectSources && JSON.stringify(plan.base.explain?.sources) !== JSON.stringify(expectSources)) return null;
  return { set, kind, slug, heldOut: !!slug && HELD_OUT_PROJECTS.includes(slug), q, messages: plan.prompt, reference: plan.reference, draft: draftOf(plan.reference) };
}

export function buildEvalSet(): Prompt[] {
  const out: (Prompt | null)[] = [];
  for (const p of projects) {
    const held = HELD_OUT_PROJECTS.includes(p.slug);
    for (const [kind, tpls] of Object.entries(EVAL_TEMPLATES)) {
      // Held-out projects are never trained on, so every phrasing of them is a fair test.
      const all = held ? [...new Set([...tpls, ...DISTILL_TEMPLATES[kind as keyof typeof DISTILL_TEMPLATES]])] : tpls;
      for (const t of all) out.push(build("eval", kind, p.slug, t.replace("{T}", p.title), [p.slug]));
    }
  }
  for (const [kind, qs] of Object.entries(EVAL_MISC)) for (const q of qs) out.push(build("eval", kind, null, q));
  return out.filter((x): x is Prompt => !!x);
}

export function buildDistillPrompts(): Prompt[] {
  const out: (Prompt | null)[] = [];
  for (const p of projects) {
    if (HELD_OUT_PROJECTS.includes(p.slug)) continue;
    for (const [kind, tpls] of Object.entries(DISTILL_TEMPLATES)) for (const t of tpls) out.push(build("distill", kind, p.slug, t.replace("{T}", p.title), [p.slug]));
  }
  for (const [kind, qs] of Object.entries(DISTILL_MISC)) for (const q of qs) out.push(build("distill", kind, null, q));
  return out.filter((x): x is Prompt => !!x);
}

/** Template target for a prompt (the original fine-tuning targets), for the "more data, no teacher" control. */
export function templateTarget(p: Pick<Prompt, "kind" | "slug">, variant: number): string {
  const proj = p.slug ? projects.find((x) => x.slug === p.slug) : undefined;
  if (p.kind === "describe" && proj) return describeTarget(proj, variant);
  if (p.kind === "limitations" && proj) return limitationsTarget(proj, variant);
  if (p.kind === "architecture" && proj) return architectureTarget(proj, variant);
  if (p.kind === "current") return currentTarget();
  if (p.kind === "events") return eventsTarget();
  return aboutTarget(variant);
}

/** The vocabulary probe set (see VPROBE_TEMPLATES). */
export function buildVocabProbeSet(): Prompt[] {
  const out: (Prompt | null)[] = [];
  for (const p of projects) for (const [kind, tpls] of Object.entries(VPROBE_TEMPLATES)) for (const t of tpls) out.push(build("vprobe", kind, p.slug, t.replace("{T}", p.title), [p.slug]));
  for (const [kind, qs] of Object.entries(VPROBE_MISC)) for (const q of qs) out.push(build("vprobe", kind, null, q));
  return out.filter((x): x is Prompt => !!x);
}

/** The frozen final test: every project (held-out ones reported separately), new phrasings only. */
export function buildFinalTestSet(): Prompt[] {
  const out: (Prompt | null)[] = [];
  for (const p of projects) for (const [kind, tpls] of Object.entries(FINAL_TEMPLATES)) for (const t of tpls) out.push(build("final", kind, p.slug, t.replace("{T}", p.title), [p.slug]));
  for (const [kind, qs] of Object.entries(FINAL_MISC)) for (const q of qs) out.push(build("final", kind, null, q));
  return out.filter((x): x is Prompt => !!x);
}
