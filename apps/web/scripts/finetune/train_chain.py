"""One round of the distillation chain: train a student on its teacher's answers, anchored to round-0 data.

Usage:
  python train_chain.py STUDENT_INIT_DIR OUT_DIR --data CHAIN.jsonl [--teacher TEACHER_DIR] [--anchor ANCHOR.jsonl]
         [--anchor-frac 0.3] [--loss rkl|fkl|text] [--T 1.0] [--mask-entropy 1.0] [--epochs 2] [--lr 5e-5]

Full fine-tune (every weight trains: a pruned student has to rebuild what the removed layers did, which LoRA
does poorly; see Phase 2). Rows are {messages, target}. Loss is on reply tokens only.

  CHAIN rows (the previous round's answers, filtered by the site check + NLI judge):
    text  cross-entropy on the teacher's answer text (sequence-level distillation; no logits)
    fkl   forward KL(teacher || student) on the teacher's full next-token distribution, scaled by T^2
    rkl   reverse KL(student || teacher), scaled by T^2: mode-seeking, so the student is not pushed to put
          probability on the teacher's low-probability (often wrong) continuations
    With --mask-entropy H > 0 (fkl/rkl), positions where the teacher's next-token entropy exceeds H nats are left
    out of the loss: the student isn't asked to copy the teacher's guesses. An absolute cut-off, not a quantile:
    the teacher is near-certain on most positions (median entropy ~0.002 nats), so "the top 20 %" would mask
    positions it is 99 % sure of. 1 nat is roughly "top choice under ~70 %".
  ANCHOR rows (fixed round-0 data that never changes between rounds): cross-entropy on the target. They make up
    --anchor-frac of each epoch's examples, so no round trains only on the previous round's outputs.
"""
import argparse, json, math, random, time
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

ap = argparse.ArgumentParser()
ap.add_argument("student"); ap.add_argument("out")
ap.add_argument("--data", required=True); ap.add_argument("--teacher"); ap.add_argument("--anchor")
ap.add_argument("--anchor-frac", type=float, default=0.3)
ap.add_argument("--loss", choices=["rkl", "fkl", "text"], default="rkl")
ap.add_argument("--T", type=float, default=1.0)
ap.add_argument("--mask-entropy", type=float, default=1.0)
ap.add_argument("--epochs", type=int, default=2); ap.add_argument("--lr", type=float, default=5e-5)
ap.add_argument("--max-steps", type=int, default=0, help="stop early (smoke tests)")
a = ap.parse_args()
torch.manual_seed(0); random.seed(0); torch.set_num_threads(4)

tok = AutoTokenizer.from_pretrained(a.student)
END = "<|im_end|>" if "<|im_end|>" in tok.get_vocab() else tok.eos_token
student = AutoModelForCausalLM.from_pretrained(a.student, torch_dtype=torch.float32)
teacher = None
if a.loss != "text":
    teacher = AutoModelForCausalLM.from_pretrained(a.teacher, torch_dtype=torch.float32).eval()
    assert teacher.config.vocab_size == student.config.vocab_size, "logit distillation needs a shared vocabulary"


def encode(row, kind):
    p = tok(tok.apply_chat_template(row["messages"], tokenize=False, add_generation_prompt=True), add_special_tokens=False)["input_ids"]
    t = tok(row["target"] + END, add_special_tokens=False)["input_ids"]
    ids = (p + t)[:768]
    return {"ids": torch.tensor(ids), "start": len(p), "kind": kind}


chain = [encode(json.loads(l), "chain") for l in open(a.data)]
anchor_pool = [encode(json.loads(l), "anchor") for l in open(a.anchor)] if a.anchor and a.anchor_frac > 0 else []
n_anchor = min(len(anchor_pool), round(a.anchor_frac / (1 - a.anchor_frac) * len(chain))) if anchor_pool else 0


@torch.no_grad()
def teacher_logits(ex):
    return teacher(ex["ids"][None]).logits[0, ex["start"] - 1:-1]


threshold = a.mask_entropy if a.mask_entropy > 0 else math.inf
masked_share = 0.0
if teacher is not None:  # the teacher's entropy at every reply position of the chain data, for the record
    ents = []
    for ex in chain:
        lp = teacher_logits(ex).log_softmax(-1)
        ents.append(-(lp.exp() * lp).sum(-1))
    ents = torch.cat(ents)
    masked_share = float((ents > threshold).float().mean())
    print(f"teacher entropy: median {ents.median():.4f}, p90 {torch.quantile(ents, 0.9):.3f} nats; "
          f"masking {masked_share:.1%} of positions (> {threshold} nats)", flush=True)


def loss_of(ex):
    logits = student(ex["ids"][None]).logits[0, ex["start"] - 1:-1]
    labels = ex["ids"][ex["start"]:]
    if ex["kind"] == "anchor" or teacher is None:
        return torch.nn.functional.cross_entropy(logits, labels)
    tl = teacher_logits(ex)
    keep = (-(tl.log_softmax(-1).exp() * tl.log_softmax(-1)).sum(-1)) <= threshold
    if not keep.any():
        return logits.sum() * 0
    s, t = (logits[keep] / a.T).log_softmax(-1), (tl[keep] / a.T).log_softmax(-1)
    kl = (t.exp() * (t - s)).sum(-1) if a.loss == "fkl" else (s.exp() * (s - t)).sum(-1)
    return kl.mean() * a.T**2


opt = torch.optim.AdamW(student.parameters(), lr=a.lr, weight_decay=0.0)
batch = 4
per_epoch = len(chain) + n_anchor
steps = a.epochs * math.ceil(per_epoch / batch)
if a.max_steps:
    steps = min(steps, a.max_steps)
sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: min(1.0, (s + 1) / 20) * max(0.0, 1 - s / steps))
print(f"chain {len(chain)} + anchor {n_anchor} per epoch, loss {a.loss}, T {a.T}, mask > {a.mask_entropy} nats, {steps} steps", flush=True)
student.train()
step, t0 = 0, time.time()
for ep in range(a.epochs):
    data = chain + random.sample(anchor_pool, n_anchor)  # a fresh anchor draw each epoch
    random.shuffle(data)
    for i in range(0, len(data), batch):
        if step >= steps:
            break
        opt.zero_grad()
        chunk, total = data[i:i + batch], 0.0
        for ex in chunk:
            loss = loss_of(ex) / len(chunk)
            loss.backward()
            total += loss.item()
        torch.nn.utils.clip_grad_norm_(student.parameters(), 1.0)
        opt.step(); sched.step(); step += 1
        if step % 10 == 0 or step == steps:
            print(f"epoch {ep + 1} step {step}/{steps} loss {total:.4f} {time.time() - t0:.0f}s", flush=True)

out = Path(a.out) / "merged"
out.mkdir(parents=True, exist_ok=True)
student.save_pretrained(out, safe_serialization=True)
tok.save_pretrained(out)
json.dump({**vars(a), "chain": len(chain), "anchor_per_epoch": n_anchor, "masked_share": masked_share, "steps": steps, "secs": round(time.time() - t0)},
          open(Path(a.out) / "train_args.json", "w"), indent=1)
print("done", flush=True)
