/**
 * Local responder: answers from the content registry with keyword matching only.
 * Used when no language model is configured or the model is unavailable. It never
 * generates facts; every sentence is assembled from approved records.
 */
import { experience, featuredProjects, films, formatMonth, getProject, projectHref, resumes, profile, projects, radio, STATUS_LABEL } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import type { Action, ActionEnvelope } from "@/lib/actions/schema";
import { resolveSources } from "./knowledge";
import type { ChatRequest, ChatResponse } from "./types";

const ALIASES: Record<string, string[]> = {
  "stochastic-inference-engine": ["stochastic", "simulation", "simulate", "monte carlo", "gbm", "brownian", "merton", "jump", "sde", "calibration", "mcmc", "quant", "finance", "inference engine", "demo"],
  nautilus: ["nautilus", "robot", "robotics", "underwater", "auv", "vehicle", "controller", "muse", "meta hackathon", "fault"],
  pact: ["pact", "commerce", "negotiat", "paypal", "payment", "contract", "agreement", "buyer", "seller"],
  marketbugs: ["marketbugs", "market bugs", "bug", "debug", "fault localization", "localisation", "gemma", "preregist", "null result"],
  frontendslm: ["frontendslm", "front end slm", "frontend", "ui architect", "design critic", "qwen", "slm", "small model", "small language model", "language model", "interface generation"],
  intent: ["intent", "jira", "forge", "codegeist", "atlassian", "spec", "claude code"],
  "assembly-snake": ["assembly", "snake", "emulator"],
  exodus: ["exodus", "15-112", "15 112", "112", "term project", "video game", "game", "fighting", "fighter", "markov", "enemies", "enemy", "opponent", "sentinel", "overseer", "scout", "spacecraft"],
  minerva: ["minerva", "minverva", "multi-agent", "multi agent", "manager model", "specialist", "lora", "full-stack", "full stack", "software engineering system"],
  insight: ["insight", "i n s i g h t", "headset", "visually impaired", "blind", "assistive", "navigation", "yolo", "lidar", "blue ocean", "entrepreneur"],
  "asl-translation-benchmark": ["asl", "sign language", "prosthe", "sccur", "gesture"],
  "molecular-embeddings": ["molecul", "chemi", "smiles", "simclr", "published", "publication", "paper"],
  "greek-linguistic-evolution": ["greek", "linguistic", "language evolution", "word2vec", "corpus"],
  perimeter: ["perimeter", "start-up", "startup", "start up", "company", "founder", "foundry", "agentic security", "ai security", "pitch deck", "deck", "investor"],
  nexus: ["nexus", "this site", "this website", "website", "built you", "how do you work", "how were you"],
};

const FILM_WORDS = ["film", "movie", "cinema", "letterboxd", "screening", "watch", "director", "flick"];
const MUSIC_WORDS = ["music", "radio", "spotify", "song", "album", "listen", "playlist", "musician", "genre"];
const words = (t: string) => new Set(t.split(/\s+/).filter(Boolean));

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

export function scoreProjects(query: string): { project: Project; score: number }[] {
  const q = norm(query);
  const tokens = new Set(q.split(/\s+/).filter((t) => t.length > 2));
  return projects
    .map((project) => {
      let score = 0;
      if (q.includes(project.title.toLowerCase()) || q.includes(project.slug.replace(/-/g, " "))) score += 8;
      for (const alias of ALIASES[project.slug] ?? []) if (q.includes(alias)) score += alias.includes(" ") ? 4 : 3;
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

let counter = 0;
function envelope(action: Action): ActionEnvelope {
  counter = (counter + 1) % 1_000_000;
  return { id: `loc_${Date.now().toString(36)}_${counter}`, action };
}

function listTitles(items: Project[]) {
  const titles = items.map((p) => p.title);
  return titles.length <= 1 ? titles.join("") : `${titles.slice(0, -1).join(", ")} and ${titles[titles.length - 1]}`;
}

function describe(p: Project): string {
  const status = `${STATUS_LABEL[p.status]}${p.statusNote ? `, ${p.statusNote.toLowerCase()}` : ""}`;
  const headline = p.results[0] ? ` One documented result: ${p.results[0].label.toLowerCase()}, ${p.results[0].value}.` : "";
  return `${p.title}: ${p.summary} Status: ${status}.${headline}`;
}

export function localRespond(req: ChatRequest): ChatResponse {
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
      `Hello! I'm NEXUS. I can show you ${profile.shortName}'s projects, explain how they work, or open the résumé. Featured work includes ${listTitles(featuredProjects)}. Where would you like to start?`,
      [],
    );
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
    return reply(`Here's how to get in touch. Public channels are ${profile.links.map((l) => l.label).join(" and ")}.`, ["contact"], [{ type: "show_contact" }]);
  }
  const music = musicReply(q);
  if (music) return reply(music, ["radio"], [{ type: "open_radio" }]);
  const film = filmReply(q);
  if (film) return reply(film, ["films"], [{ type: "open_screening_room" }]);

  const current = contextProject(req);
  const ranked = scoreProjects(text);
  const target = ranked[0]?.score >= 3 ? ranked[0].project : undefined;
  const subject = target ?? current;

  if (subject && has(q, ["test", "tested", "verify", "verified", "coverage"])) {
    return reply(
      subject.testEvidence ? `On ${subject.title}: ${subject.testEvidence}` : `I don't have published test evidence for ${subject.title}.`,
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "evidence" }],
    );
  }
  if (subject && has(q, ["limit", "weakness", "caveat", "doesn t", "does not", "missing"])) {
    return reply(
      subject.limitations.length ? `Limitations of ${subject.title}: ${subject.limitations.slice(0, 3).join(" ")}` : `No limitations are recorded for ${subject.title}.`,
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "limitations" }],
      true,
    );
  }
  if (subject && has(q, ["result", "number", "metric", "how well", "outcome", "perform"])) {
    return reply(
      subject.results.length ? `${subject.title} results: ${subject.results.map((r) => `${r.label}, ${r.value}`).join("; ")}. Each one has its measurement context on the page.` : `${subject.title} has no quantitative results published.`,
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "results" }],
    );
  }
  if (subject && (has(q, ["architecture", "how does it work", "how it works", "design", "built", "under the hood"]) || /\bhow (does|do|is)\b.*\b(work|works|built|made)\b/.test(q))) {
    return reply(
      subject.architecture ? `${subject.title}, in short: ${subject.architecture.flow.join(", then ")}. ${subject.architecture.text}` : `${subject.title}: ${subject.approach[0]}`,
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "architecture" }],
      true,
    );
  }
  if (subject?.demo && has(q, ["run", "demo", "try", "simulate", "simulation"])) {
    return reply(
      `${subject.title} has a live demo that calls the actual library. I've opened it; set the parameters and press Run.`,
      [subject.slug],
      [{ type: "open_project", slug: subject.slug }, { type: "highlight_section", section: "demo" }],
    );
  }
  if (target) {
    return reply(describe(target), [target.slug], [{ type: "open_project", slug: target.slug }], true);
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
    if (!experience.events.length) return reply("No events or competitions have been published on this site yet.", ["experience"]);
    const list = experience.events.map((e) => `${e.title} (${formatMonth(e.date)}): ${e.summary}`).join(" ");
    return reply(list, ["experience"], [{ type: "navigate", route: "/about" }], true);
  }
  if (has(q, ["about him", "about ratul", "about them", "who is", "who's", "background", "education", "study", "studied", "university", "college", "school", "degree", "major", "carnegie", "cmu", "research", "advisor", "experience", "skills", "worked", "work history", "compan", "employ", "job", "internship"])) {
    const edu = experience.education.map((e) => `${e.degree} at ${e.institution} (${e.period.toLowerCase()})`).join("; ");
    const roles = experience.experience.map((e) => `${e.title} at ${e.organization}, ${e.period}`).join("; ");
    const parts = [`${profile.name}: ${profile.role}.`];
    if (edu) parts.push(`Education: ${edu}.`);
    if (roles) parts.push(`Research: ${roles}.`);
    if (!edu && !roles) parts.push("Education and work history haven't been published on this site yet, so I can't answer questions about them.");
    else parts.push("No industry employment is listed beyond that.");
    return reply(parts.join(" "), ["profile", "experience"], [{ type: "navigate", route: "/about" }], true);
  }
  if (has(q, ["project", "work", "portfolio", "built", "show me", "best", "featured", "machine learning", " ml", " ai", "research"])) {
    return reply(
      `Featured work: ${featuredProjects.map((p) => `${p.title}, ${p.summary.charAt(0).toLowerCase()}${p.summary.slice(1, 90).replace(/[,.;:\s]+\S*$/, "")}…`).join(" ")} Want me to open one?`,
      featuredProjects.map((p) => p.slug),
      [{ type: "navigate", route: "/work" }],
    );
  }

  return reply(
    `I don't have anything about that in the approved material, and I'd rather not guess. I can talk about ${listTitles(featuredProjects)}, the background on the About page, or the Radio and Screening Room.`,
    [],
  );
}
