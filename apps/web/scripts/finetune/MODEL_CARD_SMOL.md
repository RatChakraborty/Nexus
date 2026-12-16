---
license: apache-2.0
base_model: HuggingFaceTB/SmolLM2-360M-Instruct
library_name: transformers.js
pipeline_tag: text-generation
language:
  - en
tags:
  - onnx
  - transformers.js
  - lora
  - knowledge-distillation
---

# NEXUS on-device rewording model (SmolLM2-360M, 238 MB)

A LoRA fine-tune of [SmolLM2-360M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct),
distilled from a fine-tuned Qwen2.5-0.5B. It is merged and exported to ONNX with 4-bit weights, a 4-bit
embedding table and fp16 scales, and it runs the opt-in on-device assistant on Ratul Chakraborty's
portfolio site.

**What it does.** The site's assistant picks an approved answer from the site's own content. This model
rewords that answer for the visitor's question, in the browser, with
[transformers.js](https://huggingface.co/docs/transformers.js). It is not a general chat model and is not
meant to answer from memory.

**Training data.** 742 rewordings written by the teacher model (the site's earlier fine-tuned
Qwen2.5-0.5B) for 338 questions generated from the site's public content. An answer was kept only if it
passed the site's reply check, a DeBERTa-v3 NLI fact-checker found every sentence supported by the site's
answer, and it covered at least 60 % of that answer. No private data.

**Evaluation.** Each reply is "shown" if it passes the site's reply check, and "faithful" if the NLI
fact-checker supports every sentence. Results for this file:

| Test | Questions | Shown | Shown & faithful | Unsupported sentence shown |
|---|---|---|---|---|
| Frozen final test (new phrasings, 45 on projects held out of training) | 231 | 95.2 % | 94.4 % | 0.9 % |
| Colloquial probe ("TL;DR on X?", "nuts and bolts") | 182 | 96.7 % | 92.9 % | 3.8 % |

On the same final test, the 775 MB Qwen2.5-0.5B model it replaces scores 87.0 % / 86.1 % / 0.9 %. Most
remaining failures are vague opening sentences ("Here's how X works step-by-step.") rather than invented
facts. When a reply fails the check, the site shows its own answer instead.

**Limitations.** Small model: it can still add filler or mis-combine details, which is why the site checks
every reply and never lets it choose actions. English only. Questions about this site only.

**Files.** `onnx/model_q4f16.onnx` (about 238 MB): MatMulNBits 4-bit asymmetric weights (block size 32) with
fp16 scales. The embedding table is stored as packed 4-bit bytes and unpacked with standard ONNX ops, so
it loads on both the WebGPU and WebAssembly backends of onnxruntime-web. Tokenizer and config are included.
Load with `dtype: "q4f16"`.
