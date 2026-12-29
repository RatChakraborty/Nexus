import { describe, expect, it } from "vitest";
import { localRespond } from "@/lib/assistant/local";
import type { Action } from "@/lib/actions/schema";

const ask = (text: string) => localRespond({ messages: [{ role: "user", text }], pathname: "/", actionResults: [] });
const first = (text: string): Action | undefined => ask(text).actions[0]?.action;

describe("résumé and contact questions", () => {
  it("does not take part of another word for a résumé request", () => {
    expect(first("Give me your summary of Nautilus")).toEqual({ type: "open_project", slug: "nautilus" });
  });

  it("picks a résumé version only when the question names the kind of role", () => {
    expect(first("Is the resume available?")).toEqual({ type: "open_resume" });
    expect(first("Do you have an answer key or resume?")).toEqual({ type: "open_resume" });
    expect(first("ML resume")).toEqual({ type: "open_resume", track: "ml" });
    expect(first("SWE résumé please")).toEqual({ type: "open_resume", track: "swe" });
    expect(first("research CV")).toEqual({ type: "open_resume", track: "research" });
    for (const q of ["cv", "résumé", "Show me the résumés"]) expect(first(q)).toEqual({ type: "open_resume" });
  });

  it("lists only the other versions as also available", () => {
    expect(ask("ML resume").reply).toContain("There are also software engineering, research and general versions");
  });

  it("answers what a project reached instead of giving contact details", () => {
    expect(first("What accuracy did Nautilus reach?")).toMatchObject({ slug: "nautilus" });
    expect(first("How does Halo handle breaches?")).toMatchObject({ slug: "halo" });
  });

  it("still gives contact details to someone who wants to get in touch", () => {
    for (const q of ["How can I reach Ratul?", "What's the best way to reach him?", "Who do I reach out to?", "Can I hire Ratul?", "What's his email?"]) {
      expect(first(q)).toEqual({ type: "show_contact" });
    }
  });
});
