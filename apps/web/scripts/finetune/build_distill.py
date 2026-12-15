"""Turn the teacher's answers into a distillation training set.

Usage: python build_distill.py TEACHER.json OUT_DIR [min_coverage]
Needs TEACHER.json.check.json (score.test.ts) and TEACHER.json.faith.json (faithfulness.py).
Keeps an answer only if it passes the site's check, has no sentence the NLI judge finds unsupported, keeps at
least `min_coverage` of the source's facts, and is not a duplicate of another kept answer to the same prompt.
Writes OUT_DIR/train.jsonl ({messages, target}) and OUT_DIR/counts.json (kept per prompt, for the control set).
"""
import json, sys
from collections import Counter
from pathlib import Path

teacher, out_dir = Path(sys.argv[1]), Path(sys.argv[2])
min_cov = float(sys.argv[3]) if len(sys.argv) > 3 else 0.6
rows = json.load(open(teacher))
checks = json.load(open(f"{teacher}.check.json"))
faith = json.load(open(f"{teacher}.faith.json"))
out_dir.mkdir(parents=True, exist_ok=True)

kept, seen, why = [], set(), Counter()
for r, c, f in zip(rows, checks, faith):
    key = (r["q"], " ".join(r["raw"].split()))
    if not c["ok"]:
        why[f"check:{c['reason']}"] += 1
    elif f["unsupported"]:
        why["unsupported"] += 1
    elif f["coverage"] < min_cov:
        why["low coverage"] += 1
    elif key in seen:
        why["duplicate"] += 1
    else:
        seen.add(key)
        kept.append({"q": r["q"], "kind": r["kind"], "slug": r["slug"], "messages": r["messages"], "target": r["raw"]})

with open(out_dir / "train.jsonl", "w") as fh:
    for k in kept:
        fh.write(json.dumps(k) + "\n")
counts = Counter(k["q"] for k in kept)
json.dump(counts, open(out_dir / "counts.json", "w"), indent=1)
print(f"candidates {len(rows)}, kept {len(kept)} from {len(counts)} prompts; dropped: {dict(why)}")
