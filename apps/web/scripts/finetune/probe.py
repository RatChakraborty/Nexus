"""Phase 5 probes: low-rank (SVD) factorisation and unstructured magnitude pruning, measured as output drift.

Usage: python probe.py MODEL_DIR TRAIN.jsonl OUT.json [n_examples]

Same harness as sensitivity.py: KL divergence between the full-precision model's next-token distributions and the
modified model's, teacher-forced on teacher answers (answer tokens only). Every modification is applied to all
Linear layers of every decoder layer (attention + MLP), never the embedding.

  svd-K      each weight W (o x i) replaced by its best rank-r approximation, r chosen so the two factors hold
             K x the original parameter count: r = K * o * i / (o + i). Saves (1-K) of the layer parameters.
  sparse-S   the S fraction of smallest-magnitude weights in each output row set to zero.
  ... +q4    the same, then the 4-bit asymmetric block-32 rounding the shipped model uses (fake-quant).

The reference point is "q4" alone (what ships today). A change is only worth a full eval if its +q4 KL stays
close to q4's: KL that is several times larger predicted large accuracy losses in Phase 2 and Phase 3.
"""
import json, sys
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

model_dir, data, out = sys.argv[1:4]
n = int(sys.argv[4]) if len(sys.argv) > 4 else 24
torch.set_num_threads(4)
tok = AutoTokenizer.from_pretrained(model_dir)
model = AutoModelForCausalLM.from_pretrained(model_dir, torch_dtype=torch.float32).eval()
END = "<|im_end|>" if "<|im_end|>" in tok.get_vocab() else tok.eos_token


def fake_quant(w: torch.Tensor, bits=4, block=32) -> torch.Tensor:
    o, i = w.shape
    pad = (-i) % block
    x = torch.nn.functional.pad(w, (0, pad)).reshape(o, -1, block)
    lo, hi = x.amin(-1, keepdim=True), x.amax(-1, keepdim=True)
    scale = ((hi - lo) / (2**bits - 1)).clamp(min=1e-8)
    q = ((x - lo) / scale).round().clamp(0, 2**bits - 1)
    return (q * scale + lo).reshape(o, -1)[:, :i]


def low_rank(w: torch.Tensor, keep: float) -> torch.Tensor:
    o, i = w.shape
    r = max(1, int(keep * o * i / (o + i)))
    u, s, vh = torch.linalg.svd(w, full_matrices=False)
    return (u[:, :r] * s[:r]) @ vh[:r]


def sparsify(w: torch.Tensor, frac: float) -> torch.Tensor:
    k = int(frac * w.shape[1])
    if k == 0:
        return w
    thresh = w.abs().kthvalue(k, dim=1, keepdim=True).values
    return torch.where(w.abs() <= thresh, torch.zeros_like(w), w)


rows = [json.loads(l) for l in open(data)]
rows = rows[:: max(1, len(rows) // n)][:n]
batches = []
for r in rows:
    p = tok(tok.apply_chat_template(r["messages"], tokenize=False, add_generation_prompt=True), add_special_tokens=False)["input_ids"]
    t = tok(r["target"] + END, add_special_tokens=False)["input_ids"]
    batches.append((torch.tensor([p + t]), len(p)))


@torch.no_grad()
def logprobs():
    return [model(ids).logits[0, start - 1:-1].log_softmax(-1) for ids, start in batches]


@torch.no_grad()
def agreement(cur):
    """Share of answer positions where the modified model's top token equals the reference's (greedy agreement)."""
    same = sum(int((r.argmax(-1) == c.argmax(-1)).sum()) for r, c in zip(ref, cur))
    return same / sum(r.shape[0] for r in ref)


ref = logprobs()
linears = [m for layer in model.model.layers for m in layer.modules() if isinstance(m, torch.nn.Linear)]
original = [m.weight.data.clone() for m in linears]
total = sum(w.numel() for w in original)


def measure(name: str, fn) -> None:
    for m, w in zip(linears, original):
        m.weight.data = fn(w)
    cur = logprobs()
    kl = float(sum((r.exp() * (r - c)).sum(-1).mean() for r, c in zip(ref, cur)) / len(ref))
    result[name] = {"kl": kl, "top1_agreement": agreement(cur)}
    print(f"{name:14s} KL {kl:.5f}  top-1 agreement {result[name]['top1_agreement']:.4f}", flush=True)
    for m, w in zip(linears, original):
        m.weight.data = w


result: dict = {"layer_params": total}
measure("q4", fake_quant)
for keep in (0.9, 0.75, 0.5):
    measure(f"svd-{keep}", lambda w, k=keep: low_rank(w, k))
    measure(f"svd-{keep}+q4", lambda w, k=keep: fake_quant(low_rank(w, k)))
for frac in (0.3, 0.5):
    measure(f"sparse-{frac}", lambda w, f=frac: sparsify(w, f))
    measure(f"sparse-{frac}+q4", lambda w, f=frac: fake_quant(sparsify(w, f)))
json.dump(result, open(out, "w"), indent=1)
