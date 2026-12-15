"""Weight quantization of an exported ONNX decoder, in the layout transformers.js loads.

Usage: python quantize.py ONNX_DIR HF_MODEL_DIR OUT_DIR [--asymmetric] [--block N]
                          [--lm-head BITS] [--embed BITS]

Writes OUT_DIR/onnx/model_q4.onnx plus the config and tokenizer files. Visitors' browsers download this
folder from Hugging Face.

- Every transformer-layer MatMul becomes a 4-bit MatMulNBits.
- Qwen2.5-0.5B ties its output layer (lm_head) to the token-embedding table: the export multiplies by a
  transposed fp32 copy of the 151,936 x 896 table, which is 545 MB and the most expensive MatMul per token.
  With --lm-head the tie is broken and lm_head gets its own MatMulNBits weights at that many bits.
- With --embed the embedding lookup becomes a GatherBlockQuantized at that many bits.
Without those two flags both stay fp32 (the original behaviour).
"""
import shutil, sys
from pathlib import Path

import numpy as np
import onnx
from onnx import numpy_helper
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer


def arg(name, default=None):
    return int(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default


src, hf, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
symmetric = "--asymmetric" not in sys.argv
block = arg("--block", 32)
lm_bits, emb_bits = arg("--lm-head"), arg("--embed")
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


def quantize(m, bits, include=None, exclude=(), ops=("MatMul",)):
    q = MatMulNBitsQuantizer(m, bits=bits, block_size=block, is_symmetric=symmetric, nodes_to_include=include,
                             nodes_to_exclude=list(exclude), op_types_to_quantize=ops,
                             quant_axes=(("MatMul", 0), ("Gather", 1)))
    q.process()
    return q.model.model


model = quantize(model, 4, exclude=[lm_node.name])
if lm_bits:
    model = quantize(model, lm_bits, include=[lm_node.name])
if emb_bits:
    model = quantize(model, emb_bits, include=["/model/embed_tokens/Gather"], ops=("Gather",))
onnx.save_model(model, out / "onnx" / "model_q4.onnx", save_as_external_data=False)
for f in ["config.json", "generation_config.json"]:
    shutil.copy(src / f, out / f)
for f in ["tokenizer.json", "tokenizer_config.json", "chat_template.jinja"]:
    if (hf / f).exists():
        shutil.copy(hf / f, out / f)
print("wrote", out, round((out / "onnx" / "model_q4.onnx").stat().st_size / 1e6), "MB")
