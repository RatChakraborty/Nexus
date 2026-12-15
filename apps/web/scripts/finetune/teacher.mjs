// Teacher for distillation: the published fine-tuned Qwen answers each distillation prompt several times.
// Usage (from apps/web): node scripts/finetune/teacher.mjs MODELS_DIR MODEL_ID distill.jsonl OUT.json [samples]
// MODELS_DIR/MODEL_ID holds the transformers.js model folder (config, tokenizer, onnx/model_q4.onnx).
// Writes one row per (prompt, sample): greedy first, then sampled at temperature 0.8.
import { readFileSync, writeFileSync } from "node:fs";
import { env, pipeline } from "@huggingface/transformers";

const [dir, id, input, out, samplesArg] = process.argv.slice(2);
const samples = Number(samplesArg ?? 4);
env.allowRemoteModels = false;
env.localModelPath = dir;
const gen = await pipeline("text-generation", id, { dtype: "q4" });
const prompts = readFileSync(input, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const rows = [];
const t0 = Date.now();
for (const [i, p] of prompts.entries()) {
  for (let s = 0; s < samples; s++) {
    const opts = s === 0 ? { do_sample: false } : { do_sample: true, temperature: 0.8, top_k: 50 };
    const o = await gen(p.messages, { max_new_tokens: 160, repetition_penalty: 1.1, ...opts });
    rows.push({ ...p, sample: s, raw: o[0].generated_text.at(-1).content.trim(), secs: 0 });
  }
  if ((i + 1) % 25 === 0) console.log(`${i + 1}/${prompts.length} prompts, ${Math.round((Date.now() - t0) / 1000)}s`);
  if ((i + 1) % 50 === 0) writeFileSync(out, JSON.stringify(rows));
}
writeFileSync(out, JSON.stringify(rows));
console.log("done", rows.length);
