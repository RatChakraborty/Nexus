# Making SmolLM2-360M better and smaller: research log (December 2026)

A running report on the curiosity study: can knowledge distillation, structured pruning, mixed-precision
quantization and a few other compression methods make the small on-device NEXUS model (SmolLM2-360M,
fine-tuned) more accurate and/or smaller? Each phase is filled in as it finishes. Numbers here are measured;
nothing is estimated unless it says so.

Status: **Phase 1 done** (distillation: 74 % → 99 %) · **Phase 2 done** (pruning: negative) · **Phase 3 done** (4-bit embedding: 392 → 264 MB, no loss) · **Phase 4 done** (vocab cut + 4-bit table: 212 MB, no loss) · **Phase 5 done** · half precision: lossless (238 MB) · frozen final test done: **238 MB chosen**, 93.9 % vs Qwen 86.1 % · vocab sweep: keep full vocabulary · fair robustness re-test and **Phase 6 (distillation chain) designed, deferred** (Ratul: stop after Phase 5, then host the site).

Chart of every model so far: `charts/status.html` (regenerate with `python charts/make_chart.py charts/status.json charts/status.html`).

---

## 0. Setup (how every experiment is measured)

### Why a new evaluation
The first size study (`EXPERIMENTS.md`) used 98 questions, most phrased like the training data, and a single
pass/fail check. That can't tell "memorised the template" from "learned to answer", and it misses fabrication
the rule-based check can't see. So, before any experiment:

| Decision | Why |
|---|---|
| **332-question eval set** (`research.ts → buildEvalSet`), 132 of them about **held-out projects** the student never trains on | Separates generalisation from memorisation. Held-out projects get every question phrasing. |
| **Eval and distillation question templates are disjoint** (unit test asserts it) | Distillation prompts can't leak eval phrasings. |
| **355 distillation prompts** (`buildDistillPrompts`), non-held-out projects only | Training inputs for Phase 1. |
| **Rule check** (`checkDeviceReply`, the same gate the live site uses) → "shown" | What a visitor would actually see; anything failing falls back to the grounded draft. |
| **NLI fact-checker** (`faithfulness.py`, DeBERTa-v3-base MNLI/FEVER/ANLI) | Catches invented facts the rule check passes. Each reply sentence must be entailed (p ≥ 0.5) by the grounded draft it rewrites. |
| **Coverage** = share of draft sentences the reply entails | Stops a model from "winning" by saying almost nothing. |

### Fact-checker calibration (engineering decisions)
The first NLI run flagged 8 answers from the published Qwen model; manual review found 0 real fabrications.
Fixes, each verified to keep true positives:
- Sentence splitter re-joins abbreviations ("Prof.", "e.g.") — it was cutting sentences mid-way.
- A `SUBJECT:` prefix gives the premise context ("It uses…" → which project).
- Framing clauses ("Here's how it works:") are stripped before checking; if a whole sentence fails, its
  clauses are checked one by one (fallback).
- Copy check: a sentence that reuses ≥ 80 % of its word trigrams (plurals normalised) from the draft counts
  as supported — NLI is unreliable on lists like "X, then Y". Bigrams let fabrications through, so trigrams.

After calibration: published Qwen → 0 flags (matches manual review); SmolLM2 → flags its real fabrications
("learns new things", "It works well so far…", "implemented Pact for…"). Six hand-labelled sentences: 6/6 right.

### Metrics reported per model
pass rate (shown), shown & faithful, shown & unsupported (fabrication that reaches a visitor), coverage —
each for all 332 / held-out 132 / seen 200.

### Baselines (new 332-question set)
| Model | Size | Shown | Shown & faithful | Fabrication shown | Any unsupported | Coverage | Held-out: shown / faithful / fabrication shown |
|---|---|---|---|---|---|---|---|
| Published Qwen2.5-0.5B fine-tune (4-bit asym) | 775 MB | 93.1 % | 92.2 % | 0.9 % | 2.7 % | 0.86 | 97.0 % / 97.0 % / 0.0 % |
| SmolLM2-360M original fine-tune (layers 4-bit) | 392 MB | 74.4 % | 70.8 % | 3.6 % | 12.3 % | 0.91 | 75.8 % / 72.7 % / 3.0 % |

"Fabrication shown" = the site's rule check would show the reply but the NLI checker finds an unsupported
sentence. "Any unsupported" counts all replies, including ones the rule check already blocks. SmolLM2
invents something in 1 of 8 replies; the rule check catches most, but 3.6 % would still reach a visitor.

Teacher data (799 unique Qwen answers that passed the rule check): 96.9 % fully faithful, coverage 0.92; the
3.1 % with an unsupported sentence were removed before training.

---

## Phase 1 — Knowledge distillation (sequence-level) vs a no-teacher control

**Question.** Does training SmolLM2 on the bigger model's answers beat training it on the same number of
template answers?

**How it's run.**
1. Teacher = the published Qwen q4 model, run in Node exactly as the browser runs it (`teacher.mjs`):
   4 answers per distillation prompt (1 greedy + 3 sampled at T = 0.8, top-k 50) → 1420 answers, ~89 min.
2. Filter (`build_distill.py`): keep an answer only if it passes the site's rule check, has **no**
   NLI-unsupported sentence, covers ≥ 60 % of the draft, and isn't a duplicate.
3. **Control:** same prompts and the same per-prompt counts, but targets are the hand-written templates
   (every one asserted to pass the rule check). Same count of examples, so the only difference is the teacher.
4. Both: identical LoRA recipe as the original fine-tune (r16/α32, all projections, lr 2e-4, batch 4,
   3 epochs, loss on answer tokens only) → ONNX → 4-bit asymmetric (layers) → same eval.

**Engineering decisions.**
- *Sequence-level, not logit KD:* Qwen's tokenizer (151k) and SmolLM2's (49k) differ, so token
  distributions can't be matched. Logit KD would need a same-tokenizer teacher (SmolLM2-1.7B, optional #6).
- *Filter the teacher hard:* the student copies the teacher's mistakes; only verified answers go in.
- *A control arm:* without it, any gain could just be "more training data".

**Teacher-data findings so far.**
- Rule-check pass 84 % (failures: version-number truncation 101, repetition 50, unsupported 52).
- 799 unique passing answers over 341 prompts. Sampling diversity was low: the teacher mostly reproduces
  template-style answers, which limits how much new signal distillation can add.

**Training sets actually built.**
- Distilled (KD): 742 answers over 338 prompts. Of 799 candidates, 32 dropped for coverage < 0.6, 25 for an
  NLI-unsupported sentence.
- Control: 700 template answers. *Decision:* 178 template variants fail the site's own rule check
  (mostly by copying the draft too closely, or by length), so for each prompt the builder uses the next
  variant that passes. 42 slots had no passing variant, so the control is 6 % smaller than the KD set. I
  disclose this rather than pad with duplicates; the gap is small next to the effects being measured.
- *Fix logged:* the first control build asserted every template passed and aborted; it was changed to
  skip-and-substitute and re-run.

**Results** (332 questions; all models 4-bit layers, 392 MB for SmolLM2):

| Model | Shown | Shown & faithful | Fabrication shown | Any unsupported | Coverage | Held-out shown / faithful / fabrication |
|---|---|---|---|---|---|---|
| Qwen teacher (775 MB) | 93.1 % | 92.2 % | 0.9 % | 2.7 % | 0.86 | 97.0 / 97.0 / 0.0 % |
| SmolLM2 original fine-tune | 74.4 % | 70.8 % | 3.6 % | 12.3 % | 0.91 | 75.8 / 72.7 / 3.0 % |
| SmolLM2 control (templates, same prompts) | 75.9 % | 73.8 % | 2.1 % | 22.9 % | 0.77 | 74.2 / 73.5 / 0.8 % |
| **SmolLM2 distilled (KD)** | **99.1 %** | **97.3 %** | 1.8 % | **2.4 %** | **0.93** | **99.2 / 99.2 / 0.0 %** |

Rule-check failures: KD 3 (all "unsupported", all on limitations questions); control 80 (unsupported 52,
number 14, mismatch 11, repetition 3).

**Is the distilled model just copying the draft?** No. Measured on the raw replies:

| Model | Reply identical to draft | Trigram overlap with draft | New trigrams per reply | Avg length (draft 292 chars) | s/answer (Node, 1 thread) |
|---|---|---|---|---|---|
| Qwen teacher | 18.1 % | 0.86 | 5.8 | 295 | 3.52 |
| SmolLM2 original | 0.3 % | 0.66 | 16.1 | 353 | 4.74 |
| SmolLM2 control | 0.0 % | 0.63 | 15.5 | 296 | 4.36 |
| SmolLM2 KD | 1.2 % | 0.79 | 8.6 | 288 | 4.23 |

**Findings.**
1. **Distillation works, and it isn't just "more data".** Same prompts, same example count (±6 %), same
   recipe: the control is no better than the original fine-tune (74 → 76 %), the distilled model jumps to
   99 %. The gain comes from *what* the targets are.
2. **The student beats its teacher** on this metric (99.1 % vs 93.1 %). Because the teacher's answers were
   filtered through the rule check and the NLI checker, the student only ever saw the teacher's best
   behaviour. This is filtered distillation (close to rejection-sampling fine-tuning), not plain imitation.
3. **It generalises:** on the 132 questions about projects it never trained on, 99.2 % are shown and
   faithful, with zero fabrications reaching a visitor.
4. **Why it works (my reading of the overlap table):** the teacher writes conservative paraphrases that stay
   close to the source. The template control learned the *format* of answers but still invented connecting
   text: 22.9 % of its replies contain an unsupported sentence. The KD student learned to rephrase *less*
   (8.6 new trigrams per reply vs 15.5), and that restraint is what removes fabrication. It is not copying:
   only 1.2 % of replies equal the draft, against the teacher's own 18 %.
5. **Cost:** none at inference. Same 392 MB, same speed. A ~360M model at half the download size now matches
   or beats the 775 MB model on this task.
6. **Honest caveats:** one evaluation set built from one site's content; the teacher was run once (greedy
   + 3 samples); the control is 6 % smaller; "faithful" is an automatic NLI judgement calibrated on a small
   hand-labelled sample.

**Decision for later phases:** the KD data is the winner, so Phase 2 heals pruned models with it, and the
KD model is the reference for Phases 3–5.

---

## Phase 2 — Structured layer pruning + healing

**Question.** Can whole transformer layers be removed (smaller download, faster per token) and the accuracy
recovered by retraining on the distilled data?

**How it's run.**
1. Rank layers by block influence (ShortGPT: 1 − cosine similarity between a layer's input and output hidden
   states, averaged over 60 distillation prompts; `prune.py score`). A layer that barely changes its input is
   the cheapest to remove.
2. Remove the 4 / 8 / 12 lowest-ranked layers from the *base* SmolLM2-360M-Instruct (never the first or the last;
   `prune.py drop`).
3. "Heal" each pruned model with the same LoRA recipe on the Phase 1 distilled data (742 examples, 3 epochs).
4. Export, 4-bit (layers), same 332-question eval and fact-check.

**Engineering decisions.**
- *Prune the base model, then train once*, rather than pruning the already-distilled model and training
  twice: one training run per variant and a clean comparison with Phase 1's KD model (same data, same recipe).
- *Block influence measured on site-style prompts*, not generic text: what matters is which layers this
  task uses.
- *First and last layers protected:* their influence (0.99 and 0.69) is 15–35× any other layer's.

**Layer ranking.** Influence is high at the edges and low in the middle-to-late stack:
layer 0 = 0.99, layer 31 = 0.69, layers 1–8 ≈ 0.035–0.063, layers 9–21 ≈ 0.025–0.033, layers 22–24
≈ 0.04–0.047. Lowest first: 20, 19, 15, 17, 28, 16, 10, 29, 18, 9, 11, 14 ….
Dropped: 4 layers → [15, 17, 19, 20] (322 M parameters left of 362 M).

**Cross-check with Phase 3's sensitivity data:** the layers that matter least for the *output*
(15–20) are also the ones *most* sensitive to 4-bit rounding (KL 0.0013–0.0022, vs ≤ 0.0006 for most
early layers). So pruning should remove some of the quantization error too. Measured below.

- *Fix logged:* the first eval of the 4-layer model failed before generating anything. Saving the pruned model
  with the current Python `transformers` writes the chat template to `chat_template.jinja`, and
  transformers.js only reads it from `tokenizer_config.json`. `quantize.py` now folds the template back in
  (verified identical to the original); the eval is re-queued. The trained model was unaffected.

**Results** (all healed on the KD data, 4-bit layers):

| Layers kept | Params | Size | Shown | Shown & faithful | Fabrication shown | Any unsupported | Coverage | Held-out shown / faithful / fabrication |
|---|---|---|---|---|---|---|---|---|
| 32 (Phase 1 KD) | 362 M | 392 MB | 99.1 % | 97.3 % | 1.8 % | 2.4 % | 0.93 | 99.2 / 99.2 / 0.0 % |
| 28 (−4) | 322 M | 366 MB | 73.8 % | 61.1 % | 12.7 % | 21.7 % | 0.72 | 71.2 / 48.5 / 22.7 % |
| 24 (−8) | 283 M | 341 MB | 48.2 % | 38.3 % | 9.9 % | 33.7 % | 0.61 | 26.5 / 10.6 / 15.9 % |
| 20 (−12) | 244 M | 316 MB | 31.9 % | 23.2 % | 8.7 % | 54.8 % | 0.58 | 17.4 / 5.3 / 12.1 % |

Dropping 8 layers: rule-check failures were mostly repetition (87) and unsupported (64). The model loops and
invents. On held-out projects it collapses (27 % shown, 16 % fabrication reaching a visitor), much worse than
on projects it trained on (63 %). The capacity it lost was its ability to generalise, and 742 healing examples
can't rebuild that.

Generation time per answer (Node, 1 thread, same 332 questions): 32 layers 4.23 s, 28 → 3.67 s,
24 → 3.75 s, 20 → 3.11 s. At most 26 % faster, and the pruned models also write differently, which muddies the
per-answer comparison.

**Findings.**
1. **Pruning is a clear negative result for this task.** Even dropping 4 of 32 layers (−11 % parameters,
   −7 % file) loses 25 points of "shown", and worse, **12.7 % of answers carry a fabrication that the site's
   rule check lets through** (22.7 % on held-out projects). The unpruned distilled model: 1.8 % / 0 %.
2. **The danger is the shape of the failure, not just the size.** A model that fails loudly (repetition,
   numbers) is caught and the site falls back to the draft. The pruned models fail *quietly*: plausible
   sentences that aren't in the source.
3. **Why** (my reading): ShortGPT-style pruning was shown on 7B+ models with redundant depth. A 360M model
   has little redundancy, and 742 healing examples can teach the task format but not rebuild general language
   ability, so held-out questions suffer most.
4. **Speed and size gains are small** (≤ 26 % faster, ≤ 19 % smaller) next to what Phase 3 gets from
   quantizing the embedding table.

**Decision:** pruning is dropped; Phases 3–5 build on the unpruned distilled model.

**Size note:** removing layers saves less download than the parameter count suggests. In the 4-bit file the
embedding table (49152 × 960, fp32, ~189 MB) dominates, and pruning doesn't touch it: 8 layers removed
(−22 % parameters) saves only 13 % of the file. Phase 4 (vocabulary) and the embedding-quantization runs in
Phase 3 go after that table directly.

## Phase 3 — Mixed precision, HQQ, GPTQ, block size, 4-bit embedding

**Question.** The distilled model is 4-bit everywhere except the embedding table. Can smarter quantization
buy accuracy back (mixed precision, HQQ, GPTQ), or can more of the model go to 4-bit (the embedding / output
table) without losing it?

**How it's run.**
1. Per-layer sensitivity (`sensitivity.py`): quantize *one* decoder layer at a time exactly the way the
   exporter does (4-bit asymmetric, blocks of 32), and measure the KL divergence of the next-token
   distribution from the fp32 model on 24 teacher answers (teacher-forced, answer tokens only).
2. Variants of the Phase 1 distilled model, each exported and run through the same eval and fact-check:
   keep the 1 / 3 most sensitive layers in fp32; HQQ; block 64; embedding + output at 4-bit
   (`--lm-head 4 --embed 4`), with and without the top layer in fp32; GPTQ (calibrated on 16 training prompts).

**Engineering decisions.**
- *Sensitivity by KL on real answers*, not weight error: what matters is how far the output moves.
- *fp32, not 8-bit, for protected layers:* the earlier size study showed the 8-bit kernel in onnxruntime-web
  is ~30× slower per token. fp32 costs more bytes but keeps speed.
- *HQQ and GPTQ come from onnxruntime's own quantizer* (`quantize.py --algo`), so the output is the same
  MatMulNBits format the browser runs. GPTQ needed a calibration reader feeding chat-formatted prompts with an
  empty KV cache.
- *GPTQ scheduled last:* a trial run slowed the concurrent pruning training ~6× and was stopped.

**Sensitivity results.**
- Original fine-tune: per-layer KL sums to ≈ all-layers KL (0.036), i.e. layer errors add up nearly
  independently. Layer 3 is an outlier (0.0069, ~19 % of the total); layers 15–22 come next.
- Distilled model: **total 4-bit KL 0.016, less than half the original fine-tune's 0.036.** Caveat: this is
  probably not "more robust weights". Both models are the same 360M architecture with nearly identical weights
  (base + a small LoRA delta), so 4-bit rounding perturbs them about equally. The KL is measured on the teacher's
  answers, which the distilled model was trained to produce: it predicts them with large margins, so the same
  perturbation moves little probability. The original fine-tune is less sure of that text, and its flatter
  distributions shift more. A fair comparison would measure each model on its own outputs or on neutral text. Ranking: layer 3 (0.0021), 31 (0.0008), 18 (0.0007), 22, 17.
  Quantizing the embedding/output table adds 0.0038 (+23 %).

**Results** (332 questions):

| Variant | Size | Shown | Shown & faithful | Fabrication shown | Coverage | Held-out shown / faithful / fabrication |
|---|---|---|---|---|---|---|
| KD, layers 4-bit (Phase 1) | 392 MB | 99.1 % | 97.3 % | 1.8 % | 0.93 | 99.2 / 99.2 / 0.0 % |
| + layer 3 fp32 | 425 MB | 99.4 % | 97.3 % | 2.1 % | 0.94 | 100 / 99.2 / 0.8 % |
| + layers 3, 31, 18 fp32 | 491 MB | 97.6 % | 94.9 % | 2.7 % | 0.93 | 100 / 99.2 / 0.8 % |
| HQQ | 426 MB | 97.9 % | 96.1 % | 1.8 % | 0.93 | 97.7 / 97.0 / 0.8 % |
| block 64 | 370 MB | 96.1 % | 92.8 % | 3.3 % | 0.90 | 97.7 / 96.2 / 1.5 % |
| embedding + output 4-bit | **264 MB** | 98.8 % | 97.0 % | 1.8 % | 0.92 | 99.2 / 99.2 / 0.0 % |
| embedding + output 4-bit, layer 3 fp32 | 297 MB | 99.1 % | 97.3 % | 1.8 % | 0.93 | 100 / 100 / 0.0 % |
| GPTQ (16 calibration prompts) | 392 MB | 99.1 % | 97.3 % | 1.8 % | 0.93 | 99.2 / 99.2 / 0.0 % |

Note on "embedding 4-bit, layer 3 fp32": the first build came out byte-for-byte the same size as "embedding
4-bit" alone. The second quantizer pass (for the output layer) had re-quantized layer 3: `nodes_to_include` does
not stop ORT's quantizer from also taking every other fp32 MatMul. Fixed in `quantize.py` by excluding the kept
layers in every pass. That result was discarded and the variant re-run. No other variant combines both options.

Interim reading: protecting the most sensitive layer changes nothing measurable (330 vs 329 of 332 shown).
Protecting three layers is *more* precise yet scores slightly lower (324/332: 3 repetition loops, 4 unsupported).
Decoding is greedy and deterministic, so this isn't sampling noise; it's that tiny weight changes flip a handful of
borderline answers either way. **Treat differences of ~±2 points on this eval as noise.**
The distilled model is already at the ceiling of this eval, so the remaining question for Phase 3 is how far
size can come *down* without losing it.

**Phase 3 findings.**
- **Winner: 4-bit embedding + output table, 264 MB** (−128 MB, −33 % vs 392 MB) at 97.0 % shown & faithful,
  within noise of the 97.3 % baseline, with 0 % fabrication shown on held-out projects.
- Keeping layer 3 in fp32 on top of that costs 33 MB (297 MB) for +0.3 points: inside the noise band, not worth it.
- GPTQ ties round-to-nearest exactly (97.3 %) at the same size. It doesn't beat the distilled 4-bit model, so per
  Ratul's rule Phase 4 vocabulary reduction runs on the standard (round-to-nearest) distilled model only; the
  GPTQ vocab variants are skipped. With the model already at this eval's ceiling, a better rounding method has
  nothing left to recover.
- HQQ (+34 MB, −1.2 points) and block 64 (−22 MB, −4.5 points, mostly number errors) are both rejected.

## Phase 4 — Vocabulary compression

**Question.** SmolLM2's token table has 49,152 entries × 960 dims (189 MB in fp32, about half the 392 MB
download). A portfolio assistant only talks about the site's content. Can the unused rows just be cut?

**How it's run** (`vocab.py`).
1. Tokenize the site's content (`/content`, every string) plus the training prompts and answers. **Not the
   eval set:** eval phrasings must survive on what's left.
2. Keep: special tokens, all single-byte tokens (so *any* text still encodes; an unknown word splits into
   smaller pieces and never becomes "unknown"), every token seen in step 1, optionally the K most frequent
   merges as an English buffer, plus every merge needed to build a kept token (closure, so the BPE rules stay
   valid).
3. Rewrite the tokenizer with contiguous new ids and slice the embedding / output rows to match. No
   retraining.
4. Export, quantize, same eval and fact-check.

**Engineering decisions and checks.**
- *Exactness check built in:* all 10,568 corpus strings tokenize to exactly the old ids (remapped);
  emoji / accents / unseen words round-trip through bytes.
- *Same model, verified:* greedy generation on an eval question gives the identical answer before and after
  (the eval question itself tokenized to 184 tokens instead of 182, because its phrasing isn't in the corpus).
- *Side effect:* the output layer can now only produce site-vocabulary tokens, a mild built-in form of
  constrained decoding.
- *Variants:* K = 0 (5,439 tokens; embedding 189 → 21 MB fp32) and K = 4096 (an everyday-English buffer for
  visitors' questions); then K = 0 with the table also at 4-bit.

**First run (invalid: tokenizer bug, kept for the record)** (332 questions):

| Variant | Size | Shown | Shown & faithful | Fabrication shown | Held-out shown / faithful / fabrication |
|---|---|---|---|---|---|
| Phase 3 pick: 4-bit embedding, full vocab | 264 MB | 98.8 % | 97.0 % | 1.8 % | 99.2 / 99.2 / 0.0 % |
| vocab K=0 (5,439 tokens) | 224 MB | 97.9 % | 96.1 % | 1.8 % | 95.5 / 93.9 / 1.5 % |
| vocab K=4096 | 231 MB | 98.2 % | 94.6 % | 3.6 % | 97.7 / 93.2 / 4.5 % |
| vocab K=0 + 4-bit table | 210 MB | 97.0 % | 94.9 % | 2.1 % | 93.2 / 92.4 / 0.8 % |

The held-out drop (≈5 points) was too big to be noise, so I compared answers one by one. Of 7 answers K=0
broke that the 264 MB model got right, **6 were the same bug: "Minerva" came out as "Minecraft"**. Cause: the
corpus only ever has "Minerva" at the start of a string (the project's title field). Mid-sentence, the site
composes "Limitations of Minerva:", and BPE splits " Minerva" (with a leading space) as `ĠMin erv a`. `ĠMin`
was not in the corpus, so it was dropped, and the reduced tokenizer fell back to `ĠM in erv a`, a split the
model never saw for that name, so it drifted to a more familiar word. The built-in exactness check passed
because it only checked the corpus strings, which never contained " Minerva".

**Fix** (`vocab.py`): every word in the corpus is also added on its own, with and without a leading space, so
mid-sentence uses of any site word keep their original tokens. A new `--check EVAL.jsonl` option measures
(without influencing the token choice) how many real prompts still tokenize differently: 243 of 664 messages
before the fix, 162 after, and **every remaining difference is in the visitor's own wording** ("I'd",
"curious", "Describe", "Walk me through"), never in site content. That is the case the K=4096 English buffer is
for. The fixed K=0 vocabulary has 6,984 tokens (26.8 MB fp32 instead of 20.9).

**Results (fixed tokenizer)** (332 questions; "Minecraft" errors: 7 before the fix, 0 in every rerun):

| Variant | Tokens | Size | Shown | Shown & faithful | Fabrication shown | Held-out shown / faithful / fabrication |
|---|---|---|---|---|---|---|
| Phase 3 pick: 4-bit embedding, full vocab | 49,152 | 264 MB | 98.8 % | 97.0 % | 1.8 % | 99.2 / 99.2 / 0.0 % |
| vocab K=0 | 6,984 | **230 MB** | 99.7 % | **98.5 %** | 1.2 % | 100 / 100 / 0.0 % |
| vocab K=4096 | 8,606 | 236 MB | 98.8 % | 97.0 % | 1.8 % | 99.2 / 99.2 / 0.0 % |
| vocab K=0 + 4-bit table | 6,984 | **212 MB** | 99.7 % | 97.6 % | 2.1 % | 100 / 99.2 / 0.8 % |

**Phase 4 findings.**
- Cutting the vocabulary to the site's words costs nothing measurable: every variant is within noise of the
  97.3 % distilled baseline (K=0 even scores highest, 98.5 %, but +1.2 points is inside the ±2-point band).
- 212 MB (K=0 with the table at 4-bit) is the smallest model that keeps accuracy: −180 MB vs the distilled
  4-bit model, −563 MB vs the published Qwen (775 MB), with a higher score on this set (97.6 % vs 92.2 %).
- The everyday-English buffer (K=4096) adds 6 MB and buys nothing: visitors' phrasings that leave the site
  vocabulary just split into smaller pieces, and the model copes.
- Once the table is tiny, quantizing it to 4-bit saves only 18 MB (230 → 212 MB); the 4-bit layers are now
  ~95 % of the file.
- Caveat: this set has steered every decision since Phase 3. The frozen 231-question final test (next) is
  the unbiased check.

## Half-precision scales (added after Phase 4, Ratul's request)

**Question.** Every 4-bit block of 32 weights carries one fp32 scale: 39 MB of the 212 MB file. Can they be
stored as fp16? ONNX Runtime's MatMulNBits only takes fp16 scales when the whole graph runs in fp16, so
`quantize.py --fp16` converts the quantized graph to half precision (activations, scales, KV cache, logits) and
writes `model_q4f16.onnx`, which transformers.js loads with `dtype: "q4f16"`.

| Model | Size | Brotli | Shown & faithful | Held-out faithful / fabrication | Median s / answer (CPU, idle, 20 q) |
|---|---|---|---|---|---|
| Published Qwen | 787 MB* | 437 MB | 92.2 % | n/a | n/a |
| 4-bit table (Phase 3 pick) | 264 MB | 241 MB | 97.0 % | 99.2 / 0.0 % | 3.81 |
| same, fp16 | 238 MB | 222 MB | 97.0 % | 99.2 / 0.0 % | 3.98 |
| vocab cut + 4-bit table | 212 MB | 196 MB | 97.6 % | 99.2 / 0.8 % | 3.35 |
| **same, fp16** | **191 MB** | **178 MB** | **97.6 %** | 99.2 / 0.8 % | 3.51 |

\*folder incl. tokenizer; the model file alone is 775 MB.

**Findings.**
- fp16 costs nothing measurable: identical scores on both pairs (321 / 332 answers word-for-word identical for
  the 264 → 238 MB pair; the rest differ in wording only).
- ~5 % slower on the CPU (WebAssembly-equivalent) path; GPUs (WebGPU) normally run fp16 at least as fast.
- **191 MB is the smallest model that keeps accuracy: 25 % of Qwen's size on disk.** Over the wire, if the host
  compresses, the gap is smaller (178 vs 437 MB), because Qwen's full-precision word table compresses well.

## Phase 5 — Lossless compression, SVD, unstructured pruning, constrained decoding
**Plan.** gzip/brotli transfer sizes; SVD low-rank on MLPs; magnitude pruning (expected no size gain without
sparse kernels — a negative control); constrained decoding (`constrained.py`: the model may only emit tokens
from the grounded draft plus connectors). **Results: all rejected.**

*Weight probes on the distilled model* (`probe.py`, KL to the fp32 model and top-1 agreement on 24 training
prompts; no retraining):

| Variant | KL | Top-1 agreement |
|---|---|---|
| 4-bit (shipped method) | 0.016 | 98.4 % |
| SVD, 90 / 75 / 50 % rank on MLPs | 13–18 | ≤ 0.5 % |
| Magnitude sparsity 30 % (+4-bit) | 0.10 (0.08) | 95.9 % (97.0 %) |
| Magnitude sparsity 50 % (+4-bit) | 4.0 | 31–33 % |

SVD destroys the model at every rank tried; small-model MLPs aren't low-rank. 30 % sparsity is nearly
harmless but saves nothing without sparse kernels, which onnxruntime-web doesn't have.

*Constrained decoding* (111-question subset, fp32 PyTorch): unconstrained 97.3 % shown / 96.4 % shown &
faithful / 0.9 % fabrication shown; constrained 100 % / 97.3 % / 2.7 %. More replies pass the rule check, but
the fact-checker finds *more* unsupported replies get through: restricting the vocabulary to draft words stops
invented names, not invented claims. Within noise on accuracy, and it would need a custom browser sampler.
Rejected.

*Transfer compression* (brotli q5): the 392 MB model → 267 MB (68 %), but the 4-bit-embedding models barely
compress (264 → 241 MB, 91 %), and the 238 MB model → 222 MB. 4-bit data is already near-random bytes.
Worth enabling on the host, but it doesn't change the ranking.

---

## Phase 6 — Distillation chain (designed; deferred, not queued)

**Question.** Can each round's student teach a smaller student, which teaches a smaller one again, and does
that chain beat training each size straight from the best teacher? Ratul's design; decisions from the scoping
discussion are recorded here *before* any result exists.

**Ladders**
- 360M: Phase 1 distilled model (32 layers) → 30 → 28 → … → 16 layers, removing **2 layers per round**
  (ShortGPT block influence recomputed on each round's teacher). The student starts as its teacher minus two
  layers ("the same model, just pruned").
- 135M branch: SmolLM2-135M-Instruct (30 layers) taught by the 32-layer distilled model, then −2 layers per
  round down to 22. Same tokenizer as the 360M, so logits can be distilled.
- **Stopping rule** (dev set): a ladder stops when "shown & faithful" falls below 70.8 %, the original
  fine-tune's score.

**One round**
1. Teacher = previous round's student. It answers the 355 distillation prompts 4× (1 greedy + 3 sampled at
   T 0.8), running as the 4-bit browser model, exactly as Qwen did in Phase 1.
2. Filter with the site's rule check + the NLI judge + coverage ≥ 0.6 (`build_distill.py`, as in Phase 1).
3. Train the student (`train_chain.py`): **full fine-tune** (Phase 2 healed with LoRA, which can't rebuild
   removed layers well), 2 epochs, lr 5e-5, batch 4. Teacher logits from the full-precision teacher.
4. 4-bit export as shipped, then the 332-question dev eval + NLI judge.

**Grounding against error build-up (Ratul's three proposals)**
| Proposal | Implementation | Note |
|---|---|---|
| Data mixing with gold data | 30 % of every epoch's examples are the fixed round-0 set (the 742 filtered Qwen answers), trained with plain cross-entropy | There is no human-written rewording data. The closest thing is this set: produced once by the strongest model, filtered by the check + judge, never regenerated. That is what "anchor" means here. |
| Reverse KL | KL(student ‖ teacher) on teacher-written answers, × T² | Off-policy (on the teacher's text). True GKD also samples from the student during training; that roughly doubles a CPU round, so it's left out. |
| Temperature + masking uncertain tokens | T ∈ {1, 2} chosen in round 1 (T 2 kept only if > 2 points better); positions where the teacher's entropy is > 1 nat are dropped from the loss | A quantile mask was the first plan. The smoke test showed the teacher's median entropy is 0.002 nats, so "the top 20 %" would have masked near-certain tokens. Switched to an absolute cut-off. |

**Comparisons (what makes it a result, not just a curve)**
| Comparison | Arms | Where |
|---|---|---|
| Logits vs text ("the check") | c28 (reverse-KL logits) vs c28-text (cross-entropy on the same answers) | Round 2, identical teacher, data and starting weights |
| Each grounding measure, leave-one-out | c28 vs c28-fkl (forward KL), c28-nomask (no mask, T 1), c28-noanchor (no gold mix) | Round 2 |
| Chain vs direct | c24, c20 vs d24, d20: same recipe, one-shot pruned and taught straight by the 32-layer model | Also vs Phase 2's 28/24/20 (LoRA, Qwen text) |
| 135M: logits from 360M vs text from Qwen | b30 vs d135 (Phase 1 recipe on 135M) | |
| Error build-up | Fabrication rate and the teacher-data filter's rejection rate, per round | Every round |

The single-round ablations show each measure's immediate effect. The anchor's real job, stopping drift across
many rounds, would need a whole second, unanchored chain. That isn't scheduled; it's an option if c28-noanchor
looks close.

**Final test (frozen before any chain training).** `buildFinalTestSet` in `research.ts`: 231 questions, all new
phrasings (a unit test asserts none appears in any earlier set), 45 about the held-out projects. It includes 45
"probe" questions that invite a made-up fact the content lacks (users, funding, release date). File hash
`cdc643d7…f8cdeaf`. The chain script refuses to run if it changes. It runs **once, at the end**, on every model:
- the Qwen teacher
- the original fine-tune
- the control model
- the distilled model
- Phase 2 pruned models
- the best Phase 3/4 variants
- every chain, ablation and control model

The 332-question set has steered decisions since Phase 3, so from here it is the *development* set (stopping
rule, T choice). Caveat: the final test has new wordings, not new facts; for the seen projects the content was
in training.

**Cost (estimate).** Teacher data ~1.5 h per round, training ~1.5–2 h, export + dev eval ~0.75 h. In the worst
case (no early stop) the plan comes to:
- 21 trainings
- 12 teacher-data rounds
- ~25 final-test evals

That's **~60–80 h** on this 4-core machine. The stopping rule will likely end both ladders early, making it
~40–50 h. Order of work, so partial results are useful:
1. Round 1 + T choice
2. Round 2 + all four ablations
3. Deeper rounds
4. d24 / d20
5. 135M branch + d135
6. Final test

## Frozen final test (231 questions, run once)

The development set (332 questions) chose every design. To check that the choice wasn't tuned to it, a
separate 231-question set (`final.jsonl`, new phrasings, 45 questions on held-out projects) was frozen
before any of these models existed and run once per shortlisted model. Noise ≈ ±3 points (±7 on held-out).

| Model | Size | Shown | Shown & faithful | Fabrication shown | Dev shown & faithful |
|---|---|---|---|---|---|
| Published Qwen2.5-0.5B | 775 MB | 87.0 % | 86.1 % | 0.9 % | 92.2 % |
| KD + 4-bit embedding | 264 MB | 94.4 % | 93.5 % | 0.9 % | 97.0 % |
| **KD + 4-bit embedding + fp16 scales (chosen)** | **238 MB** | **94.8 %** | **93.9 %** | **0.9 %** | (= 264 MB) |
| Vocab 8,606 tokens + 4-bit table | 236 MB | 94.4 % | 91.8 % | 2.6 % | 97.0 % |
| Vocab 6,984 + 4-bit table | 212 MB | 95.2 % | 90.5 % | 4.8 % | 97.6 % |
| Same + fp16 scales | 191 MB | 95.2 % | 90.5 % | 4.8 % | 97.6 % |

- Every distilled model beats the 775 MB Qwen by 4–8 points on unseen phrasings, at under a third of the size.
- The vocabulary cuts, tied or ahead on the dev set, fall behind here. New phrasings use words outside the
  site's text: a question saying "in a nutshell" made the 212/191 MB models write "nauthell" (5 times), and
  the 236 MB model "nuthell" twice. The fabrication rate rises from 0.9 % to 2.6–4.8 %.
- The 238 MB model gives the same answer as the 264 MB one on 222 of 231 questions. Half precision is free.
- The 238 MB model's 14 failures: 12 are *limitations* questions opening with an unsupported filler sentence
  ("X has a few areas where it needs work"; 8 of these blocked by the rule check, so the visitor saw the
  draft), 1 number error, 1 other. That's the target for the next fine-tune (NEXT_STEPS.md).

## Vocabulary minimisation sweep (Ratul's request, replaces the "16k words" fix)

**Question.** How small can the vocabulary get before the "nutshell" error appears?
**Method** (`vocab_sweep.py`, exact, no generation needed). A vocabulary cut only slices rows, so a reply
changes only if it needs a removed token. For each size in a grid from 6,984 to 49,152 tokens, every reply the
full model gave on dev, final and a new 182-question colloquial probe (`vprobe.jsonl`: "TL;DR on X?",
"Gimme the lowdown on X", "nuts and bolts"…) is checked for removed tokens. The serious case, an **echo
loss**, is a removed token that also appears in the visitor's question, so the model is likely to copy it.

| Tokens kept | Echo losses: probe (182) | dev (332) | final (231) |
|---|---|---|---|
| ≤ 16,000 | 4 | 0–3 | 19 |
| 24,000–32,000 | 2 | 0 | 12–19 |
| 49,152 (full) | 0 | 0 | 0 |

Words lost even at 32k: *internally, unfinished, showcased, stuff, nutshell, hood*. **The minimum safe
vocabulary is the full one.** The ~26 MB saving isn't worth a model that misspells visitors' own words, so
the chosen model keeps all 49,152 tokens.

## Colloquial probe (182 questions, 238 MB model)

`vprobe.jsonl` (182 questions, 36 on held-out projects): colloquial phrasings none of the models trained on
("TL;DR on X?", "Gimme the lowdown on X", "Describe the nuts and bolts of X"). It was built for the vocabulary
sweep, then also scored for the chosen model.

| | n | Shown | Shown & faithful | Fabrication shown |
|---|---|---|---|---|
| All | 182 | 96.7 % | 92.9 % | 3.8 % |
| Held-out projects | 36 | 97.2 % | 97.2 % | 0.0 % |
| Seen projects | 146 | 96.6 % | 91.8 % | 4.8 % |

All 7 shown-but-unsupported replies are framing sentences, not invented facts: "Here's how Nautilus works
step-by-step." (3×), "Nautilus has a few areas it needs work on.", "NEXUS has a few things missing.", one
that runs the summary into a framing clause, and one borderline ("NEXUS (this website) has a few pages").
This is the same filler-opener pattern as on the final test, and the round-2 fine-tune targets it.

## Browser deployment

**Kernel gap.** onnxruntime-web's WebAssembly build has no `GatherBlockQuantized` kernel, so any model with a
4-bit embedding fails to load in a browser without WebGPU. `portable_gather.py` rewrites that node with
standard ops over the same packed bytes (gather the needed rows as uint8, split the nibbles, apply zero
point and scale). The download size is unchanged; output is identical for fp32 scales and within one fp16
rounding step for fp16 scales (same top token at every position). A first version dequantized the whole
table before the lookup, and that cost about 30 s per answer.
Full check on the frozen final test (231 questions, Node): the portable 238 MB build gives the same answer as
the original on 226/231. The 5 that differ follow from the fp16 rounding (one better, one worse, three
neutral), and the scores match: 95.2 % shown, **94.4 %** shown & faithful, 0.9 % fabrication shown (original:
94.8 / 93.9 / 0.9 %). The portable build is the one to ship.

**Timings** (`latency/`, headless Chromium with the site's own runtime files and settings: greedy, up to
120 new tokens; 2 questions per model; served locally, so load excludes the download; this container's
4 CPU cores, no GPU). The site today sends no COOP/COEP headers, so wasm runs single-threaded; "threads" is
the same page with those headers.

| Model | Threads | Load | First token | Full answer |
|---|---|---|---|---|
| Qwen 775 MB | off | 11.6 s | 12.3 s | 104 s |
| Qwen 775 MB | on | 14.6 s | 10.7 s | 74 s |
| SmolLM2 distilled 392 MB | off | 6.3 s | 12.1 s | 98 s |
| SmolLM2 distilled 392 MB | on | 6.7 s | 6.5 s | 58 s |
| **238 MB (portable)** | off | 9.4 s | 11.9 s | 111 s |
| **238 MB (portable)** | on | 10.3 s | 9.5 s | 83 s |
| 264 MB (portable, fp32 scales) | off / on | 5.6 / 7.0 s | 12.6 / 10.2 s | 123 / 87 s |

Reading it:
- Without WebGPU, every model takes over a minute per answer on this CPU, so the design (show the grounded
  draft at once, swap in the model's rewrite when ready) is needed. Threads cut answer time by 25–40 %.
- The 238 MB model is about as fast as Qwen on wasm, but slower than the 392 MB one. The likely reason (not
  isolated yet) is the separate 4-bit output layer (MatMulNBits) versus the 392 MB model's float lookup.
  Sharing one table for input and output (NEXT_STEPS #2) would test this and save 25 MB.
- fp16 scales cost nothing measurable on wasm here.
- **WebGPU speed was not measured.** The only WebGPU in this container is SwiftShader (software, no
  `shader-f16`), so it says nothing about real GPUs. The site needs a phone and laptop test before launch.

**Download time** for the 238 MB file (222 MB with brotli, if the host serves it compressed): ~18 s at
100 Mbit/s, ~1 min at 30 Mbit/s, ~3 min at 10 Mbit/s. Qwen's 775 MB (437 MB brotli) takes 2× (compressed) to 3.3× (uncompressed) as long.
It's a one-time cost; the browser caches it.

## Summary table (accuracy · size · speed)

| Model | Download | Brotli | Dev shown & faithful | Final shown & faithful | Fabrication shown (final) |
|---|---|---|---|---|---|
| Published Qwen2.5-0.5B | 775 MB | 437 MB | 92.2 % | 86.1 % | 0.9 % |
| SmolLM2-360M original fine-tune | 392 MB | — | 70.8 % | — | — |
| SmolLM2-360M distilled | 392 MB | 267 MB | 97.3 % | — | — |
| + 4-bit embedding | 264 MB | 241 MB | 97.0 % | 93.5 % | 0.9 % |
| **+ fp16 scales (chosen)** | **238 MB** | **222 MB** | 97.0 % | **93.9 %** | 0.9 % |
| Vocab cut + 4-bit table + fp16 | 191 MB | 178 MB | 97.6 % | 90.5 % | 4.8 % |
