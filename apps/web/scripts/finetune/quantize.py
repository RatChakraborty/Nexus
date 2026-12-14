"""4-bit weight quantization of an exported ONNX decoder, in the layout transformers.js loads.

Usage: python quantize.py ONNX_DIR HF_MODEL_DIR OUT_DIR [--asymmetric] [--block N]
Writes OUT_DIR/onnx/model_q4.onnx (MatMulNBits; other ops fp32) plus the
config and tokenizer files. Visitors' browsers download this folder from Hugging Face.
"""
import shutil, sys
from pathlib import Path

import onnx
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer

src, hf, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
symmetric = "--asymmetric" not in sys.argv
block = int(sys.argv[sys.argv.index("--block") + 1]) if "--block" in sys.argv else 32
(out / "onnx").mkdir(parents=True, exist_ok=True)
model = onnx.load(src / "model.onnx")
q = MatMulNBitsQuantizer(model, block_size=block, is_symmetric=symmetric)
q.process()
onnx.save_model(q.model.model, out / "onnx" / "model_q4.onnx", save_as_external_data=False)
for f in ["config.json", "generation_config.json"]:
    shutil.copy(src / f, out / f)
for f in ["tokenizer.json", "tokenizer_config.json", "chat_template.jinja"]:
    if (hf / f).exists():
        shutil.copy(hf / f, out / f)
print("wrote", out)
