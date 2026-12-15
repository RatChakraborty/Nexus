"""Fair 4-bit robustness comparison between fine-tunes of the same base model.

Usage: python robust.py MODEL_DIR OWN_EVAL.json TEACHER_EVAL.json WIKITEXT.parquet OUT.json [n=48]

sensitivity.py measured 4-bit drift on the teacher's answers, which the distilled model was trained to produce,
so it favours that model. This measures the same drift (all decoder-layer Linears fake-quantized, 4-bit
asymmetric, block 32) on three texts, for whichever model is loaded:

  teacher   the teacher's answer to each eval prompt (the old, biased measurement, on eval prompts)
  own       the model's own answer to the same prompt (taken from its 4-bit eval run)
  wiki      plain WikiText-2 paragraphs, no chat template: text no fine-tune was trained on

For each it reports the KL, the share of positions whose top token changes, and the model's mean confidence
(probability of its top token) before quantization, to test whether lower drift just tracks higher confidence.
"""
import json, sys
import pyarrow.parquet as pq
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

model_dir, own_p, teacher_p, wiki_p, out = sys.argv[1:6]
n = int(sys.argv[6]) if len(sys.argv) > 6 else 48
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


def chat_batches(rows):
    b = []
    for r in rows:
        p = tok(tok.apply_chat_template(r["messages"], tokenize=False, add_generation_prompt=True), add_special_tokens=False)["input_ids"]
        t = tok(r["raw"] + END, add_special_tokens=False)["input_ids"]
        b.append((torch.tensor([p + t]), len(p)))
    return b


own = json.load(open(own_p))
teacher = {r["q"] + r["slug"]: r for r in json.load(open(teacher_p))}
idx = list(range(0, len(own), max(1, len(own) // n)))[:n]
pick = [own[i] for i in idx if own[i]["q"] + own[i]["slug"] in teacher]
texts = [t.strip() for t in pq.read_table(wiki_p).column("text").to_pylist() if len(t.strip()) > 400][:n]
sets = {
    "teacher": chat_batches([{**r, "raw": teacher[r["q"] + r["slug"]]["raw"]} for r in pick]),
    "own": chat_batches(pick),
    "wiki": [(torch.tensor([tok(t, add_special_tokens=False)["input_ids"][:256]]), 1) for t in texts],
}


@torch.no_grad()
def logprobs(batches):
    return [model(ids).logits[0, start - 1:-1].log_softmax(-1) for ids, start in batches]


ref = {k: logprobs(v) for k, v in sets.items()}
linears = [m for layer in model.model.layers for m in layer.modules() if isinstance(m, torch.nn.Linear)]
for m in linears:
    m.weight.data = fake_quant(m.weight.data)
result = {}
for k, v in sets.items():
    cur, r0 = logprobs(v), ref[k]
    pos = sum(r.shape[0] for r in r0)
    result[k] = {
        "kl": float(sum((r.exp() * (r - c)).sum(-1).sum() for r, c in zip(r0, cur)) / pos),
        "top1_changed": sum(int((r.argmax(-1) != c.argmax(-1)).sum()) for r, c in zip(r0, cur)) / pos,
        "confidence": float(sum(r.max(-1).values.exp().sum() for r in r0) / pos),
        "positions": pos,
    }
    print(k, {a: round(b, 5) if isinstance(b, float) else b for a, b in result[k].items()}, flush=True)
json.dump(result, open(out, "w"), indent=1)
