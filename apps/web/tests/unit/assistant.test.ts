import { describe, expect, it } from "vitest";
import { toEnvelopes } from "@/lib/assistant/claude";
import { buildKnowledge } from "@/lib/assistant/knowledge";
import { localRespond } from "@/lib/assistant/local";
import { SYSTEM_PROMPT } from "@/lib/assistant/prompt";

const ask = (text: string, pathname = "/", history: { role: "user" | "assistant"; text: string }[] = []) =>
  localRespond({ messages: [...history, { role: "user", text }], pathname, actionResults: [] });
const types = (r: ReturnType<typeof ask>) => r.actions.map((a) => a.action.type);

describe("local responder", () => {
  it("treats \"NEXUS\" as a greeting, not a question about the NEXUS project", () => {
    expect(ask("Hi NEXUS, what is Nautilus?").sources[0].id).toBe("nautilus");
    expect(ask("what is pact, nexus?").sources[0].id).toBe("pact");
    expect(ask("What is NEXUS?").sources[0].id).toBe("nexus");
    expect(ask("how small is the on-device model?").sources[0].id).toBe("nexus");
  });
  it("opens the project that matches the question", () => {
    const r = ask("Tell me about the underwater robot project");
    expect(r.actions[0].action).toEqual({ type: "open_project", slug: "nautilus" });
    expect(r.sources[0].id).toBe("nautilus");
    expect(r.mode).toBe("local");
  });
  it("answers follow-ups about tests from the open page, citing evidence", () => {
    const r = ask("How was it tested?", "/work/pact");
    expect(r.reply).toContain("Pact");
    expect(types(r)).toContain("highlight_section");
  });
  it("uses conversation context when no page is open", () => {
    const r = ask("what are its limitations?", "/", [
      { role: "user", text: "tell me about the pact project" },
      { role: "assistant", text: "Pact: ..." },
    ]);
    expect(r.reply).toContain("Pact");
  });
  it("handles follow-ups: more, ordinals, carry-over, pronouns and comparisons", () => {
    const pact = [{ role: "user" as const, text: "tell me about pact" }, { role: "assistant" as const, text: ask("tell me about pact").reply }];
    // "Tell me more" walks through what hasn't been said yet, starting after the summary.
    const more = ask("tell me more", "/", pact);
    expect(more.reply).toMatch(/^How Pact was done:/);
    const more2 = ask("go on", "/", [...pact, { role: "user", text: "tell me more" }, { role: "assistant", text: more.reply }]);
    expect(more2.reply).toMatch(/^Pact, in short:/);
    // The same question, asked about another project.
    const lim = [{ role: "user" as const, text: "what are the limitations of nautilus?" }, { role: "assistant" as const, text: ask("what are the limitations of nautilus?").reply }];
    expect(ask("what about pact?", "/", lim).reply).toMatch(/^Limitations of Pact:/);
    // Pronouns resolve to the project in the conversation.
    expect(ask("what is it built with?", "/", pact).reply).toMatch(/^Pact is built with /);
    expect(ask("what problem does it solve?", "/", pact).reply).toMatch(/^The question behind Pact:/);
    expect(ask("is there a github repo?", "/", pact).reply).toMatch(/Pact/);
    expect(types(ask("open it", "/", pact))).toEqual(["open_project"]);
    // Ordinals pick from the list in the previous reply.
    const featured = ask("show me his projects");
    const titles = featured.sources.map((s) => s.title);
    const hist = [{ role: "user" as const, text: "show me his projects" }, { role: "assistant" as const, text: featured.reply }];
    expect(ask("the second one", "/", hist).actions[0].action).toEqual({ type: "open_project", slug: featured.sources[1].id });
    expect(ask("open the last one", "/", hist).actions[0].action).toEqual({ type: "open_project", slug: featured.sources.at(-1)!.id });
    // After a list, "it" is ambiguous: ask instead of guessing.
    expect(ask("tell me more", "/", hist).reply).toMatch(/^Which project do you mean/);
    expect(ask("yes", "/", hist).reply).toContain(titles[0]);
    // Films too.
    const films = [{ role: "user" as const, text: "favourite films?" }, { role: "assistant" as const, text: ask("favourite films?").reply }];
    expect(ask("what about the third one?", "/", films).reply).toMatch(/Cloud Atlas \(2012.*number 3/);
    // Comparisons.
    expect(ask("compare nautilus and pact").reply).toMatch(/^Nautilus and Pact, side by side\./);
    expect(ask("how is it different from exodus?", "/work/pact").reply).toMatch(/Pact and EXODUS, side by side/);
    // Limitations in other words.
    expect(ask("Is Pact finished, or are there gaps?").reply).toMatch(/^Limitations of Pact:/);
  });
  it("routes resume, contact, radio and films", () => {
    expect(types(ask("Can I see the resume?"))).toEqual(["open_resume"]);
    expect(ask("Show me the machine learning resume").actions[0].action).toEqual({ type: "open_resume", track: "ml" });
    expect(ask("resume for a software engineering role").actions[0].action).toEqual({ type: "open_resume", track: "swe" });
    expect(types(ask("how do I contact him"))).toEqual(["show_contact"]);
    expect(types(ask("what music do you like"))).toEqual(["open_radio"]);
    expect(types(ask("favourite films?"))).toEqual(["open_screening_room"]);
  });
  it("answers film and music questions from content only", () => {
    const favs = ask("What are his favorite movies?");
    expect(favs.reply).toMatch(/Cinema Paradiso \(1988\), Memories of Murder \(2003\), Cloud Atlas \(2012\) and Minari \(2020\)/);
    expect(types(favs)).toEqual(["open_screening_room"]);
    expect(ask("favourite film of all time?").reply).toMatch(/number one is Cinema Paradiso/);
    expect(ask("Does he like Bong Joon Ho?").reply).toMatch(/Memories of Murder .* number 2/);
    expect(ask("does he write movie reviews").reply).toMatch(/rates films rather than reviewing/);
    expect(ask("what's his letterboxd").reply).toContain("Ulratak");
    expect(ask("Give me an explanation of Pact").reply).not.toMatch(/favourite films/);
    const music = ask("who is his favourite artist?");
    expect(types(music)).toEqual(["open_radio"]);
    expect(music.reply).toMatch(/The New Abnormal · The Strokes, Academy Award Themes · London Philharmonic Orchestra and Starboy · The Weeknd/);
    expect(types(ask("Tell me about Tracking linguistic evolution in Greek"))).not.toContain("open_radio");
  });
  it("admits unknowns instead of inventing", () => {
    const r = ask("What was his GPA at university?");
    expect(r.reply).toMatch(/approved material|haven't been published/);
    expect(r.reply).not.toMatch(/\d\.\d/);
  });
  it("answers background questions only from the registry", () => {
    const r = ask("Where did he study and work?");
    expect(r.reply).toContain("Carnegie Mellon");
    expect(r.reply).toMatch(/No industry employment is listed/);
  });
  it("opens the demo without running it", () => {
    const r = ask("Can I run the simulation?");
    expect(types(r)).toEqual(["open_project", "highlight_section"]);
    expect(types(r)).not.toContain("run_demo");
  });
});

describe("model output mapping", () => {
  const blank = { route: null, slug: null, track: null, section: null, params: null };
  it("keeps valid actions and drops invalid ones", () => {
    const env = toEnvelopes(
      [
        { ...blank, type: "open_project", slug: "pact" },
        { ...blank, type: "open_project", slug: "nonexistent" },
        { ...blank, type: "configure_demo", params: { model: "gbm", mu: null, sigma: 5, horizon: null, steps: null, paths: null, seed: null, jump_lambda: null, jump_mu: null, jump_sigma: null } },
        { ...blank, type: "configure_demo", params: { model: "merton", mu: 0.1, sigma: null, horizon: null, steps: null, paths: null, seed: null, jump_lambda: null, jump_mu: null, jump_sigma: null } },
      ],
      "req1",
    );
    expect(env.map((e) => e.action.type)).toEqual(["open_project", "configure_demo"]);
    expect(env[1].action).toEqual({ type: "configure_demo", demo: "stochastic-simulation", params: { model: "merton", mu: 0.1 } });
  });
  it("passes a résumé track through and drops unknown ones", () => {
    const env = toEnvelopes([{ ...blank, type: "open_resume", track: "ml" }, { ...blank, type: "open_resume" }], "r2");
    expect(env.map((e) => e.action)).toEqual([{ type: "open_resume", track: "ml" }, { type: "open_resume" }]);
  });
  it("caps the number of actions per reply", () => {
    const many = Array.from({ length: 10 }, () => ({ ...blank, type: "open_resume" as const }));
    expect(toEnvelopes(many, "r").length).toBe(4);
  });
});

describe("prompt grounding", () => {
  it("includes every public project and no review notes", () => {
    const k = buildKnowledge();
    expect(k).toContain("[source:stochastic-inference-engine]");
    expect(k).toContain("[source:pact]");
    expect(k).toContain("[source:minerva]");
    expect(k).not.toMatch(/\(408\)|498-3371/); // phone number is never published
    expect(k).not.toMatch(/Owner to|owner must|needs-owner/i);
  });
  it("is deterministic so it can be cached", () => {
    expect(SYSTEM_PROMPT).toBe(SYSTEM_PROMPT);
    expect(SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
  });
  it("answers 'most interesting project' with one project, and lists featured work in whole sentences", () => {
    const pick = ask("What's the most interesting project?");
    expect(pick.reply).toMatch(/^The site doesn't rank the projects, but the first featured one is Stochastic Inference Engine: /);
    expect(pick.actions.map((a) => a.action)).toEqual([{ type: "open_project", slug: "stochastic-inference-engine" }]);
    const list = ask("show me the projects").reply;
    expect(list).not.toMatch(/…/);
    expect(list).toMatch(/Stochastic Inference Engine: Simulate, calibrate and compare stochastic models, live in your browser\./);
  });
});

describe("on-device self-test", () => {
  it("accepts a plain rewrite and rejects garbled or looping text", async () => {
    const { selfTestPasses } = await import("@/lib/assistant/device/selftest");
    expect(selfTestPasses("The harbour has an old lighthouse with a bright lamp.")).toBe(true);
    expect(selfTestPasses("There's an old lighthouse at the harbour, with a bright lamp!")).toBe(true);
    expect(selfTestPasses("")).toBe(false);
    expect(selfTestPasses("!!!!!!!!!!!!!!!!!!!!!!!")).toBe(false);
    expect(selfTestPasses("the the the the the the the the the")).toBe(false);
    expect(selfTestPasses("ĠĠĠ<unk><unk> 12 34 56 78")).toBe(false);
  });
});
