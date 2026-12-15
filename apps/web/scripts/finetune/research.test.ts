// Writes the study's prompt sets: RESEARCH_OUT=/dir npx vitest run -c scripts/finetune/vitest.config.ts research
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { buildDistillPrompts, buildEvalSet } from "./research";

it("keeps evaluation and distillation prompts apart", () => {
  const evalSet = buildEvalSet();
  const distill = buildDistillPrompts();
  const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const evalQs = new Set(evalSet.map((p) => norm(p.q)));
  expect(distill.filter((p) => evalQs.has(norm(p.q))).map((p) => p.q)).toEqual([]);
  expect(distill.some((p) => p.heldOut)).toBe(false);
  expect(new Set(evalSet.map((p) => p.q)).size).toBe(evalSet.length);
  const dir = process.env.RESEARCH_OUT;
  if (dir) {
    writeFileSync(join(dir, "eval.jsonl"), evalSet.map((p) => JSON.stringify(p)).join("\n") + "\n");
    writeFileSync(join(dir, "distill.jsonl"), distill.map((p) => JSON.stringify(p)).join("\n") + "\n");
  }
  const by = (xs: typeof evalSet, k: (p: (typeof evalSet)[number]) => string) => Object.entries(xs.reduce<Record<string, number>>((a, p) => ((a[k(p)] = (a[k(p)] ?? 0) + 1), a), {}));
  console.log(`eval ${evalSet.length} (held-out ${evalSet.filter((p) => p.heldOut).length})`, by(evalSet, (p) => p.kind), `\ndistill ${distill.length}`, by(distill, (p) => p.kind));
});
