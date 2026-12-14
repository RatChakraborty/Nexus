"""Greedy generation on a JSONL split, for scoring. Usage: python generate.py MODEL_DIR SPLIT.jsonl OUT.json"""
import json, sys, time
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

model_dir, split, out = sys.argv[1:4]
tok = AutoTokenizer.from_pretrained(model_dir)
model = AutoModelForCausalLM.from_pretrained(model_dir, torch_dtype=torch.float32).eval()
rows = [json.loads(l) for l in open(split)]
for i, r in enumerate(rows):
    ids = tok.apply_chat_template(r["messages"], add_generation_prompt=True, return_tensors="pt", return_dict=True)["input_ids"]
    t = time.time()
    with torch.no_grad():
        o = model.generate(ids, max_new_tokens=160, do_sample=False, repetition_penalty=1.1)
    r["raw"] = tok.decode(o[0, ids.shape[1]:], skip_special_tokens=True).strip()
    r["secs"] = round(time.time() - t, 1)
    print(f"{i + 1}/{len(rows)} {r['secs']}s", flush=True)
json.dump(rows, open(out, "w"))
