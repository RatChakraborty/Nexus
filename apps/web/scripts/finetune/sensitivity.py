"""Per-layer sensitivity to 4-bit weight quantization, for mixed-precision decisions.

Usage: python sensitivity.py MODEL_DIR TRAIN.jsonl OUT.json [n_examples]

Simulates the same rounding quantize.py applies (4-bit, asymmetric, blocks of 32 along the input dimension) on one
decoder layer at a time, and measures the KL divergence between the full-precision and quantized model's next-
token distributions on teacher answers (teacher-forced, answer tokens only). Higher KL = more sensitive layer.
Also reports the KL with every layer quantized, and with the embedding/output table quantized.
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
    """Asymmetric round-to-nearest in blocks along the input dimension (last dim of a Linear weight)."""
    o, i = w.shape
    pad = (-i) % block
    x = torch.nn.functional.pad(w, (0, pad)).reshape(o, -1, block)
    lo, hi = x.amin(-1, keepdim=True), x.amax(-1, keepdim=True)
    scale = ((hi - lo) / (2**bits - 1)).clamp(min=1e-8)
    q = ((x - lo) / scale).round().clamp(0, 2**bits - 1)
    return (q * scale + lo).reshape(o, -1)[:, :i]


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


ref = logprobs()


@torch.no_grad()
def kl_now() -> float:
    cur = logprobs()
    return float(sum((r.exp() * (r - c)).sum(-1).mean() for r, c in zip(ref, cur)) / len(ref))


def linears(layer):
    return [m for m in layer.modules() if isinstance(m, torch.nn.Linear)]


result = {"per_layer": []}
for i, layer in enumerate(model.model.layers):
    saved = [(m, m.weight.data.clone()) for m in linears(layer)]
    for m, w in saved:
        m.weight.data = fake_quant(w)
    kl = kl_now()
    for m, w in saved:
        m.weight.data = w
    result["per_layer"].append(kl)
    print(f"layer {i:2d} KL {kl:.5f}", flush=True)

saved = [(m, m.weight.data.clone()) for layer in model.model.layers for m in linears(layer)]
for m, w in saved:
    m.weight.data = fake_quant(w)
result["all_layers"] = kl_now()
emb = model.get_input_embeddings()
e0 = emb.weight.data.clone()
emb.weight.data = fake_quant(e0)  # tied: also the output layer
result["all_layers_plus_embedding"] = kl_now()
emb.weight.data = e0
for m, w in saved:
    m.weight.data = w
result["order_most_sensitive_first"] = sorted(range(len(result["per_layer"])), key=lambda i: -result["per_layer"][i])
print(f"all layers {result['all_layers']:.5f}; + embedding/output {result['all_layers_plus_embedding']:.5f}")
json.dump(result, open(out, "w"), indent=1)
