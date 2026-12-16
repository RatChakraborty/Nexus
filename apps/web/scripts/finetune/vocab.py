"""Vocabulary compression: keep only the tokens the site needs and shrink the embedding table to match.

Usage: python vocab.py MODEL_DIR OUT_DIR --top K [--check EVAL.jsonl] CORPUS_FILE...

SmolLM2's embedding table (49,152 tokens x 960, tied with the output layer) is about half the 4-bit download.
A portfolio assistant only ever talks about the site's own content, so most of those rows are dead weight.

Kept tokens:
- every special token and every single-byte token (so any text, including visitors' typing, still encodes:
  unknown words just split into smaller pieces, never into "unknown"),
- every token the original tokenizer produces on the corpus files (the site's content plus training data;
  never the eval set),
- the K most frequent BPE merges overall (BPE ids are in merge order, i.e. roughly by frequency), as a buffer
  of everyday English for visitors' questions,
- closure: every merge a kept token needs is kept too, so the BPE rules still apply.

The tokenizer is rewritten with new contiguous ids, and the embedding rows are sliced to match. No retraining:
on text made only of kept tokens the model computes exactly what it did before. The output layer can then
only produce kept tokens, so this is also a mild form of constrained decoding.
"""
import json, re, sys
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

src, out = Path(sys.argv[1]), Path(sys.argv[2])
top = int(sys.argv[sys.argv.index("--top") + 1]) if "--top" in sys.argv else 0
check_file = sys.argv[sys.argv.index("--check") + 1] if "--check" in sys.argv else None
corpus = [a for a in sys.argv[3:] if not a.startswith("--") and a not in (str(top), check_file)]
out.mkdir(parents=True, exist_ok=True)

tok = AutoTokenizer.from_pretrained(src)
tj = json.load(open(src / "tokenizer.json"))
vocab: dict[str, int] = tj["model"]["vocab"]
merges = [m.split(" ") if isinstance(m, str) else m for m in tj["model"]["merges"]]
inv = {i: t for t, i in vocab.items()}
V = len(vocab)
first_merge_id = V - len(merges)  # ids below this are special + single-byte tokens; merge i makes id first_merge_id + i
assert all(vocab["".join(m)] == first_merge_id + i for i, m in enumerate(merges[:1000])), "unexpected BPE id layout"


def strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from strings(v)
    elif isinstance(x, list):
        for v in x:
            yield from strings(v)


texts = []
for f in corpus:
    p = Path(f)
    files = sorted(p.rglob("*.json")) + sorted(p.rglob("*.jsonl")) if p.is_dir() else [p]
    for fp in files:
        lines = fp.read_text().splitlines() if fp.suffix == ".jsonl" else [fp.read_text()]
        for line in lines:
            if line.strip():
                texts.extend(strings(json.loads(line)))
# The site composes prompts at runtime ("Limitations of " + title + ":"), so a word that only ever starts a
# string in the content files (e.g. the title "Minerva") also appears mid-sentence, after a space, where BPE
# splits it differently (" Minerva" -> "ĠMin erv a"). Cover every word in both forms, with and without the
# leading space; otherwise the reduced tokenizer falls back to pieces the model has never seen for that word.
words = {w for t in texts for w in re.findall(r"\S+", t)}
texts += sorted(words) + [" " + w for w in sorted(words)]
# The chat template's own text (role names, newlines) must stay encodable exactly.
texts.append(tok.apply_chat_template([{"role": "system", "content": "x"}, {"role": "user", "content": "y"},
                                      {"role": "assistant", "content": "z"}], tokenize=False))

used = set()
for t in texts:
    used.update(tok(t, add_special_tokens=False)["input_ids"])
keep = set(range(first_merge_id)) | used | set(range(first_merge_id, min(V, first_merge_id + top)))
stack = [i for i in keep if i >= first_merge_id]
while stack:  # closure over the merges that build each kept token
    a, b = merges[stack.pop() - first_merge_id]
    for part in (vocab[a], vocab[b]):
        if part not in keep:
            keep.add(part)
            stack.append(part)

old_ids = sorted(keep)
new_id = {o: n for n, o in enumerate(old_ids)}
tj["model"]["vocab"] = {inv[o]: new_id[o] for o in old_ids}
tj["model"]["merges"] = [f"{a} {b}" for a, b in merges if vocab[a] in keep and vocab[b] in keep and vocab[a + b] in keep]
for a in tj["added_tokens"]:
    a["id"] = new_id[a["id"]]
json.dump(tj, open(out / "tokenizer.json", "w"), ensure_ascii=False)

tc = json.load(open(src / "tokenizer_config.json"))
if "added_tokens_decoder" in tc:
    tc["added_tokens_decoder"] = {str(new_id[int(k)]): v for k, v in tc["added_tokens_decoder"].items()}
if "chat_template" not in tc and (src / "chat_template.jinja").exists():
    tc["chat_template"] = (src / "chat_template.jinja").read_text()
json.dump(tc, open(out / "tokenizer_config.json", "w"), indent=2, ensure_ascii=False)
for f in ["special_tokens_map.json"]:
    if (src / f).exists():
        (out / f).write_text((src / f).read_text())

model = AutoModelForCausalLM.from_pretrained(src, torch_dtype=torch.float32)
assert model.config.tie_word_embeddings, "expects tied embeddings"
idx = torch.tensor(old_ids)
emb = torch.nn.Embedding(len(old_ids), model.config.hidden_size)
emb.weight.data = model.get_input_embeddings().weight.data[idx].clone()
model.set_input_embeddings(emb)
model.lm_head.weight = emb.weight
model.config.vocab_size = len(old_ids)
for k in ("bos_token_id", "eos_token_id", "pad_token_id"):
    v = getattr(model.config, k, None)
    if isinstance(v, int):
        setattr(model.config, k, new_id[v])
    if model.generation_config is not None and isinstance(getattr(model.generation_config, k, None), int):
        setattr(model.generation_config, k, new_id[getattr(model.generation_config, k)])
model.save_pretrained(out, safe_serialization=True)

# Check: on the corpus, the new tokenizer must produce exactly the old ids, remapped.
new_tok = AutoTokenizer.from_pretrained(out)
bad = 0
for t in texts:
    old = tok(t, add_special_tokens=False)["input_ids"]
    if new_tok(t, add_special_tokens=False)["input_ids"] != [new_id[i] for i in old]:
        bad += 1
# Optional extra check on real prompts (never used to choose tokens): how many encode differently?
check_bad = check_n = 0
if check_file:
    for line in open(check_file):
        if line.strip():
            for t in strings(json.loads(line).get("messages", [])):
                check_n += 1
                old = tok(t, add_special_tokens=False)["input_ids"]
                check_bad += new_tok(t, add_special_tokens=False)["input_ids"] != [new_id.get(i, -1) for i in old]
probe = "Qu'est-ce que c'est? Zyxwv 🚀 naïve café — 12345"
assert new_tok.decode(new_tok(probe, add_special_tokens=False)["input_ids"]) == probe, "round-trip failed"
info = {"vocab_before": V, "vocab_after": len(old_ids), "from_corpus": len(used), "top": top,
        "corpus_texts": len(texts), "corpus_texts_tokenized_differently": bad,
        "check_texts": check_n, "check_texts_tokenized_differently": check_bad,
        "embedding_mb_fp32_before": V * model.config.hidden_size * 4 / 1e6,
        "embedding_mb_fp32_after": len(old_ids) * model.config.hidden_size * 4 / 1e6}
json.dump(info, open(out / "vocab.json.info", "w"), indent=1)
print(json.dumps(info))
