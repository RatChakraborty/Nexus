import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { projectSchema } from "@/lib/content/schema";

// Unregistered project drafts (content/drafts) must already match the schema and stay unreviewed until Ratul approves them.
const dir = join(__dirname, "../../../../content/drafts");
const files = readdirSync(dir).filter((f) => f.endsWith(".json"));

describe("project drafts", () => {
  it.each(files)("%s matches the project schema and is not approved", (f) => {
    const parsed = projectSchema.parse(JSON.parse(readFileSync(join(dir, f), "utf8")));
    expect(parsed.review.status).not.toBe("approved");
  });
});
