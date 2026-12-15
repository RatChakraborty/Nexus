# Size and speed experiments (December 2026)

All rows use the same LoRA recipe and the same 148 training / 98 test questions (45 of them on three
projects held out of training). "Pass" = the reply clears the site's reply check (`checkDeviceReply`);
anything else falls back to the fixed answer. Accuracy was run with transformers.js in Node; speed with
onnxruntime-web (WebAssembly) in headless Chromium on this 4-core sandbox CPU, decoding with the KV cache.
Real laptops will be faster in absolute terms; the ratios are what matter.

| Model | Quantization | File | Pass (all / held-out) | Browser, 1 thread | Browser, 4 threads |
|---|---|---|---|---|---|
| Qwen2.5-0.5B (published) | 4-bit layers, fp32 embedding + output | 775 MB | 94/98 (96%) / 100% | 1.42 s/token | 0.44 s/token |
| Qwen2.5-0.5B | 4-bit layers, embedding and output (untied) | 405 MB | 94/98 (96%) / 100% | 1.93 s/token | 0.58 s/token |
| Qwen2.5-0.5B | 4-bit layers and embedding, 8-bit output | 475 MB | not finished (≈40 s per answer: the 8-bit MatMulNBits path is very slow) | — | — |
| SmolLM2-360M | 4-bit layers, fp32 embedding + output | 392 MB | 77/98 (79%) / 82% | 1.09 s/token | 0.39 s/token |
| SmolLM2-360M | 4-bit layers, embedding and output | 264 MB | 65/98 (66%) / 71% | 1.37 s/token | 0.44 s/token |
| SmolLM2-360M | 4-bit layers and embedding, 8-bit output | 288 MB | 73/98 (74%) / 73% | — | — |

Findings

- Threads are the biggest speed lever: about 3.3x on 4 cores. Browsers only allow them on cross-origin
  isolated pages (COOP `same-origin` + COEP), which the site does not send yet.
- Qwen with a 4-bit embedding and output layer is half the download at the same pass rate. 20 of 98 replies
  changed: most are rewordings, but the four Greek-project answers now drop the actual finding and repeat
  "one documented result", and one events answer starts with a markdown dash. It is ~35% slower per token in
  WebAssembly (the 4-bit output layer over 151,936 tokens is slower than the fp32 SIMD MatMul).
- SmolLM2-360M is not good enough: lower pass rates, and replies that pass the check still contain invented
  sentences ("It works well so far; one thing to do is to try it out on a real-world project",
  "Ratul's hackathons are projects where Ratul learns new things"). Its 4-bit output layer also runs words
  together ("privatelimits").
- 8-bit MatMulNBits is not a practical option in onnxruntime 1.2x: far slower than 4-bit or fp32.

Reproduce: `python quantize.py <onnx> <merged> <out> --asymmetric [--lm-head 4] [--embed 4]`.
