# Next steps: fine-tune, future experiments, ship checklist (draft for Ratul)

Status, Dec 2026: the chosen model is the **238 MB** SmolLM2-360M (distilled, layers and embedding 4-bit,
fp16 scales, full vocabulary). On the frozen final test it scores 93.9% shown & faithful, against 86.1% for
the published 775 MB Qwen. Nothing below is published or live. Each outward step is marked **[approval]**.

---

## 1. Fine-tune round 2: new unseen Q&A pairs, plus self-knowledge

**Goal.** Fix the one failure pattern left, and teach the model to talk about this project.

**What the final test says to fix.** 12 of the 238 MB model's 14 final-test failures are *limitations*
questions. The model opens with a vague filler sentence ("X has a few areas where it needs work") that the
fact-checker can't support. Of those, 8 were blocked by the rule check, so the visitor saw the draft. The
filler appears in only 2 of 78 development-set limitation answers, so it shows up mainly on new phrasings.

**Root cause found (after the final test).** The keyword responder didn't recognise most ways of asking
for limitations ("any weak spots…", "is it finished, or are there gaps?", "what would you improve…"). So **all
45 final-test limitations questions handed the model a project *description*, not its limitations**. Asked
"what's weak?" with nothing on weaknesses to work from, the model wrote a vague filler opener. The responder
now routes those phrasings to the limitations draft (96 of the 745 research questions changed, all to
"Limitations of X: …"). Before training anything, re-run the 238 MB model on the final-test limitations
questions with the new drafts: much of the filler may be gone without a fine-tune.

**Data plan.**
1. *New phrasings, new pairs.* Generate fresh question wordings with new templates. They must be disjoint
   from eval, distill, final and vprobe (assert this in `research.test.ts`, as for vprobe). Cover all
   five kinds, with about 2× weight on limitations.
2. *Self-knowledge.* Add the SLM project as site content (`content/drafts/slm-optimization.json`, once
   Ratul approves it). The assistant's grounded draft then covers questions like "What model are you?",
   "How small is NEXUS's model?" and "How was it trained?". The model learns to rewrite those drafts like
   any other project. **No free-form self-description:** answers must still come from the draft, so the
   model can't make up facts about itself.
3. *Targets.* Teacher answers filtered exactly as in Phase 1 (rule check + NLI all-supported + coverage
   ≥ 60%). Add one new filter: drop any answer whose first sentence is not entailed. That removes the
   filler opener at the source.
4. *Mix.* The new pairs plus the existing KD set, so the model doesn't forget, at the same LoRA recipe.
   Start from the KD checkpoint, 1 to 2 epochs.

**Test plan.** `final.jsonl` has been used once, so it is no longer a clean test. Before training, freeze a
**new** final set (`final2.jsonl`), disjoint from everything including the new training phrasings. Report
dev + final2 + vprobe. Accept round 2 only if final2 shown & faithful ≥ the current model's, with no rise
in fabrication shown. Then re-run the vocab check: it is moot at full vocabulary, but run it anyway.

**Cost.** Teacher generation ~1.5 h, training ~1 h on this container's CPU (or minutes on a free GPU),
eval ~1 h.

## 2. Future experiments (ranked by expected value)

| # | Experiment | Expected gain | Risk / cost |
|---|---|---|---|
| 1 | Round-2 fine-tune (above) | Limitations filler → most of the remaining 6 points | Low |
| 2 | Share the tied embedding + lm_head 4-bit bytes (one table, two readers) | −25 MB (238 → ~213 MB), lossless | Needs a graph rewrite; check the browser kernels |
| 3 | COOP/COEP headers so wasm can use threads | Several× faster answers without WebGPU | May break cross-origin images and the Spotify embed; Safari has no `credentialless` |
| 4 | Distil into SmolLM2-135M | ~2.5× smaller | Big accuracy risk; needs the Phase 6 chain and a fresh held-out set |
| 5 | Symmetric 4-bit (drop zero points) | −5 MB | Small accuracy risk |
| 6 | Fair robustness re-test (deferred) | Better paraphrase numbers | Time only |
| 7 | Logit KD from SmolLM2-1.7B (same tokenizer) | Possibly better than sequence KD | Needs a GPU |

Rejected, don't repeat: layer pruning, SVD, sparsity, constrained decoding, vocabulary cuts (any size; see
the sweep in RESEARCH_REPORT.md).

## 3. Ship checklist (site)

1. **Done (Ratul approved):** uploaded to `LutarianBlackBeard/nexus-smollm2-360m-instruct-onnx`. Upload the 238 MB model to Hugging Face. It must be the *portable* build
   (`portable_gather.py`). onnxruntime-web's wasm backend has no `GatherBlockQuantized` kernel, so the
   unmodified model fails to load in any browser without WebGPU. The portable build scores the same on the
   final test (94.4 % vs 93.9 % shown & faithful; 226/231 answers identical). On WebGPU, onnxruntime may run
   the few bitwise ops on the CPU, which is cheap; check it on a real GPU.
2. **Done:** update `apps/web/lib/assistant/device/config.ts`: model id → new repo, `dtype: "q4f16"`, `sizeMb: 238`.
3. Check that the worker's WebGPU path still requires `shader-f16`. q4f16 needs it on WebGPU, and the
   current check already does this.
4. Decide on COOP/COEP (experiment 3). Default for launch: leave it off; the site falls back to the
   grounded draft while the model loads or generates.
5. Register the SLM project page (`content/drafts/` → `content/projects/`, add to `registry.ts`) only
   after Ratul approves every number; set `review.status` to `approved`.
6. `npm run typecheck && npm run lint && npm test && npm run e2e`, then deploy **[approval]**.
7. Smoke test on a real phone and a laptop (WebGPU on and off): load time, first reply, fallback.

## 4. Report outline (for tomorrow)

1. Problem and constraints (browser download, no invented facts).
2. Measurement: the rule check, NLI fact-checker calibration, noise levels.
3. Results by phase, with what was kept and what was rejected (and why).
4. Frozen final test and charts.
5. Browser deployment findings (kernel gap, threading, latency).
6. Lessons and future work (section 2 above).
