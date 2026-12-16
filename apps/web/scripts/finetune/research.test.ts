// Writes the study's prompt sets: RESEARCH_OUT=/dir npx vitest run -c scripts/finetune/vitest.config.ts research
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { checkDeviceReply } from "@/lib/assistant/device/plan";
import { createHash } from "node:crypto";
import { buildDistillPrompts, buildEvalSet, buildFinalTestSet, buildVocabProbeSet, templateTarget } from "./research";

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

// Control set for distillation: same prompts and per-prompt counts as the distilled set, template targets.
// CONTROL_FROM=/dir/with/counts.json CONTROL_OUT=/dir npx vitest run -c scripts/finetune/vitest.config.ts research
it("builds the template-only control set", () => {
  const from = process.env.CONTROL_FROM, to = process.env.CONTROL_OUT;
  if (!from || !to) return;
  const counts: Record<string, number> = JSON.parse(readFileSync(join(from, "counts.json"), "utf8"));
  // Same number of examples per prompt as the distilled set. Some template variants fail the site's own check
  // (e.g. they copy the draft too closely); those are skipped in favour of the next variant that passes.
  let wanted = 0, failedVariants = 0;
  const rows = buildDistillPrompts().flatMap((p) => {
    const need = counts[p.q] ?? 0;
    wanted += need;
    const out: { q: string; kind: string; slug: string | null; messages: unknown; target: string }[] = [];
    for (let v = 0; out.length < need && v < need + 8; v++) {
      const target = templateTarget(p, v);
      if (checkDeviceReply(target, p.reference).ok) out.push({ q: p.q, kind: p.kind, slug: p.slug, messages: p.messages, target });
      else failedVariants++;
    }
    return out;
  });
  expect(rows.every((r) => checkDeviceReply(r.target, buildDistillPrompts().find((p) => p.q === r.q)!.reference).ok)).toBe(true);
  writeFileSync(join(to, "train.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  writeFileSync(join(to, "control.json"), JSON.stringify({ wanted, built: rows.length, failedVariants }, null, 1));
  console.log(`control ${rows.length}/${wanted} (template variants failing the check: ${failedVariants})`);
});

// FINAL_OUT=/dir npx vitest run -c scripts/finetune/vitest.config.ts research  → final.jsonl + its sha256
it("keeps the final test apart from every phrasing used before", () => {
  const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const used = new Set([...buildEvalSet(), ...buildDistillPrompts()].map((p) => norm(p.q)));
  const final = buildFinalTestSet();
  expect(final.filter((p) => used.has(norm(p.q))).map((p) => p.q)).toEqual([]);
  expect(new Set(final.map((p) => p.q)).size).toBe(final.length);
  const text = final.map((p) => JSON.stringify(p)).join("\n") + "\n";
  const kinds = final.reduce<Record<string, number>>((a, p) => ((a[p.kind] = (a[p.kind] ?? 0) + 1), a), {});
  console.log(`final ${final.length} (held-out ${final.filter((p) => p.heldOut).length})`, kinds, createHash("sha256").update(text).digest("hex"));
  if (process.env.FINAL_OUT) writeFileSync(join(process.env.FINAL_OUT, "final.jsonl"), text);
});

// VPROBE_OUT=/dir npx vitest run -c scripts/finetune/vitest.config.ts research  → vprobe.jsonl
it("keeps the vocabulary probe set apart from every other set, the final test included", () => {
  const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const used = new Set([...buildEvalSet(), ...buildDistillPrompts(), ...buildFinalTestSet()].map((p) => norm(p.q)));
  const probe = buildVocabProbeSet();
  expect(probe.length).toBeGreaterThan(150);
  expect(probe.filter((p) => used.has(norm(p.q))).map((p) => p.q)).toEqual([]);
  expect(new Set(probe.map((p) => p.q)).size).toBe(probe.length);
  // "nutshell" is the final test's failure case; choosing the vocabulary on it would leak the test.
  expect(probe.some((p) => /nutshell/i.test(p.q))).toBe(false);
  if (process.env.VPROBE_OUT) writeFileSync(join(process.env.VPROBE_OUT, "vprobe.jsonl"), probe.map((p) => JSON.stringify(p)).join("\n") + "\n");
  console.log(`vprobe ${probe.length}`);
});
