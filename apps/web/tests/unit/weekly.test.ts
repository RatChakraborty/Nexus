import { describe, expect, it } from "vitest";
import { localRespond } from "@/lib/assistant/local";
import { knowledgeBlocks } from "@/lib/assistant/knowledge";
import { experience, profile, updates, weekly } from "@/lib/content/registry";
import { weeklySchema } from "@/lib/content/schema";

const ask = (text: string) => localRespond({ messages: [{ role: "user", text }], pathname: "/", actionResults: [] });

describe("weekly page", () => {
  it("validates entries and rejects bad dates and kinds", () => {
    const entry = { id: "a-b", date: "2026-12-20", kind: "weekly", title: "T", summary: "S" };
    expect(weeklySchema.safeParse({ intro: null, entries: [entry], review: weekly.review }).success).toBe(true);
    expect(weeklySchema.safeParse({ intro: null, entries: [{ ...entry, date: "20 Dec" }], review: weekly.review }).success).toBe(false);
    expect(weeklySchema.safeParse({ intro: null, entries: [{ ...entry, kind: "blog" }], review: weekly.review }).success).toBe(false);
  });
  it("includes experience events, newest first", () => {
    for (const e of experience.events) expect(updates.some((u) => u.id === e.id)).toBe(!weekly.exclude.includes(e.id));
    expect(updates.some((u) => u.id === "paper-molecular-2023")).toBe(false);
    expect(updates.some((u) => u.id === "pact")).toBe(true);
    expect(updates.some((u) => u.id === "halo-competition")).toBe(true);
    const key = (d: string) => (d.length === 7 ? `${d}-00` : d);
    for (let i = 1; i < updates.length; i++) expect(key(updates[i - 1].date) >= key(updates[i].date)).toBe(true);
  });
  it("lets NEXUS answer what's new and about hackathons from it", () => {
    expect(ask("What is new?").reply).toMatch(/^The newest on the Weekly page: /);
    const news = ask("What's new?");
    expect(news.reply).toMatch(/^The newest on the Weekly page: /);
    expect(news.actions.map((a) => a.action)).toEqual([{ type: "navigate", route: "/weekly" }]);
    expect(ask("Which hackathons has he done?").reply).toMatch(/Codegeist/);
    expect(knowledgeBlocks().weekly).toMatch(/Weekly page/);
  });
  it("lists the X profile", () => {
    expect(profile.links.find((l) => l.kind === "x")?.href).toBe("https://x.com/RattBatt");
  });
});
