# Fine-tuning the on-device model

The on-device assistant rewords NEXUS's checked answers. The stock Qwen2.5-0.5B-Instruct invents details
when it does that, so it is fine-tuned (LoRA) on rewordings built from the site's own content.

Re-run this when the content changes enough that answers read differently.

```bash
python -m venv .venv && .venv/bin/pip install -r requirements.txt
```

1. **Dataset** (from `apps/web`): `DATASET_OUT=/tmp/ft-data npx vitest run -c scripts/finetune/vitest.config.ts build`
   writes `train.jsonl` and `test.jsonl`. Minerva, Greek and PACT are held out entirely, and some question
   phrasings are test-only. Every target must pass the site's reply check.
2. **Train**: `python train.py <Qwen2.5-0.5B-Instruct dir> /tmp/ft-data /tmp/ft-run 3`
   (about 17 minutes on 4 CPU cores). Writes the LoRA adapter and a merged model.
3. **Evaluate**: `python generate.py /tmp/ft-run/merged /tmp/ft-data/test.jsonl /tmp/out.json`, then
   `OUTS=/tmp/out.json npx vitest run -c scripts/finetune/vitest.config.ts score` writes `out.json.report.md`.
4. **Export for the browser**: `optimum-cli export onnx --model /tmp/ft-run/merged --task text-generation-with-past /tmp/ft-onnx`,
   then `python quantize.py /tmp/ft-onnx /tmp/ft-run/merged /tmp/ft-web --asymmetric` and copy the base model's
   `tokenizer_config.json` (it carries the chat template) into `/tmp/ft-web`.
5. Re-score the 4-bit export with transformers.js before publishing it, since quantization can change outputs.
