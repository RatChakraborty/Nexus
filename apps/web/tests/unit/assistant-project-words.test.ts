import { describe, expect, it } from "vitest";
import { localRespond, scoreProjects } from "@/lib/assistant/local";

const opened = (text: string) =>
  localRespond({ messages: [{ role: "user", text }], pathname: "/", actionResults: [] }).actions.flatMap(({ action }) => (action.type === "open_project" ? [action.slug] : []));
const top = (text: string) => scoreProjects(text)[0]?.project.slug;

describe("matching a question to a project", () => {
  it.each([
    ["What impact has Ratul had?", "pact"],
    ["Is there anything special about the work?", "intent"],
    ["Can you be more specific?", "intent"],
    ["What are the key insights?", "insight"],
    ["What does he demonstrate?", "stochastic-inference-engine"],
  ])("%s does not open %s", (question, slug) => {
    expect(opened(question)).not.toContain(slug);
  });

  it.each([
    ["What was the impact of Halo?", "halo"],
    ["Tell me about Pact.", "pact"],
    ["what is pact's status", "pact"],
    ["the project about contract negotiation", "pact"],
    ["an ecommerce project", "pact"],
    ["Which project uses robots?", "nautilus"],
    ["the robotic vehicles", "nautilus"],
    ["Did he quantize a model?", "nexus"],
    ["the qwen3 models", "frontendslm"],
    ["Something with YOLOv3", "insight"],
    ["the debugging study", "marketbugs"],
    ["simulating prices", "stochastic-inference-engine"],
    ["What company did he cofound? Is he a cofounder?", "perimeter"],
  ])("%s finds %s", (question, slug) => {
    expect(top(question)).toBe(slug);
  });
});
