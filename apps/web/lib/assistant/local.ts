/**
 * Local responder: answers from the content registry with keyword matching only.
 * Used when no language model is configured or the model is unavailable. It never
 * generates facts; every sentence is assembled from approved records.
 */
import { experience, featuredProjects, films, formatDate, formatMonth, getProject, projectHref, resumes, profile, projects, radio, STATUS_LABEL, updates } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import { CASE_STUDY_SECTIONS, type Action, type ActionEnvelope } from "@/lib/actions/schema";
import { resolveSources } from "./knowledge";
import { aboutOwner } from "./third-person";
import { correctTypos } from "./typos";
import type { ChatRequest, ChatResponse } from "./types";

/** Whole words, singular or plural. A trailing * marks a stem: "negotiat*" also matches "negotiation". */
const ALIASES: Record<string, string[]> = {
  "stochastic-inference-engine": ["stochastic", "simulat*", "monte carlo", "gbm", "brownian", "merton", "jump", "sde", "calibrat*", "mcmc", "quant", "quantitative", "finance", "inference engine", "demo"],
  nautilus: ["nautilus", "robot*", "underwater", "auv", "vehicle", "controller", "muse", "meta hackathon", "fault"],
  pact: ["pact", "commerce", "ecommerce", "negotiat*", "paypal", "payment", "contract", "agreement", "buyer", "seller"],
  marketbugs: ["marketbugs", "market bugs", "bug", "debug*", "fault localization", "localisation", "gemma*", "preregist*", "null result"],
  frontendslm: ["frontendslm", "front end slm", "frontend", "ui architect", "design critic", "qwen*", "slm", "small model", "small language model", "language model", "interface generation"],
  intent: ["intent", "jira", "forge", "codegeist", "atlassian", "spec", "claude code"],
  "assembly-snake": ["assembly", "snake", "emulator"],
  exodus: ["exodus", "15-112", "15 112", "112", "term project", "video game", "videogame", "game", "fighting", "fighter", "markov", "enemies", "enemy", "opponent", "sentinel", "overseer", "scout", "spacecraft"],
  minerva: ["minerva", "minverva", "multi-agent", "multi agent", "manager model", "specialist", "lora", "full-stack", "full stack", "software engineering system"],
  insight: ["insight", "i n s i g h t", "headset", "visually impaired", "blind", "assistive", "navigation", "yolo*", "lidar", "blue ocean", "entrepreneur*"],
  "asl-translation-benchmark": ["asl", "sign language", "prosthe*", "sccur", "gesture"],
  "molecular-embeddings": ["molecul*", "chemi*", "smiles", "simclr", "published", "publication", "paper"],
  "greek-linguistic-evolution": ["greek", "linguistic*", "language evolution", "word2vec", "corpus"],
  perimeter: ["perimeter", "start-up", "startup", "start up", "company", "founder", "cofounder", "foundry", "agentic security", "ai security", "pitch deck", "deck", "investor"],
  nexus: ["nexus", "this site", "this website", "website", "built you", "how do you work", "how were you", "on-device", "on device", "in the browser", "in my browser", "your model", "smollm", "distill*", "compress*", "quantiz*", "about yourself", "who made you", "your voice"],
};

const FILM_WORDS = ["film", "movie", "cinema", "letterboxd", "screening", "watch", "director", "flick"];
const MUSIC_WORDS = ["music", "radio", "spotify", "song", "album", "listen", "playlist", "musician", "genre"];
const words = (t: string) => new Set(t.split(/\s+/).filter(Boolean));

/** "Undergraduate Researcher in Convex Geometry & ML (advisor: …)" → "undergraduate researcher in convex geometry and machine learning". */
function plainRole(title: string): string {
  return title.replace(/\s*\(.*\)\s*/, "").replace(/\bML\b/g, "machine learning").replace(/\s*&\s*/g, " and ").toLowerCase();
}

/** "Aug 2026 – present" → "August 2026". */
function spokenSince(period: string): string {
  const start = period.split(/\s*[–-]\s*/)[0];
  const months: Record<string, string> = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Sept: "September", Oct: "October", Nov: "November", Dec: "December" };
  return start.replace(/^([A-Z][a-z]+)/, (m) => months[m] ?? m);
}

function listAnd(items: string[]) {
  return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Fixed answers about the Screening Room, assembled only from content/films. */
function filmReply(q: string): string | null {
  const published = films.diary.length > 0 && !films.isExample;
  const favs = published ? films.favorites.map((id) => films.diary.find((f) => f.id === id)!).filter(Boolean) : [];
  const qw = words(q);
  const padded = ` ${q.replace(/\s+/g, " ")} `;
  // Whole-word matches only: "Lana" must not fire on "explanation".
  const named = favs.find((f) => padded.includes(` ${norm(f.title).trim().replace(/\s+/g, " ")} `) || (f.director && [...words(norm(f.director))].some((w) => w.length > 3 && qw.has(w))));
  if (!named && !has(q, FILM_WORDS)) return null;
  const name = profile.shortName;
  if (!published) return "Opening the Screening Room. The film diary hasn't been published yet.";
  if (named) {
    const rank = favs.indexOf(named) + 1;
    return `${named.title} (${named.year}${named.director ? `, directed by ${named.director}` : ""}) is number ${rank} of ${name}'s four favourite films${named.rating ? `, rated ${named.rating} out of 5 on Letterboxd` : ""}. Opening the Screening Room.`;
  }
  const titles = favs.map((f) => `${f.title} (${f.year})`);
  if (has(q, ["review", "rating", "rate ", "rates", "ranked", "rank "])) {
    return `${name} rates films rather than reviewing them, so the Screening Room shows star ratings only. Opening it now.`;
  }
  if (has(q, ["recent", "latest", "last", "lately", "logged", "diary", "this week", "this month"])) {
    return `Opening the Screening Room. Under "Recently logged" are the 50 most recent films from ${name}'s Letterboxd diary, with ratings and watch dates.`;
  }
  if (has(q, ["letterboxd", "profile", "username", "account"]) && films.letterboxdUsername) {
    return `${name} is ${films.letterboxdUsername} on Letterboxd. The Screening Room links to the profile and shows the latest diary entries. Opening it now.`;
  }
  if (favs.length && has(q, ["best", "top", "number one", "all time", "all-time", "greatest"])) {
    return `${name}'s number one is ${titles[0]}. The rest of the top four: ${listAnd(titles.slice(1))}. Opening the Screening Room.`;
  }
  if (favs.length) {
    return `Dimming the lights. ${name}'s four favourite films, in order: ${listAnd(titles)}. Below them in the Screening Room are the 50 most recent films logged on Letterboxd.`;
  }
  return "Opening the Screening Room, the film diary.";
}

/** Fixed answers about the Radio, assembled only from content/radio. */
function musicReply(q: string): string | null {
  const qw = words(q);
  if (!has(q, MUSIC_WORDS) && !["band", "bands", "artist", "artists", "singer"].some((w) => qw.has(w))) return null;
  const stations = radio.isExample ? [] : radio.stations;
  if (!stations.length) {
    return `Opening the Radio. ${profile.shortName}'s music picks haven't been published yet, so there's nothing on air. I'd rather not guess at anyone's taste.`;
  }
  return `Tuning in to the Radio: ${listAnd(stations.map((s) => s.title))}. Nothing plays until you press play.`;
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ");
}

function has(text: string, words: string[]) {
  return words.some((w) => text.includes(w));
}

/** "Hi NEXUS, what is Nautilus?" addresses the guide; it isn't a question about the NEXUS project. */
const VOCATIVE = /^\s*(?:(?:hi|hey|hello|ok|okay|so|yo)\s+)?nexus\s*[,:!-]+\s*|\s*,\s*nexus\s*(?=[?.!]*\s*$)/gi;

/** Whether a project's name appears between word breaks. */
const hasName = (q: string, name: string) => ` ${q.replace(/\s+/g, " ")} `.includes(` ${name} `);

const aliasPatterns = new Map<string, RegExp>();
/** Whether the question uses an alias as a word of its own: "pact" is not in "impact", nor "spec" in "special". */
function hasAlias(q: string, alias: string): boolean {
  let re = aliasPatterns.get(alias);
  if (!re) {
    const body = alias.replace(/\*$/, "");
    // A project's name has no plural: "insights" isn't I.N.S.I.G.H.T.
    const plural = projects.some((p) => p.slug === alias) ? "" : "s?";
    re = new RegExp(`(?<![a-z0-9])${body}${alias.endsWith("*") ? "" : `${plural}(?![a-z0-9])`}`);
    aliasPatterns.set(alias, re);
  }
  return re.test(q);
}

export function scoreProjects(query: string): { project: Project; score: number }[] {
  const q = norm(query.replace(VOCATIVE, " "));
  const tokens = new Set(q.split(/\s+/).filter((t) => t.length > 2));
  return projects
    .map((project) => {
      let score = 0;
      if (hasName(q, project.title.toLowerCase()) || hasName(q, project.slug.replace(/-/g, " "))) score += 8;
      for (const alias of ALIASES[project.slug] ?? []) if (hasAlias(q, alias)) score += alias.includes(" ") ? 4 : 3;
      for (const tech of project.technologies) if (tokens.has(tech.toLowerCase())) score += 1;
      for (const cat of project.categories) if (q.includes(cat.toLowerCase())) score += 1.5;
      return { project, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.project.order - b.project.order);
}

/** The project the conversation is currently about: the open page, else the latest one mentioned. */
function contextProject(req: ChatRequest): Project | undefined {
  const m = req.pathname.match(/^\/work\/([a-z0-9-]+)/);
  const onPage = m ? getProject(m[1]) : projects.find((p) => p.page === req.pathname);
  if (onPage) return onPage;
  for (let i = req.messages.length - 2; i >= 0; i--) {
    const top = scoreProjects(req.messages[i].text)[0];
    if (top && top.score >= 3) return top.project;
  }
  return undefined;
}


// ---- Follow-ups: "tell me more", "the second one", "what about Pact?", "what's it built with?" ----

const lastAssistant = (req: ChatRequest) => [...req.messages].reverse().find((m) => m.role === "assistant")?.text ?? "";
const previousUser = (req: ChatRequest) => req.messages.filter((m) => m.role === "user").at(-2)?.text ?? "";
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Projects named in a text, in order of first mention. */
function mentionedProjects(text: string): Project[] {
  return projects
    .map((p) => ({ p, i: text.search(new RegExp(`(^|[^\\w])${escapeRe(p.title)}($|[^\\w])`, "i")) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.p);
}

/** Favourite films named in a text, in order of first mention. */
function mentionedFilms(text: string) {
  if (films.isExample) return [];
  return films.favorites
    .map((id) => films.diary.find((f) => f.id === id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f))
    .map((f) => ({ f, i: text.indexOf(f.title) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.f);
}

const ORDINALS: [RegExp, number][] = [
  [/\b(first|1st|former)\b/, 0],
  [/\b(second|2nd)\b/, 1],
  [/\b(third|3rd)\b/, 2],
  [/\b(fourth|4th)\b/, 3],
  [/\b(fifth|5th)\b/, 4],
  [/\b(last|latter)\b/, -1],
];
const ORDINAL_FILLER = new Set(
  "what about tell me more open show the one project film movie please and ok okay so is s whats on of that pull up go to take i want see let s lets hear".split(" "),
);
const ORDINAL_WORDS = new Set("first 1st former second 2nd third 3rd fourth 4th fifth 5th last latter".split(" "));

/** "the second one", "open the last one": an index into the previous reply's list, or undefined. */
function ordinalIndex(q: string): number | undefined {
  const toks = q.split(/\s+/).filter(Boolean);
  if (!toks.length || toks.length > 8 || toks.some((t) => !ORDINAL_FILLER.has(t) && !ORDINAL_WORDS.has(t))) return undefined;
  return ORDINALS.find(([re]) => re.test(q))?.[1];
}
const pick = <T,>(items: T[], i: number) => (i < 0 ? items[items.length + i] : items[i]);

const MORE_RE =
  /^(ok |okay |so |and |sure )?(please )?(tell me |give me |say |show me |can you (tell me |say )?)?(some |a bit |a little |a little bit )?(more|go on|keep going|continue|elaborate|what else|anything else|details|more details|go deeper|dig deeper)( on| about)?( it| that| this| this one| that one| the project| this project| that project)?( please)?$/;
const YES_RE = /^(yes|yeah|yep|yup|sure|ok|okay|please|yes please|sure thing|go ahead|go for it|do it)$/;
const CARRY_RE = /^(and |so |ok |okay )?(what about|how about|what of|same for|same with|and)\b/;

const INTENT_WORDS = {
  test: ["test", "tested", "verify", "verified", "coverage"],
  limit: ["limit", "weakness", "caveat", "doesn t", "does not", "missing", "gaps", "shaky", "unfinished", "still have", "lacking", "weak spot", "needs work", "improve", "issues", "downside", "drawback"],
  result: ["result", "number", "metric", "how well", "outcome", "perform"],
  architecture: ["architecture", "how does it work", "how it works", "design", "built", "under the hood"],
  demo: ["run", "demo", "try", "simulate", "simulation"],
  tech: ["tech stack", "stack", "technolog", "programming language", "what language", "which language", "languages", "framework", "libraries", "built with", "written in", "made with"],
  problem: ["what problem", "which problem", "problem does it", "problem it", "motivation", "why did", "why was", "why build", "why make", "why is", "purpose", "goal", "what for", "point of"],
  contribution: ["who built", "who made", "who worked", "teammate", "team", "collaborat", "contribut", "his role", "their role", "ratul s role", "what did ratul do", "what did he do", "solo", "by himself", "on his own"],
  links: ["github", "repo", "repository", "source code", "the code", "link", "paper", "where can i see", "where can i find", "url"],
  status: ["status", "is it finished", "is it done", "is it complete", "still working on", "ongoing", "when was", "when did", "last updated", "how recent", " active"],
};
const hasIntent = (q: string) => Object.values(INTENT_WORDS).some((w) => has(q, w)) || /\bhow (does|do|is)\b.*\b(work|works|built|made)\b/.test(q);

function whichOne(items: string[], kind = "one"): string {
  const or = items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
  return `Which ${kind} do you mean: ${or}? You can name it or say "the second one".`;
}

let counter = 0;
function envelope(action: Action): ActionEnvelope {
  counter = (counter + 1) % 1_000_000;
  return { id: `loc_${Date.now().toString(36)}_${counter}`, action };
}

function listTitles(items: Project[]) {
  const titles = items.map((p) => p.title);
  return titles.length <= 1 ? titles.join("") : `${titles.slice(0, -1).join(", ")} and ${titles[titles.length - 1]}`;
}

const archText = (p: Project) =>
  p.architecture ? `${p.title}, in short: ${p.architecture.flow ? `${p.architecture.flow.join(", then ")}. ` : ""}${p.architecture.text}` : `${p.title}: ${p.approach[0]}`;
const resultsText = (p: Project) =>
  p.results.length ? `${p.title} results: ${p.results.map((r) => `${r.label}, ${r.value}`).join("; ")}. Each one has its measurement context on the page.` : `${p.title} has no quantitative results published.`;
const limitsText = (p: Project) =>
  p.limitations.length ? `Limitations of ${p.title}: ${aboutOwner(p.limitations.slice(0, 3).join(" "))}` : `No limitations are recorded for ${p.title}.`;
// Notes and labels keep their capitals: they hold names ("Halo Competition entries / Dec 2026").
const statusText = (p: Project) => `${STATUS_LABEL[p.status]}${p.statusNote ? ` (${p.statusNote})` : ""}`;

function compareText(a: Project, b: Project): string {
  const shared = a.categories.filter((c) => b.categories.includes(c));
  return [
    `${a.title} and ${b.title}, side by side.`,
    `${a.title}: ${aboutOwner(a.summary)} Status: ${statusText(a)}.`,
    `${b.title}: ${aboutOwner(b.summary)} Status: ${statusText(b)}.`,
    shared.length ? `Both are filed under ${listAnd(shared.map((c) => c.toLowerCase()))}.` : "",
  ].filter(Boolean).join(" ");
}

const WEEKLY_WORDS = ["latest", "newest", "what s new", "whats new", "what is new", "what has been new", "anything new", "new project", "new this", "recent project", "recently", "lately", "this week", "weekly", "news", "updates"];

const PICK_WORDS = ["most interesting", "favorite project", "favourite project", "favorite one", "favourite one", "coolest", "most impressive", "proudest", "proud of", "best project", "where should i start", "where to start", "start with", "which one should", "which project should", "recommend", "must see", "standout", "stand out", "if i only"];

/** The first sentence of a summary, so a list never cuts one off mid-phrase. */
const firstSentence = (t: string) => (t.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? t).trim();

function describe(p: Project): string {
  const status = statusText(p);
  const headline = p.results[0] ? ` One documented result: ${p.results[0].label}, ${p.results[0].value}.` : "";
  return `${p.title}: ${aboutOwner(p.summary)} Status: ${status}.${headline}`;
}

export function localRespond(raw: ChatRequest): ChatResponse {
  // "Tell me about Raul" is a question about Ratul.
  const last = raw.messages[raw.messages.length - 1];
  const req: ChatRequest = { ...raw, messages: [...raw.messages.slice(0, -1), { ...last, text: correctTypos(last.text) }] };
  const text = req.messages[req.messages.length - 1].text;
  const q = norm(text);
  const reply = (r: string, sources: string[], actions: Action[] = [], explain = false): ChatResponse => ({
    reply: r,
    sources: resolveSources(sources),
    actions: actions.map(envelope),
    mode: "local",
    ...(explain ? { explain: { sources } } : {}),
  });

  if (/^\s*(hi|hello|hey|good (morning|afternoon|evening)|yo)\b/.test(q) && q.split(/\s+/).length <= 4) {
    return reply(
      `Hello! I'm NEXUS. I can show you ${profile.shortName}'s projects, explain how they work, or open the résumé. Featured work includes ${listTitles(featuredProjects.slice(0, 3))}. Where would you like to start?`,
      [],
    );
  }

  // "The second one" / "yes" refer to the list in NEXUS's previous reply.
  const prev = lastAssistant(req);
  const listedBefore = prev ? mentionedProjects(prev) : [];
  const ord = prev ? ordinalIndex(q.trim()) : undefined;
  if (ord !== undefined) {
    const p = listedBefore.length >= 2 ? pick(listedBefore, ord) : undefined;
    if (p) return reply(describe(p), [p.slug], [{ type: "open_project", slug: p.slug }], true);
    const fav = pick(mentionedFilms(prev), ord);
    const filmAnswer = fav && mentionedFilms(prev).length >= 2 ? filmReply(norm(fav.title)) : null;
    if (filmAnswer) return reply(filmAnswer, ["films"], [{ type: "open_screening_room" }]);
  }
  if (YES_RE.test(q.trim()) && listedBefore.length >= 2) {
    return reply(whichOne(listedBefore.map((p) => p.title), "project"), listedBefore.map((p) => p.slug));
  }

  if (has(q, ["resume", "r sum", " cv", "curriculum"]) || q.trim() === "cv") {
    const track = has(q, ["swe", "software", "engineer", "full stack", "full-stack", "backend", "frontend"])
      ? "swe"
      : has(q, [" ml", "machine learning", " ai ", "ai role", "data scien"])
        ? "ml"
        : has(q, ["research", "phd", "lab"])
          ? "research"
          : undefined;
    const t = track ? resumes.tracks.find((x) => x.id === track) : undefined;
    const versions = resumes.tracks.map((x) => x.label.toLowerCase()).join(", ");
    return reply(
      t
        ? `Opening the ${t.label.toLowerCase()} version of the résumé. There are also ${versions} versions; switch between them at the top of the page.`
        : `Opening the résumé. ${profile.shortName} keeps a version for each kind of role (${versions}); pick one at the top of the page.`,
      ["resume"],
      [t ? { type: "open_resume", track: t.id } : { type: "open_resume" }],
    );
  }
  if (has(q, ["contact", "email", "reach", "get in touch", "linkedin", "hire"])) {
    const [preferred, ...other] = profile.emails;
    const email = preferred ? ` The best way is email: ${preferred}${other.length ? ` (preferred), or ${listAnd(other)}` : ""}.` : "";
    return reply(`Here's how to get in touch.${email} ${profile.shortName} is also on ${listAnd(profile.links.map((l) => l.label))}.`, ["contact"], [{ type: "show_contact" }]);
  }
  const music = musicReply(q);
  if (music) return reply(music, ["radio"], [{ type: "open_radio" }]);
  const film = filmReply(q);
  if (film) return reply(film, ["films"], [{ type: "open_screening_room" }]);

  const current = contextProject(req);
  const ranked = scoreProjects(text);
  const target = ranked[0]?.score >= 3 ? ranked[0].project : undefined;
  const words_ = q.split(/\s+/).filter(Boolean).length;
  // "What about Pact?" asks the previous question again about a new project.
  const iq = target && !hasIntent(q) && CARRY_RE.test(q.trim()) && words_ <= 8 ? norm(previousUser(req)) : q;
  const onPage = /^\/work\//.test(req.pathname) || projects.some((p) => p.page === req.pathname);
  // After a list of several projects, "it" could be any of them: ask rather than guess.
  const ambiguous = !target && !onPage && listedBefore.length >= 2;
  const open = (p: Project): Action => ({ type: "open_project", slug: p.slug });
  const hl = (section: (typeof CASE_STUDY_SECTIONS)[number]): Action => ({ type: "highlight_section", section });
  const subject = target ?? (ambiguous ? undefined : current);
  const askWhich = () => reply(whichOne(listedBefore.map((p) => p.title), "project"), listedBefore.map((p) => p.slug));

  const wantsMore = MORE_RE.test(q.trim()) || (target !== undefined && /^(tell me |give me )?more (about|on)\b/.test(q.trim()));
  if (wantsMore) {
    if (ambiguous) return askWhich();
    if (subject) {
      const p = subject;
      const said = req.messages.filter((m) => m.role === "assistant").map((m) => m.text).join("\n");
      const stages: [boolean, () => ChatResponse][] = [
        [!said.includes(`${p.title}: ${aboutOwner(p.summary)}`), () => reply(describe(p), [p.slug], [open(p)], true)],
        [p.approach.length > 0 && !said.includes(`How ${p.title} was done:`), () => reply(`How ${p.title} was done: ${p.approach.slice(0, 3).join(" ")}`, [p.slug], [open(p), hl("approach")], true)],
        [p.architecture !== null && !said.includes(`${p.title}, in short:`), () => reply(archText(p), [p.slug], [open(p), hl("architecture")], true)],
        [p.decisions.length > 0 && !said.includes(`Design decisions in ${p.title}:`), () => reply(`Design decisions in ${p.title}: ${p.decisions.slice(0, 2).map((d) => `${d.title}. ${d.body}`).join(" ")}`, [p.slug], [open(p), hl("decisions")], true)],
        [p.results.length > 0 && !said.includes(`${p.title} results:`), () => reply(resultsText(p), [p.slug], [open(p), hl("results")])],
        [p.limitations.length > 0 && !said.includes(`Limitations of ${p.title}:`), () => reply(limitsText(p), [p.slug], [open(p), hl("limitations")], true)],
        [!said.includes(`${p.title} is built with`), () => reply(`${p.title} is built with ${listAnd(p.technologies)}.`, [p.slug], [open(p)])],
      ];
      const next = stages.find(([ok]) => ok);
      if (next) return next[1]();
      return reply(`That's everything the approved material covers on ${p.title}. The full case study is on its page; I can compare it with another project or show you something else.`, [p.slug], [open(p)]);
    }
  }
  if (!target && words_ <= 8 && /\b(open|show|take me to|go to|pull up)\b/.test(q) && /\b(it|that|this|there|that one|this one|the page|its page)\b/.test(q)) {
    if (ambiguous) return askWhich();
    if (current) return reply(`Opening ${current.title}.`, [current.slug], [open(current)]);
  }
  if (!target && /^(so |ok |okay )?(what is|what s|tell me about|explain|describe|summari[sz]e)( it| that| this| that one| this one| that project| this project)$/.test(q.trim())) {
    if (ambiguous) return askWhich();
    if (current) return reply(describe(current), [current.slug], [open(current)], true);
  }
  if (has(q, ["compare", "comparison", "difference", "different", "differ", "versus", " vs ", "similar"])) {
    const strong = ranked.filter((r) => r.score >= 3).map((r) => r.project);
    const pair = strong.length >= 2 ? [strong[0], strong[1]] : strong.length === 1 && !ambiguous && current && current.slug !== strong[0].slug ? [current, strong[0]] : undefined;
    if (pair) return reply(compareText(pair[0], pair[1]), pair.map((p) => p.slug), [{ type: "navigate", route: "/work" }]);
  }
  if (ambiguous && hasIntent(iq) && /\b(it|its|that|this|them|they|one)\b/.test(q)) return askWhich();

  if (subject && has(iq, INTENT_WORDS.test)) {
    return reply(
      subject.testEvidence ? `On ${subject.title}: ${subject.testEvidence}` : `I don't have published test evidence for ${subject.title}.`,
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "evidence" }],
    );
  }
  if (subject && has(iq, INTENT_WORDS.limit)) {
    return reply(
      limitsText(subject),
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "limitations" }],
      true,
    );
  }
  if (subject && has(iq, INTENT_WORDS.result)) {
    return reply(
      resultsText(subject),
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "results" }],
    );
  }
  if (subject && has(iq, INTENT_WORDS.tech)) {
    return reply(`${subject.title} is built with ${listAnd(subject.technologies)}.`, [subject.slug], [open(subject)]);
  }
  if (subject && (has(iq, INTENT_WORDS.architecture) || /\bhow (does|do|is)\b.*\b(work|works|built|made)\b/.test(iq))) {
    return reply(
      archText(subject),
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "architecture" }],
      true,
    );
  }
  if (subject?.demo && has(iq, INTENT_WORDS.demo)) {
    return reply(
      `${subject.title} has a live demo that calls the actual library. I've opened it; set the parameters and press Run.`,
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "demo" }],
    );
  }
  if (subject && has(iq, INTENT_WORDS.problem)) {
    return reply(`The question behind ${subject.title}: ${subject.problem}`, [subject.slug], [open(subject), hl("problem")], true);
  }
  if (subject && has(iq, INTENT_WORDS.contribution)) {
    const who = [subject.contribution ? aboutOwner(subject.contribution) : "", subject.collaborators.length ? `Collaborators: ${listAnd(subject.collaborators)}.` : ""].filter(Boolean).join(" ");
    return reply(who || `The approved material doesn't say who worked on ${subject.title}, so I won't guess.`, [subject.slug], [open(subject)]);
  }
  if (subject && (has(iq, INTENT_WORDS.links) || /\b(repos?|url)\b/.test(iq))) {
    return reply(
      subject.links.length ? `Links for ${subject.title}: ${listAnd(subject.links.map((l) => l.label))}. They're on the project page.` : `There's no public repository or link for ${subject.title}.`,
      [subject.slug],
      [open(subject)],
    );
  }
  if (subject && has(iq, INTENT_WORDS.status)) {
    return reply(`${subject.title} is ${statusText(subject).toLowerCase()}, last updated ${formatMonth(subject.updated)}.`, [subject.slug], [open(subject)]);
  }
  if (target) {
    return reply(describe(target), [target.slug], [{ type: "open_project", slug: target.slug }], true);
  }

  // "Most interesting" asks for one pick: answer with a single project rather than the whole list.
  if (featuredProjects.length && has(q, PICK_WORDS)) {
    const [lead, ...rest] = featuredProjects;
    const others = rest.length ? ` The other featured ${rest.length === 1 ? "project is" : "projects are"} ${listTitles(rest)}.` : "";
    return reply(`The site doesn't rank the projects, but the first featured one is ${lead.title}: ${aboutOwner(firstSentence(lead.summary))}${others}`, [lead.slug], [{ type: "open_project", slug: lead.slug }], true);
  }

  // "What's new?" reads the Weekly page, newest first.
  if (updates.length && has(q, WEEKLY_WORDS)) {
    const top = updates.slice(0, 3).map((u) => `${u.title} (${formatDate(u.date)}): ${aboutOwner(u.summary)}`);
    return reply(`The newest on the Weekly page: ${top.join(" ")}${updates.length > 3 ? " The rest are on the Weekly page." : ""}`, ["weekly"], [{ type: "navigate", route: "/weekly" }]);
  }

  if (profile.current && has(q, ["right now", "currently", "these days", "at the moment", "working on now", "up to"])) {
    const href = profile.current.href;
    const slug = projects.find((p) => projectHref(p) === href)?.slug;
    return reply(
      profile.current.text.replace(/^Currently /, `${profile.shortName} is currently `),
      slug ? [slug] : ["profile"],
      slug ? [{ type: "open_project", slug }] : [],
      true,
    );
  }
  // Personal details that are never published: say so instead of guessing.
  if (/\b(gpa|grades?|salary|paid|pay|age|how old|birthday|phone|number|address|ssn)\b/.test(q) && !target) {
    return reply(
      `That isn't in the approved material, so I won't guess. I can cover ${profile.shortName}'s projects, research and education, or show you how to get in touch.`,
      [],
    );
  }
  if (has(q, ["hackathon", "competition", "codegeist", "award", "prize"])) {
    const hacks = updates.filter((u) => u.kind === "hackathon");
    if (!hacks.length) return reply("No hackathons or competitions have been published on this site yet.", ["weekly"]);
    const list = hacks.map((u) => `${u.title} (${formatDate(u.date)}): ${aboutOwner(u.summary)}`).join(" ");
    return reply(list, ["weekly"], [{ type: "navigate", route: "/weekly" }], true);
  }
  // Whole words only: "role" is inside "controller", and a "case study" isn't about Ratul's studies.
  const qw = ` ${q.replace(/case stud(y|ies)/g, " ").replace(/\s+/g, " ")} `;
  const isEducation = has(qw, ["education", " study", " studies", " studied", " studying", "university", "college", "school", "degree", " major ", "graduat", "coursework", " courses", "class of"]);
  const isResearch = has(qw, ["research", "advisor", "adviser", "professor", "tikhomirov", "convex", "geometry"]);
  // "Show me his work" means projects; "where did he study and work" means roles.
  const isWork = has(qw, ["experience", " worked", "work history", " job", "internship", "employ", "compan", " role", " roles "]) || (isEducation && qw.includes(" work "));
  const isAbout = has(q, ["about him", "about her", "about ratul", "about them", "who is", "who's", "background", "carnegie", "cmu", "introduce", profile.name.toLowerCase(), profile.name.split(" ").at(-1)!.toLowerCase()]) || new RegExp(`\\b${profile.shortName.toLowerCase()}\\b\\W*$`).test(q.trim());
  if (isEducation || isResearch || isWork || isAbout) {
    const name = profile.shortName;
    const edu = experience.education[0];
    const lab = experience.experience.find((e) => /research/i.test(e.title));
    const roles = experience.experience;
    const said: string[] = [];
    if (isEducation && edu) {
      said.push(`${name} is studying for a ${edu.degree.replace(/^B\.S\./, "bachelor's degree")} at ${edu.institution}, ${edu.period.replace(/^Expected /, "graduating in ")}.`);
      // Asked about study and work together: the degree, then the roles, without the course list.
      if (!isWork) for (const n of edu.notes) said.push(`${n.replace(/^Relevant coursework: /, "Courses include ").replace(/^Honors: /, "Honours: ")}.`);
    }
    if (isResearch && lab && !isWork) {
      const advisor = lab.title.match(/advisor: (?:Prof\. )?([^)]+)\)/)?.[1];
      const field = plainRole(lab.title).replace(/^undergraduate researcher in /, "");
      said.push(`${name} has done research in ${field} at Carnegie Mellon${advisor ? ` with Professor ${advisor}` : ""} since ${spokenSince(lab.period)}.`);
      if (!isEducation) for (const h of lab.highlights) said.push(`${name} ${h.charAt(0).toLowerCase()}${h.slice(1)}`);
    }
    if (isWork && roles.length) {
      const list = roles.map((e) => {
        const role = plainRole(e.title);
        return `${/^[aeiou]/.test(role) ? "an" : "a"} ${role} ${/founder/.test(role) ? "of" : "at"} ${e.organization.split(",")[0]} (since ${spokenSince(e.period)})`;
      });
      said.push(`${name} is ${listAnd(list)}. No industry employment is listed beyond that.`);
    }
    if (said.length) return reply(said.join(" "), ["experience"], [{ type: "navigate", route: "/about" }], true);
    // Who Ratul is, in plain sentences (from the bio on the About page).
    const parts = [`${name} studies computational and applied mathematics, statistics and machine learning at Carnegie Mellon.`];
    parts.push(`${name}'s work comes back to two questions: how to make computation faster, especially AI inference, and how to make intelligent systems more reliable and trustworthy.`);
    const startup = roles.find((e) => /founder/i.test(e.title));
    const advisor = lab?.title.match(/advisor: (?:Prof\. )?([^)]+)\)/)?.[1];
    if (lab || startup)
      parts.push(
        `${name} ${[lab ? `does research in convex geometry and machine learning${advisor ? ` with Professor ${advisor}` : ""}` : "", startup ? `is co-founding ${startup.organization}, an AI security start-up` : ""].filter(Boolean).join(", and ")}.`,
      );
    parts.push("The About page has the full story.");
    return reply(parts.join(" "), ["profile", "experience"], [{ type: "navigate", route: "/about" }], true);
  }
  if (has(q, ["project", "work", "portfolio", "built", "show me", "best", "featured", "machine learning", " ml", " ai", "research"])) {
    return reply(
      `Here are the featured projects. ${featuredProjects.map((p) => `${p.title}: ${aboutOwner(p.hook ?? firstSentence(p.summary))}`).join(" ")} Want me to open one?`,
      featuredProjects.map((p) => p.slug),
      [{ type: "navigate", route: "/work" }],
    );
  }

  return reply(
    `I don't have anything about that in the approved material, and I'd rather not guess. I can talk about ${listTitles(featuredProjects.slice(0, 3))}, the background on the About page, or the Radio and Screening Room.`,
    [],
  );
}
