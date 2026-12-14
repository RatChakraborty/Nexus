import { describe, expect, it } from "vitest";
import { acceptDeviceReply, planDeviceAnswer, systemPrompt, unsupportedNumbers } from "@/lib/assistant/device/plan";
import { groundingFor, knowledgeBlocks } from "@/lib/assistant/knowledge";

const ask = (text: string, pathname = "/") => ({ messages: [{ role: "user" as const, text }], pathname, actionResults: [] });

describe("on-device answer plan", () => {
  it("lets the small model reword explanatory answers, grounded in their sources", () => {
    const plan = planDeviceAnswer(ask("Tell me about Nautilus"));
    expect(plan.prompt?.[0].content).toBe(systemPrompt());
    expect(plan.prompt?.[1].content).toContain(plan.base.reply);
    expect(plan.reference).toContain("[source:nautilus]");
    expect(plan.base.actions.map((a) => a.action.type)).toContain("open_project");
  });

  it("keeps fixed answers for navigation, contact and refusals", () => {
    for (const q of ["Open the résumé", "How can I contact him?", "What is his GPA?", "hello", "Play some music"]) {
      expect(planDeviceAnswer(ask(q)).prompt, q).toBeUndefined();
    }
  });

  it("gives every project and the profile a knowledge block", () => {
    const blocks = knowledgeBlocks();
    for (const id of ["profile", "experience", "exodus", "perimeter", "stochastic-inference-engine"]) expect(blocks[id], id).toBeTruthy();
    expect(groundingFor(["exodus"], 200).length).toBeLessThan(220);
    expect(groundingFor(["not-a-source"])).toBe("");
  });

  it("opens Perimeter for the 'right now' question", () => {
    const plan = planDeviceAnswer(ask("What is he working on right now?"));
    expect(plan.base.actions[0]?.action).toEqual({ type: "open_project", slug: "perimeter" });
  });
});

describe("checking the model's reply", () => {
  const ref = "Nautilus cut the error from 0.994 m to 0.410 m (−59%) in 2026.";

  it("flags numbers that aren't in the approved text", () => {
    expect(unsupportedNumbers("It cut error by 59% in 2026.", ref)).toEqual([]);
    expect(unsupportedNumbers("It cut error by 75%.", ref)).toEqual(["75%"]);
    expect(unsupportedNumbers("Released as v0.1.", "Complete (alpha, v0.1.0).")).toEqual(["0.1"]);
    expect(unsupportedNumbers("Released as v0.1.0.", "Complete (alpha, v0.1.0).")).toEqual([]);
    expect(unsupportedNumbers("Started in 20.", "Started in 2020.")).toEqual(["20"]);
  });

  it("rejects replies in the first person or with unsupported content", () => {
    const r = "Ratul studies computational and applied mathematics at Carnegie Mellon University.";
    expect(acceptDeviceReply("Ratul studies computational and applied mathematics at Carnegie Mellon.", r)).not.toBeNull();
    expect(acceptDeviceReply("He studies computational and applied mathematics at Carnegie Mellon University.", r)).toBeNull();
    expect(acceptDeviceReply("I study computational and applied mathematics at Carnegie Mellon University.", r)).toBeNull();
    expect(acceptDeviceReply("Ratul published two influential papers on pipeline inspection with autonomous vehicles.", r)).toBeNull();
  });

  it("accepts a clean grounded reply and rejects invented figures, links and empty output", () => {
    expect(acceptDeviceReply("Nautilus cut the error from 0.994 m to 0.410 m in 2026.", ref)).toMatch(/^Nautilus/);
    expect(acceptDeviceReply("Nautilus won first place with 98% accuracy.", ref)).toBeNull();
    expect(acceptDeviceReply("See https://example.com for more about Nautilus.", ref)).toBeNull();
    expect(acceptDeviceReply("  ", ref)).toBeNull();
    expect(acceptDeviceReply("**Nautilus** cut the error in 2026.", ref)).toBe("Nautilus cut the error in 2026.");
  });

  it("rejects details attached to the wrong item, and looping text", () => {
    const ref = "In order: Discover, then Validate (host policy), then Pay (sandbox, explicit consent), then Audit.";
    expect(acceptDeviceReply("In order: Discover, then Validate (host policy), then Pay (sandbox, explicit consent), then Audit.", ref)).not.toBeNull();
    expect(acceptDeviceReply("In order: Discover, then Verify (sandbox, explicit consent), then Pay (sandbox, explicit consent), then Audit.", ref)).toBeNull();
    expect(acceptDeviceReply("In order: Discover, then Validate, then Pay, then Audit. In order: Discover, then Validate, then Pay, then Audit.", ref)).toBeNull();
  });
});
