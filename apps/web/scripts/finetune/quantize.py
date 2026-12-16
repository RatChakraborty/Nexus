"""Weight quantization of an exported ONNX decoder, in the layout transformers.js loads.

Usage: python quantize.py ONNX_DIR HF_MODEL_DIR OUT_DIR [--asymmetric] [--block N]
                          [--lm-head BITS] [--embed BITS] [--keep 3,18] [--algo hqq|gptq] [--calib TRAIN.jsonl] [--fp16]

Writes OUT_DIR/onnx/model_q4.onnx plus the config and tokenizer files. Visitors' browsers download this
folder from Hugging Face.

- Every transformer-layer MatMul becomes a 4-bit MatMulNBits.
- Qwen2.5-0.5B ties its output layer (lm_head) to the token-embedding table: the export multiplies by a
  transposed fp32 copy of the 151,936 x 896 table, which is 545 MB and the most expensive MatMul per token.
  With --lm-head the tie is broken and lm_head gets its own MatMulNBits weights at that many bits.
- With --embed the embedding lookup becomes a GatherBlockQuantized at that many bits.
Without those two flags both stay fp32 (the original behaviour).
- --fp16 converts the quantized graph to half precision (activations, the per-block scales of every 4-bit
  weight, KV cache and logits) and writes model_q4f16.onnx, which transformers.js loads with dtype "q4f16".
  The scales are one fp32 number per 32 weights (≈1 bit per weight), so halving them saves ≈0.5 bit per weight.
- --keep leaves the listed decoder layers in fp32 (mixed precision: protect the layers most sensitive to
  4-bit rounding, as ranked by sensitivity.py).
- --algo picks how the 4-bit layer weights are chosen. Default: round-to-nearest per block. hqq: Half-
  Quadratic Quantization (optimises scales/zero points, no data). gptq: GPTQ (corrects rounding error using
  activations from --calib prompts).
"""
import json, shutil, sys
from pathlib import Path

import numpy as np
import onnx
from onnx import numpy_helper
from onnxruntime.quantization.matmul_nbits_quantizer import (GPTQWeightOnlyQuantConfig, HQQWeightOnlyQuantConfig,
                                                              MatMulNBitsQuantizer)


def arg(name, default=None):
    return int(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default


src, hf, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
symmetric = "--asymmetric" not in sys.argv
block = arg("--block", 32)
lm_bits, emb_bits = arg("--lm-head"), arg("--embed")
keep = [int(x) for x in sys.argv[sys.argv.index("--keep") + 1].split(",")] if "--keep" in sys.argv else []
algo = sys.argv[sys.argv.index("--algo") + 1] if "--algo" in sys.argv else "default"
(out / "onnx").mkdir(parents=True, exist_ok=True)
model = onnx.load(src / "model.onnx")
g = model.graph
EMB = "model.embed_tokens.weight"

lm_node = next(n for n in g.node if n.op_type == "MatMul" and n.name == "/lm_head/MatMul")
if lm_bits:
    # Untie: give lm_head its own [896, vocab] initializer instead of Transpose(embedding) at runtime.
    emb = next(t for t in g.initializer if t.name == EMB)
    g.initializer.append(numpy_helper.from_array(np.ascontiguousarray(numpy_helper.to_array(emb).T), "lm_head.weight"))
    transpose = next(n for n in g.node if n.op_type == "Transpose" and list(n.input) == [EMB])
    lm_node.input[1] = "lm_head.weight"
    g.node.remove(transpose)


def quantize(m, bits, include=None, exclude=(), ops=("MatMul",), algo_config=None):
    q = MatMulNBitsQuantizer(m, bits=bits, block_size=block, is_symmetric=symmetric, nodes_to_include=include,
                             nodes_to_exclude=list(exclude), op_types_to_quantize=ops,
                             quant_axes=(("MatMul", 0), ("Gather", 1)), algo_config=algo_config)
    q.process()
    return q.model.model


def calibration_reader(m, n=16):
    """Feeds GPTQ real prompts (chat-formatted, as the site sends them) with an empty KV cache."""
    import json
    from transformers import AutoTokenizer
    tok = AutoTokenizer.from_pretrained(hf)
    path = sys.argv[sys.argv.index("--calib") + 1]
    rows = [json.loads(l) for l in open(path)]
    rows = rows[:: max(1, len(rows) // n)][:n]
    inputs = {i.name: i for i in m.graph.input}
    cfg = __import__("json").load(open(src / "config.json"))
    kv, hd = cfg["num_key_value_heads"], cfg.get("head_dim") or cfg["hidden_size"] // cfg["num_attention_heads"]
    feeds = []
    for r in rows:
        ids = tok(tok.apply_chat_template(r["messages"], tokenize=False, add_generation_prompt=True), add_special_tokens=False)["input_ids"][:512]
        f = {"input_ids": np.array([ids], dtype=np.int64), "attention_mask": np.ones((1, len(ids)), dtype=np.int64)}
        if "position_ids" in inputs:
            f["position_ids"] = np.arange(len(ids), dtype=np.int64)[None]
        for name in inputs:
            if name.startswith("past_key_values"):
                f[name] = np.zeros((1, kv, 0, hd), dtype=np.float32)
        feeds.append(f)

    class Reader:
        def __init__(self):
            self.it = iter(feeds)

        def get_next(self):
            return next(self.it, None)

        def __iter__(self):
            return iter(feeds)

    return Reader()


kept = [n.name for n in g.node if n.op_type == "MatMul" and any(n.name.startswith(f"/model/layers.{i}/") for i in keep)]
exclude = [lm_node.name] + kept
if algo == "hqq":
    model = quantize(model, 4, exclude=exclude, algo_config=HQQWeightOnlyQuantConfig(block_size=block, bits=4))
elif algo == "gptq":
    cfg = GPTQWeightOnlyQuantConfig(calibration_data_reader=calibration_reader(model), block_size=128)
    q = MatMulNBitsQuantizer(model, bits=4, block_size=block, is_symmetric=symmetric, algo_config=cfg)
    base_cfg = q._generate_q4_node_config
    q._generate_q4_node_config = lambda: {k: ("fp32" if k in exclude else v) for k, v in base_cfg().items()}
    q.process()
    model = q.model.model
else:
    model = quantize(model, 4, exclude=exclude)
# Later passes must exclude the --keep layers again: nodes_to_include does not stop the quantizer from also
# picking up every other MatMul that is still fp32 (found when "embedding 4-bit + layer 3 fp32" came out the same
# size as "embedding 4-bit" alone).
if lm_bits:
    model = quantize(model, lm_bits, include=[lm_node.name], exclude=kept)
if emb_bits:
    model = quantize(model, emb_bits, include=["/model/embed_tokens/Gather"], exclude=kept, ops=("Gather",))
fname = "model_q4.onnx"
if "--fp16" in sys.argv:
    from onnxruntime.transformers.float16 import convert_float_to_float16
    model = convert_float_to_float16(model, keep_io_types=False, disable_shape_infer=True)
    fname = "model_q4f16.onnx"
onnx.save_model(model, out / "onnx" / fname, save_as_external_data=False)
for f in ["config.json", "generation_config.json"]:
    shutil.copy(src / f, out / f)
for f in ["tokenizer.json", "tokenizer_config.json", "chat_template.jinja"]:
    if (hf / f).exists():
        shutil.copy(hf / f, out / f)
# transformers.js reads the chat template only from tokenizer_config.json; newer Python transformers saves it
# to chat_template.jinja instead (e.g. after prune.py), so fold it back in.
tc = json.load(open(out / "tokenizer_config.json"))
if "chat_template" not in tc and (hf / "chat_template.jinja").exists():
    tc["chat_template"] = (hf / "chat_template.jinja").read_text()
    json.dump(tc, open(out / "tokenizer_config.json", "w"), indent=2, ensure_ascii=False)
print("kept fp32:", keep or "none", "| algo:", algo)
print("wrote", out, round((out / "onnx" / fname).stat().st_size / 1e6), "MB")
