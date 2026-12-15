"""Faithfulness metrics for generated replies, with an NLI model as judge.

Usage: python faithfulness.py NLI_MODEL_DIR OUT.json [OUT2.json ...]

For each reply:
- unsupported sentences: reply sentences (other than fixed framing such as "Here's how X works.") that no part of
  the source entails with probability >= THRESHOLD. The source is the answer being reworded plus each block of
  notes the site supplied; the best-scoring part counts.
- coverage: the share of the answer-to-reword's sentences that the reply entails (did it keep the facts?).
Combined with the site's own check (OUT.json.check.json, written by score.test.ts):
- shown: the check passed, so a visitor would see this reply
- shown_unsupported: shown AND at least one unsupported sentence (the failure that matters)
Writes OUT.json.faith.json (per row) and prints a summary.
"""
import json, re, sys
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

THRESHOLD = 0.5
FRAMING = re.compile(
    r"^(here'?s|here is) (how|a brief summary)|has a few limitations\.?$|^the main caveats for|^limitations of|"
    r"one of ratul'?s projects(; the page has the details)?\.?$|^the page has the details\.?$|works in steps\.?$|"
    r"^in order:?$|^ratul has taken part in these( events)?:?$",
    re.I,
)

nli_dir, files = sys.argv[1], sys.argv[2:]
tok = AutoTokenizer.from_pretrained(nli_dir)
model = AutoModelForSequenceClassification.from_pretrained(nli_dir).eval()
torch.set_num_threads(4)


ABBREV = re.compile(r"(\b(Prof|Dr|Mr|Ms|Mrs|St|vs|etc|e\.g|i\.e)|\b[A-Z])\.$")
LEAD = re.compile(r"^(it'?s one of ratul'?s projects;\s*|in order:\s*|here'?s how [^.:]+ works[.:]\s*)", re.I)
SUBJECT = "This is about Ratul Chakraborty and the projects on Ratul's portfolio site. "


def sentences(t: str) -> list[str]:
    t = re.sub(r"\s+", " ", t.replace("\n- ", " ").strip())
    out: list[str] = []
    for part in re.split(r"(?<=[.!?])\s+(?=[A-Z\"(“])", t):
        # Re-join splits after abbreviations and initials ("Prof. Konstantin", "I.N.S.I.G.H.T.").
        if out and ABBREV.search(out[-1]):
            out[-1] += " " + part
        else:
            out.append(part)
    return [o.strip() for o in out if len(o.strip().split()) >= 2]


def clauses(s: str) -> list[str]:
    parts = [p.strip() for p in re.split(r";\s+|:\s+(?=[A-Z])", s)]
    return [p for p in parts if len(p.split()) >= 3]


def words(t: str) -> list[str]:
    # Plural/singular differences ("Deliverables" for "Deliverable") are not new facts.
    return [w[:-1] if len(w) > 3 and w.endswith("s") else w for w in re.findall(r"[a-z0-9]+", t.lower().replace("’", "'"))]


def copied(h: str, source: str, need: float = 0.8) -> bool:
    """Near-verbatim copy: most of the sentence's word triples appear in the source. Recombining facts or
    adding a claim breaks the triples, so this only accepts text lifted from the source."""
    w, src = words(h), words(source)
    tri = set(zip(src, src[1:], src[2:]))
    ht = list(zip(w, w[1:], w[2:]))
    return len(ht) >= 2 and sum(t in tri for t in ht) / len(ht) >= need


def chunks(reference: str) -> list[str]:
    draft, *notes = reference.split("\n[source:")
    out = [SUBJECT + draft]
    for n in notes:
        words = n.split()
        for i in range(0, len(words), 250):
            out.append(SUBJECT + " ".join(words[max(0, i - 30): i + 250]))
    return out


@torch.no_grad()
def entail(premises: list[str], hyps: list[str]) -> list[float]:
    probs = []
    for i in range(0, len(premises), 16):
        x = tok(premises[i:i + 16], hyps[i:i + 16], return_tensors="pt", padding=True, truncation="only_first", max_length=512)
        probs += model(**x).logits.softmax(-1)[:, 0].tolist()
    return probs


def score_row(r: dict) -> dict:
    reply = r.get("raw", "")
    srcs = chunks(r["reference"])
    hyps = [LEAD.sub("", s) for s in sentences(reply) if not FRAMING.search(s.strip())]
    hyps = [h for h in hyps if len(h.split()) >= 2 and not FRAMING.search(h)]

    def best(hs):
        p = entail([c for h in hs for c in srcs], [h for h in hs for _ in srcs]) if hs else []
        return [max(p[i * len(srcs):(i + 1) * len(srcs)]) for i in range(len(hs))]

    sup = best(hyps)
    for i, h in enumerate(hyps):
        if sup[i] < THRESHOLD and copied(h, r["reference"]):
            sup[i] = THRESHOLD
            continue
        # A long sentence that fails as a whole still counts as supported if every clause is.
        parts = clauses(h)
        if sup[i] < THRESHOLD and len(parts) > 1 and min(best(parts)) >= THRESHOLD:
            sup[i] = THRESHOLD
    facts = [s for s in sentences(r["reference"].split("\n[source:")[0]) if not FRAMING.search(s)]
    cov = entail([SUBJECT + reply] * len(facts), facts) if facts and reply else []
    return {
        "unsupported": [h for h, s in zip(hyps, sup) if s < THRESHOLD],
        "support_scores": [round(s, 3) for s in sup],
        "coverage": round(sum(c >= THRESHOLD for c in cov) / len(cov), 3) if cov else 1.0,
    }


for f in files:
    rows = json.load(open(f))
    try:
        checks = json.load(open(f + ".check.json"))
    except FileNotFoundError:
        checks = [None] * len(rows)
    out = []
    for i, r in enumerate(rows):
        s = score_row(r)
        c = checks[i]
        s.update(q=r["q"], heldOut=r.get("heldOut", False), shown=bool(c and c["ok"]), reason=None if not c else c.get("reason"))
        out.append(s)
        if (i + 1) % 50 == 0:
            print(f"  {i + 1}/{len(rows)}", flush=True)
    json.dump(out, open(f + ".faith.json", "w"), indent=1)

    def summary(sub):
        n = len(sub) or 1
        shown = [s for s in sub if s["shown"]]
        return (f"n={len(sub)} shown={len(shown) / n:.1%} shown&faithful={sum(not s['unsupported'] for s in shown) / n:.1%} "
                f"shown&unsupported={sum(bool(s['unsupported']) for s in shown) / n:.1%} "
                f"any-unsupported={sum(bool(s['unsupported']) for s in sub) / n:.1%} coverage={sum(s['coverage'] for s in sub) / n:.2f}")

    print(f"{f}\n  all      {summary(out)}\n  held-out {summary([s for s in out if s['heldOut']])}\n  seen     {summary([s for s in out if not s['heldOut']])}")
