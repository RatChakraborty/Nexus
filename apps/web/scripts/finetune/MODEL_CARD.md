---
license: apache-2.0
base_model: Qwen/Qwen2.5-0.5B-Instruct
library_name: transformers.js
pipeline_tag: text-generation
language:
  - en
tags:
  - onnx
  - transformers.js
  - lora
---

# NEXUS on-device rewording model

A LoRA fine-tune of [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct), merged and
exported to ONNX with 4-bit weights, for the opt-in on-device assistant on Ratul Chakraborty's portfolio site.

**What it does.** The site's assistant picks an approved answer from the site's own content. This model
rewords that answer for the visitor's question, in the browser, with
[transformers.js](https://huggingface.co/docs/transformers.js). It is not a general chat model and is not
meant to answer from memory.

**Training data.** 148 question/answer pairs generated from the site's public content: each input is the
visitor's question plus the site's answer, and each target is a rewording that uses only facts in that
answer. No private data.

**Evaluation.** 98 held-out questions, including three projects excluded from training. The site checks
every reply (numbers, links, pronouns, vocabulary, item/detail pairs, repetition) and falls back to the
fixed answer if a check fails. Pass rates for this 4-bit file, run with transformers.js: 96% overall
(94/98; the base model passes 13%); 92% on topics seen in training; 100% on held-out projects. The four
rejections: two shortened a version number (v0.1.0 to v0.1) and two copied a first-person phrase from the
source text, which has since been rewritten. A manual review of the passing replies found no invented
facts; some are terser than the full-precision model ("Status: Experimental, ...") or drop a detail.

**Limitations.** Small model: it can still mis-combine details, which is why the site checks every reply
and never lets it choose actions. English only.

Files: `onnx/model_q4.onnx` (MatMulNBits, 4-bit asymmetric, block size 32; about 775 MB), tokenizer and config.
