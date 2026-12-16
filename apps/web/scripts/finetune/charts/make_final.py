"""Final-test chart data: frozen 231-question set vs the 332-question development set, for every model finished so far.
Usage: python make_final.py SCRATCH_R2_DIR OUT.json"""
import json, re, sys
from pathlib import Path

r2, out = Path(sys.argv[1]), sys.argv[2]
# model id -> (display name, group, size MB, dev faith log, dev log line index)
MODELS = [
    ("qwen-ft2", "Qwen2.5-0.5B fine-tune (published)", "Qwen 0.5B", 775, "faith1.log", 1),
    ("smol-s4", "SmolLM2-360M original fine-tune", "SmolLM2-360M fine-tunes", 392, "faith1.log", 2),
    ("smol-ctl", "SmolLM2-360M control (template answers)", "SmolLM2-360M fine-tunes", 392, "faith2.log", 1),
    ("smol-kd", "Distilled from Qwen (4-bit)", "SmolLM2-360M fine-tunes", 392, "faith2.log", 0),
    ("smol-p4", "Distilled, 4 layers removed", "Distilled, layers removed (Phase 2)", 366, "faith-p4.log", 0),
    ("smol-p8", "Distilled, 8 layers removed", "Distilled, layers removed (Phase 2)", 341, "faith-p8.log", 0),
    ("smol-p12", "Distilled, 12 layers removed", "Distilled, layers removed (Phase 2)", 316, "faith-p12.log", 0),
    ("smol-kd-keep1", "Distilled, layer 3 uncompressed", "Distilled, compression variants (Phase 3)", 425, "faith-kd-keep1.log", 0),
    ("smol-kd-keep3", "Distilled, 3 layers uncompressed", "Distilled, compression variants (Phase 3)", 491, "faith-kd-keep3.log", 0),
    ("smol-kd-hqq", "Distilled, HQQ", "Distilled, compression variants (Phase 3)", 426, "faith-kd-hqq.log", 0),
    ("smol-kd-b64", "Distilled, block size 64", "Distilled, compression variants (Phase 3)", 370, "faith-kd-b64.log", 0),
    ("smol-kd-gptq", "Distilled, GPTQ", "Distilled, compression variants (Phase 3)", 392, "faith-kd-gptq.log", 0),
    ("smol-kd-emb4", "Distilled, 4-bit word table", "Distilled, compression variants (Phase 3)", 264, "faith-kd-emb4.log", 0),
    ("smol-kd-emb4keep1", "Distilled, 4-bit word table + layer 3 uncompressed", "Distilled, compression variants (Phase 3)", 297, "faith-kd-emb4keep1.log", 0),
    ("smol-kd-emb4f16", "Distilled, 4-bit word table, half precision", "Distilled, compression variants (Phase 3)", 238, "faith-kd-emb4f16.log", 0),
    ("smol-kd-v0b", "Word list cut", "Distilled, word list cut (Phase 4)", 230, "faith-kd-v0b.log", 0),
    ("smol-kd-v4096b", "Word list cut + 4,096 English tokens", "Distilled, word list cut (Phase 4)", 236, "faith-kd-v4096b.log", 0),
    ("smol-kd-v0emb4b", "Word list cut + 4-bit table", "Distilled, word list cut (Phase 4)", 212, "faith-kd-v0emb4b.log", 0),
    ("smol-kd-v0emb4bf16", "Word list cut + 4-bit table, half precision", "Distilled, word list cut (Phase 4)", 191, "faith-kd-v0emb4bf16.log", 0),
    ("smol-kd-t12kemb4bf16", "Word list cut + ~12k English tokens, 4-bit table, half precision", "Distilled, word list cut (Phase 4)", 0, "faith-kd-t12kemb4bf16.log", 0),
]
SIZES = {"smol-kd-t12kemb4bf16": "web-kd-t12kemb4bf16"}  # size read from the built file
LINE = re.compile(r"^\s*(all|held-out)\s+n=(\d+) shown=([\d.]+)% shown&faithful=([\d.]+)% shown&unsupported=([\d.]+)%")

def parse(path, idx=0):
    if not path.exists():
        return None
    rows = [m.groups() for m in map(LINE.match, path.read_text().splitlines()) if m]
    alls = [r for r in rows if r[0] == "all"]; held = [r for r in rows if r[0] == "held-out"]
    if len(alls) <= idx:
        return None
    a = alls[idx]; h = held[idx] if len(held) > idx else None
    return {"n": int(a[1]), "shown": float(a[2]), "faithful": float(a[3]), "fab": float(a[4]),
            "held_faithful": float(h[3]) if h else None, "held_fab": float(h[4]) if h else None}

done = []
for mid, name, group, size, devlog, idx in MODELS:
    if not size and mid in SIZES:
        f = r2.parent / SIZES[mid] / "onnx" / "model_q4f16.onnx"
        size = round(f.stat().st_size / 1e6) if f.exists() else 0
    fin = parse(r2 / f"faith-final-{mid}.log")
    if fin:
        done.append((mid, name, group, size, fin, parse(r2 / devlog, idx)))
json.dump([{"id": m, "name": n, "group": g, "size": s, "final": f, "dev": d} for m, n, g, s, f, d in done],
          open(out, "w"), indent=1)
print(len(done), "models with final results")

# Chart spec for make_chart.py (third argument): final-test accuracy vs size, and dev vs final per model.
if len(sys.argv) > 3:
    labels = {"qwen-ft2": ("Qwen 0.5B (published)", -10, -10), "smol-kd": ("Distilled (392 MB)", 10, -10),
              "smol-kd-emb4": ("264 MB", 6, 22), "smol-kd-v0emb4b": ("212 MB", 6, 22),
              "smol-kd-v0emb4bf16": ("191 MB", 6, -12), "smol-kd-emb4f16": ("238 MB", 6, -12),
              "smol-kd-v4096b": ("236 MB", 6, 22), "smol-kd-t12kemb4bf16": ("16k words", -8, -12), "smol-s4": ("SmolLM2 original", 10, 4),
              "smol-p4": ("−4 layers", 10, 4), "smol-p8": ("−8 layers", 10, 4), "smol-p12": ("−12 layers", 10, 4)}
    pts = []
    for m, n, g, s, f, d in done:
        l = labels.get(m, ("", 0, 0))
        pts.append({"name": n, "label": l[0], "dx": l[1], "dy": l[2], "group": g, "size": s,
                    "shown": f["shown"], "faithful": f["faithful"], "fab": f["fab"]})
    spec = {"title": "Frozen final test: the candidates",
            "subtitle": "231 new questions no model was trained or tuned on (sha256 cdc643d7…). 'Shown & faithful' = passes "
                        "the site's answer check and the fact-checker finds nothing unsupported.",
            "chart_title": "Final-test accuracy vs download size",
            "groups": ["Qwen 0.5B", "SmolLM2-360M fine-tunes", "Distilled, layers removed (Phase 2)",
                       "Distilled, compression variants (Phase 3)", "Distilled, word list cut (Phase 4)"], "xmin": 150, "xmax": 800, "ymin": 70, "ystep": 5, "points": pts,
            "note": "The vertical axis starts at 70% to show the gaps. Differences of about ±3 points are noise on 231 questions. Hover a dot for details; the table "
                    "below lists every number.",
            "bars": {"title": "Development set vs final test, per model",
                     "subtitle": "Shown & faithful. A model that drops much more than Qwen did was over-fitted to the "
                                 "questions used to choose it.", "a": "Development set (332)", "b": "Final test (231)",
                     "unit": "%", "fmt": ".1f", "max": 100,
                     "rows": [{"name": n, "a": d["faithful"] if d else 0, "b": f["faithful"]} for m, n, g, s, f, d in done]},
            "tables": [{"title": "Final test in detail", "cols": ["Model", "Size", "Shown", "Shown & faithful",
                        "Made-up claim shown", "Held-out projects: faithful / made-up", "Development set: shown & faithful"],
                        "rows": [[n, f"{s} MB", f"{f['shown']}%", f"{f['faithful']}%", f"{f['fab']}%",
                                  f"{f['held_faithful']}% / {f['held_fab']}%", f"{d['faithful']}%" if d else "n/a"]
                                 for m, n, g, s, f, d in done]}]}
    json.dump(spec, open(sys.argv[3], "w"), indent=1, ensure_ascii=False)
