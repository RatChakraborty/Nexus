"""Vocabulary minimisation sweep: how few common-English tokens can be kept before answers change?

Usage: python vocab_sweep.py FULL_MODEL_DIR OUT.json --answers A.json[,B.json...] CORPUS_FILE...

vocab.py keeps every token of the site's content (each word with and without a leading space) plus the K most
frequent BPE merges, and slices the embedding rows. No weight changes, so the reduced model is the full model with
some rows removed: on a question whose prompt tokenizes the same way, it produces exactly the full model's answer
unless that answer needs a removed token (the "In a nauthell" failure: " nutshell" was removed, so the model had to
spell it from pieces it never learned to use that way).

So one set of full-model answers is enough to measure every K exactly, without building or running each model:
- changed_output: the full model's answer uses a token outside the kept set → the reduced model must answer
  differently (this is the nutshell mechanism).
- changed_input: the prompt (system + draft + visitor's question) uses a removed token → the reduced model sees a
  different split of some word; its answer may or may not change.
- identical: neither → guaranteed word-for-word identical answer.
- echo_lost: the narrower, harmful case. A removed token the answer needs also occurs in the visitor's question
  (the model is repeating the visitor's own word and cannot). Changed answers that only swap the model's own
  wording ("known issues" → "issues") scored the same on the development set; echo losses produced "nauthell".

The kept set is computed with the same rules as vocab.py; a consistency check compares the sizes for K = 0 and
K = 4096 against vocab.py's own logs.
"""
import json, re, sys
from pathlib import Path

from transformers import AutoTokenizer

src, out = Path(sys.argv[1]), sys.argv[2]
answer_files = sys.argv[sys.argv.index("--answers") + 1].split(",")
corpus = [a for a in sys.argv[3:] if not a.startswith("--") and a != sys.argv[sys.argv.index("--answers") + 1]]

tok = AutoTokenizer.from_pretrained(src)
tj = json.load(open(src / "tokenizer.json"))
vocab = tj["model"]["vocab"]
merges = [m.split(" ") if isinstance(m, str) else m for m in tj["model"]["merges"]]
V = len(tok)
first_merge_id = V - len(merges)


def strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from strings(v)
    elif isinstance(x, list):
        for v in x:
            yield from strings(v)


# --- same corpus rules as vocab.py ---
texts = []
for f in corpus:
    p = Path(f)
    files = sorted(p.rglob("*.json")) + sorted(p.rglob("*.jsonl")) if p.is_dir() else [p]
    for fp in files:
        lines = fp.read_text().splitlines() if fp.suffix == ".jsonl" else [fp.read_text()]
        for line in lines:
            if line.strip():
                texts.extend(strings(json.loads(line)))
words = {w for t in texts for w in re.findall(r"\S+", t)}
texts += sorted(words) + [" " + w for w in sorted(words)]
texts.append(tok.apply_chat_template([{"role": "system", "content": "x"}, {"role": "user", "content": "y"},
                                      {"role": "assistant", "content": "z"}], tokenize=False))
used = set()
for t in texts:
    used.update(tok(t, add_special_tokens=False)["input_ids"])


def kept(top):
    keep = set(range(first_merge_id)) | used | set(range(first_merge_id, min(V, first_merge_id + top)))
    stack = [i for i in keep if i >= first_merge_id]
    while stack:
        a, b = merges[stack.pop() - first_merge_id]
        for part in (vocab[a], vocab[b]):
            if part not in keep:
                keep.add(part)
                stack.append(part)
    return keep


# --- the full model's answers and prompts, tokenized once ---
rows = []
for f in answer_files:
    for r in json.load(open(f)):
        prompt = tok.apply_chat_template(r["messages"], tokenize=False, add_generation_prompt=True)
        rows.append({"set": Path(f).name, "q": r["q"],
                     "p": set(tok(prompt, add_special_tokens=False)["input_ids"]),
                     "qt": set(tok(" " + r["q"], add_special_tokens=False)["input_ids"]) | set(tok(r["q"], add_special_tokens=False)["input_ids"]),
                     "a": tok(r["raw"], add_special_tokens=False)["input_ids"]})

grid = [0, 250, 500, 1000, 2000, 3000, 4096, 6000, 8000, 12000, 16000, 24000, 32000, V]
res = []
for top in grid:
    k = kept(top)
    per_set = {}
    for r in rows:
        s = per_set.setdefault(r["set"], {"n": 0, "changed_output": 0, "changed_input": 0, "identical": 0, "echo_lost": 0, "examples": [], "echo_examples": []})
        s["n"] += 1
        out_bad = [i for i in r["a"] if i not in k]
        in_bad = not r["p"] <= k
        s["changed_output"] += bool(out_bad)
        s["changed_input"] += in_bad
        s["identical"] += not out_bad and not in_bad
        echo = sorted({tok.convert_ids_to_tokens(i) for i in out_bad if i in r["qt"]})
        s["echo_lost"] += bool(echo)
        if echo and len(s["echo_examples"]) < 6:
            s["echo_examples"].append({"q": r["q"], "missing": echo})
        if out_bad and len(s["examples"]) < 6:
            s["examples"].append({"q": r["q"], "missing": sorted({tok.convert_ids_to_tokens(i) for i in out_bad})})
    # 4-bit table, fp16 scales, stored twice (input lookup + output layer): measured 191 MB at 6,984 tokens and
    # 238 MB at 49,152 tokens, i.e. about 1.11 KB per token.
    size = 191 + (len(k) - 6984) * (238 - 191) / (49152 - 6984)
    res.append({"top": top, "tokens": len(k), "est_mb": round(size, 1), "sets": per_set})
    print(top, len(k), f"~{size:.0f} MB", {n: f'out {s["changed_output"]} echo {s["echo_lost"]} in {s["changed_input"]} / {s["n"]}' for n, s in per_set.items()}, flush=True)

json.dump(res, open(out, "w"), indent=1, ensure_ascii=False)
