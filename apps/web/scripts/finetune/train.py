"""LoRA fine-tune of a small chat model (Qwen2.5-0.5B-Instruct, SmolLM2-360M-Instruct) to reword NEXUS's checked answers faithfully.

Usage: python train.py BASE_MODEL_DIR DATA_DIR OUT_DIR [epochs]
Loss is computed on the target reply only. Runs on CPU (slowly) or GPU.
"""
import json, math, random, sys, time
from pathlib import Path

import torch
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer

base, data_dir, out_dir = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
epochs = int(sys.argv[4]) if len(sys.argv) > 4 else 3
torch.manual_seed(0)
random.seed(0)

tok = AutoTokenizer.from_pretrained(base)
# End-of-turn marker: both ChatML models use <|im_end|>; otherwise fall back to the EOS token.
END = "<|im_end|>" if "<|im_end|>" in tok.get_vocab() else tok.eos_token
model = AutoModelForCausalLM.from_pretrained(base, torch_dtype=torch.float32)
model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, task_type="CAUSAL_LM",
                                         target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]))
model.print_trainable_parameters()

def encode(row):
    prompt = tok.apply_chat_template(row["messages"], tokenize=False, add_generation_prompt=True)
    p_ids = tok(prompt, add_special_tokens=False)["input_ids"]
    t_ids = tok(row["target"] + END, add_special_tokens=False)["input_ids"]
    ids = (p_ids + t_ids)[:768]
    labels = ([-100] * len(p_ids) + t_ids)[:768]
    return torch.tensor(ids), torch.tensor(labels)

rows = [json.loads(l) for l in open(data_dir / "train.jsonl")]
data = [encode(r) for r in rows]
opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=2e-4, weight_decay=0.0)
batch = 4
steps = epochs * math.ceil(len(data) / batch)
sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: min(1.0, (s + 1) / 10) * max(0.0, 1 - s / steps))
model.train()
step, t0 = 0, time.time()
for ep in range(epochs):
    random.shuffle(data)
    for i in range(0, len(data), batch):
        opt.zero_grad()
        total = 0.0
        chunk = data[i:i + batch]
        for ids, labels in chunk:
            loss = model(input_ids=ids[None], labels=labels[None]).loss / len(chunk)
            loss.backward()
            total += loss.item()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        opt.step(); sched.step(); step += 1
        if step % 5 == 0 or step == steps:
            print(f"epoch {ep + 1} step {step}/{steps} loss {total:.3f} {time.time() - t0:.0f}s", flush=True)

out_dir.mkdir(parents=True, exist_ok=True)
model.save_pretrained(out_dir / "adapter")
merged = model.merge_and_unload()
merged.save_pretrained(out_dir / "merged", safe_serialization=True)
tok.save_pretrained(out_dir / "merged")
print("saved", out_dir)
