"""Greedy generation, optionally constrained to the source's vocabulary.

Usage: python constrained.py MODEL_DIR PROMPTS.jsonl OUT.json [--constrain]

With --constrain, at every step the model may only emit tokens that occur when the source (the answer to reword
plus the notes) is tokenized, tokens of a short list of connecting words, punctuation, and end-of-turn. A word
that appears nowhere in the source can then only be spelled out of source sub-words, which makes inventing new
names, numbers and claims much harder. Rows get the same shape as evaljs.mjs output, so score.test.ts and
faithfulness.py apply unchanged.
"""
import json, sys, time
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, LogitsProcessor, LogitsProcessorList

model_dir, src, out = sys.argv[1:4]
constrain = "--constrain" in sys.argv
torch.set_num_threads(4)
tok = AutoTokenizer.from_pretrained(model_dir)
model = AutoModelForCausalLM.from_pretrained(model_dir, torch_dtype=torch.float32).eval()

CONNECTORS = (
    "the a an and or but of to in on at for with from by as is are was were be it its it's this that these those "
    "there here what which who how when where then also so than into about over under after before between each "
    "one two three first second has have had does do did not no can could will would should may might more most "
    "very just only both all some any such Ratul Ratul's project projects page details documented result results "
    "status works work works: steps step order brief overview main caveats limitations limitation few here's "
    "built uses using used currently still is: are:"
).split()
PUNCT = list(".,;:!?()-–—'\"’“”/·→×%$ \n")
END = [t for t in [tok.convert_tokens_to_ids("<|im_end|>"), tok.eos_token_id] if t is not None and t >= 0]


def allowed_ids(reference: str) -> torch.Tensor:
    ids: set[int] = set(END)
    texts = [reference] + CONNECTORS + PUNCT
    for t in texts:
        for variant in {t, " " + t, t.capitalize(), " " + t.capitalize()}:
            ids.update(tok(variant, add_special_tokens=False)["input_ids"])
    for w in reference.split():  # each source word with and without a leading space
        for variant in (w, " " + w):
            ids.update(tok(variant, add_special_tokens=False)["input_ids"])
    return torch.tensor(sorted(ids))


class OnlyAllowed(LogitsProcessor):
    def __init__(self, allowed: torch.Tensor):
        self.mask = None
        self.allowed = allowed

    def __call__(self, input_ids, scores):
        if self.mask is None:
            self.mask = torch.full_like(scores, float("-inf"))
            self.mask[:, self.allowed] = 0
        return scores + self.mask


rows = [json.loads(l) for l in open(src)]
for i, r in enumerate(rows):
    ids = tok.apply_chat_template(r["messages"], add_generation_prompt=True, return_tensors="pt", return_dict=True)["input_ids"]
    procs = LogitsProcessorList([OnlyAllowed(allowed_ids(r["reference"]))]) if constrain else None
    t = time.time()
    with torch.no_grad():
        o = model.generate(ids, max_new_tokens=160, do_sample=False, repetition_penalty=1.1, logits_processor=procs)
    r["raw"] = tok.decode(o[0, ids.shape[1]:], skip_special_tokens=True).strip()
    r["secs"] = round(time.time() - t, 2)
    if (i + 1) % 25 == 0:
        print(f"{i + 1}/{len(rows)} {r['secs']}s", flush=True)
json.dump(rows, open(out, "w"))
print("done")
