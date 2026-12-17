import { describe, expect, it } from "vitest";
import { aboutOwner } from "@/lib/assistant/third-person";
import { localRespond } from "@/lib/assistant/local";
import { getProject } from "@/lib/content/registry";

describe("NEXUS speaks about Ratul in the third person", () => {
  it("rewrites first-person site text", () => {
    expect(aboutOwner("My project: idea and implementation.")).toBe("Ratul's project: idea and implementation.");
    expect(aboutOwner("Team project. I came up with the idea.")).toBe("Team project. Ratul came up with the idea.");
    expect(aboutOwner("split between Raunak Mondal and me. Together we made it")).toBe("split between Raunak Mondal and Ratul. Together they made it");
  });

  it("quotes contributions without saying 'my'", () => {
    expect(getProject("halo")?.contribution).toMatch(/\bme\b/);
    const res = localRespond({ messages: [{ role: "user", text: "Who worked on Halo?" }], pathname: "/", actionResults: [] });
    expect(res.reply).toMatch(/Raunak Mondal and Ratul/);
    expect(res.reply).not.toMatch(/\b(my|me|we)\b/i);
  });
});
