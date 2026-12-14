// Run with: DATASET_OUT=/path/to/dir npx vitest run -c scripts/finetune/vitest.config.ts build
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { checkDeviceReply } from "@/lib/assistant/device/plan";
import { buildExamples } from "./dataset";

it("builds the fine-tuning dataset", () => {
  const ex = buildExamples();
  const bad = ex.flatMap((e) => {
    const c = checkDeviceReply(e.target, e.reference);
    return c.ok ? [] : [`[${c.reason}] ${e.q} → ${e.target}`];
  });
  expect(bad).toEqual([]);
  const dir = process.env.DATASET_OUT;
  if (dir) {
    for (const split of ["train", "test"]) writeFileSync(join(dir, `${split}.jsonl`), ex.filter((e) => e.split === split).map((e) => JSON.stringify(e)).join("\n") + "\n");
  }
  console.log(`train ${ex.filter((e) => e.split === "train").length}, test ${ex.filter((e) => e.split === "test").length}`);
});
