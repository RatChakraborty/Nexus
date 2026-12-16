# NEXUS on-device assistant: executive summary (draft for Ratul's review)

**Why we ran it.** NEXUS can answer visitors with a language model that runs in their own browser: no
server cost, and questions never leave the device. The first model, a fine-tuned Qwen2.5-0.5B, was a 775 MB
download, too heavy for a portfolio visitor. The question: how small can the model get without inventing
facts about Ratul's work more often?

**How it's built.** The design is modular, so the model is the smallest part of the system. Facts come from
an approved index of the site's content. The model only rewords the grounded answer for the visitor's
question. A rule check and the fallback to the grounded text sit after it. The model can be swapped without
touching what NEXUS knows, and it never answers from memory.

**What we did.** We distilled the Qwen model into SmolLM2-360M, training it only on teacher answers that
passed an NLI fact-checker. We then tested every compression lever we could find: 4-bit weights, a 4-bit
embedding table, half-precision scales, layer pruning, low-rank factorisation, sparsity, vocabulary cuts
and constrained decoding. A lever was kept only if a frozen test set, untouched by any earlier decision,
agreed.

**Result.** The model is 238 MB, 3.3× smaller than the original. On 231 unseen phrasings, 94.4 % of
replies are shown and fully supported, against 86.1 % for the 775 MB model, with the same 0.9 % rate of
unsupported claims reaching a visitor. On the 45 questions about projects it never trained on, the two are
within noise (88.9 % vs 93.3 %, ±7).

**Why it's interesting.**
- *The student beat its teacher.* Training on verified answers only gave a cleaner signal than the
  teacher's own behaviour. For a narrow, grounded task, specialisation beats size.
- *Negative results were as useful as the wins.* Pruning and low-rank factorisation broke the model.
  Cutting the vocabulary looked free on the development set but made the model misspell visitors' own words
  ("in a nutshell"). Only the frozen test caught that.
- *Measuring faithfulness, not fluency,* changed the ranking.

**Implications.** Narrow assistants grounded in approved content can run on-device at a fraction of the
usual size, with privacy and zero inference cost. We didn't compare against large hosted models: this is a
claim about a specific task, not general ability.

**Limits.** Without WebGPU, a full answer takes over a minute on a CPU, so visitors see the grounded text
first. Most remaining failures are vague opening sentences, which is the target of the next fine-tune.
