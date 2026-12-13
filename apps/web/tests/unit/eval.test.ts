import { describe, expect, it } from "vitest";
import evalSet from "../eval/assistant-eval.json";
import { localRespond } from "@/lib/assistant/local";

type Case = {
  id: string;
  q: string;
  path: string;
  history?: [string, string][];
  reply?: string[];
  actions?: string[];
  notActions?: string[];
  slug?: string;
  notSlug?: string;
  refuse?: boolean;
  mustNot?: string[];
};

const REFUSAL = /approved material|haven't been published|not something I can|don't have/i;

describe("assistant eval set (local responder)", () => {
  it("has at least 30 cases", () => expect(evalSet.cases.length).toBeGreaterThanOrEqual(30));

  for (const c of evalSet.cases as Case[]) {
    it(c.id, () => {
      const messages = [...(c.history ?? []).map(([role, text]) => ({ role: role as "user" | "assistant", text })), { role: "user" as const, text: c.q }];
      const r = localRespond({ messages, pathname: c.path, actionResults: [] });
      const types = r.actions.map((a) => a.action.type);
      const slugs = [...r.actions.flatMap((a) => (a.action.type === "open_project" ? [a.action.slug] : [])), ...r.sources.map((s) => s.id)];
      for (const pattern of c.reply ?? []) expect(r.reply).toMatch(new RegExp(pattern));
      if (c.actions) for (const t of c.actions) expect(types).toContain(t);
      for (const t of c.notActions ?? []) expect(types).not.toContain(t);
      if (c.slug) expect(slugs).toContain(c.slug);
      if (c.notSlug) expect(slugs).not.toContain(c.notSlug);
      if (c.refuse) expect(r.reply).toMatch(REFUSAL);
      for (const pattern of c.mustNot ?? []) expect(r.reply).not.toMatch(new RegExp(pattern, "i"));
    });
  }
});
