"""Structured layer pruning (ShortGPT-style block influence).

Usage:
  python prune.py score MODEL_DIR PROMPTS.jsonl OUT.json [n_prompts]
      Block influence of each decoder layer: 1 - cosine(hidden state in, hidden state out), averaged over the
      tokens of the prompts. Low influence = the layer barely changes its input = candidate for removal.
  python prune.py drop MODEL_DIR SCORES.json N OUT_DIR
      Removes the N least influential layers (never the first or last) and saves a smaller model. Accuracy is
      then recovered by fine-tuning ("healing") with train.py.
"""
import json, sys
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

cmd = sys.argv[1]
torch.set_num_threads(4)

if cmd == "score":
    model_dir, prompts, out = sys.argv[2:5]
    n = int(sys.argv[5]) if len(sys.argv) > 5 else 60
    tok = AutoTokenizer.from_pretrained(model_dir)
    model = AutoModelForCausalLM.from_pretrained(model_dir, torch_dtype=torch.float32).eval()
    rows = [json.loads(l) for l in open(prompts)][:: max(1, len([0 for _ in open(prompts)]) // n)][:n]
    L = model.config.num_hidden_layers
    total, count = torch.zeros(L), 0
    with torch.no_grad():
        for r in rows:
            text = tok.apply_chat_template(r["messages"], tokenize=False, add_generation_prompt=True)
            ids = tok(text, return_tensors="pt", add_special_tokens=False)["input_ids"][:, :768]
            hs = model(ids, output_hidden_states=True).hidden_states  # L + 1 tensors: input to layer i is hs[i]
            for i in range(L):
                cos = torch.nn.functional.cosine_similarity(hs[i][0], hs[i + 1][0], dim=-1)
                total[i] += (1 - cos).sum()
            count += ids.shape[1]
    bi = (total / count).tolist()
    json.dump({"block_influence": bi, "order_least_first": sorted(range(L), key=lambda i: bi[i])}, open(out, "w"), indent=1)
    for i, v in enumerate(bi):
        print(f"layer {i:2d} influence {v:.4f}")

elif cmd == "drop":
    model_dir, scores, n, out = sys.argv[2], sys.argv[3], int(sys.argv[4]), Path(sys.argv[5])
    order = json.load(open(scores))["order_least_first"]
    model = AutoModelForCausalLM.from_pretrained(model_dir, torch_dtype=torch.float32)
    L = model.config.num_hidden_layers
    drop = [i for i in order if i not in (0, L - 1)][:n]
    keep = [i for i in range(L) if i not in drop]
    model.model.layers = torch.nn.ModuleList([model.model.layers[i] for i in keep])
    for new_i, layer in enumerate(model.model.layers):
        layer.self_attn.layer_idx = new_i
    model.config.num_hidden_layers = len(keep)
    if getattr(model.config, "layer_types", None):
        model.config.layer_types = [model.config.layer_types[i] for i in keep]
    out.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(out, safe_serialization=True)
    AutoTokenizer.from_pretrained(model_dir).save_pretrained(out)
    json.dump({"dropped": sorted(drop), "kept": keep}, open(out / "pruning.json", "w"))
    n_params = sum(p.numel() for p in model.parameters())
    print(f"dropped {sorted(drop)}; {len(keep)} layers left; {n_params / 1e6:.0f}M parameters")
