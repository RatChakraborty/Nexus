"""Make a 4-bit embedding table loadable by onnxruntime-web's WebAssembly build.

Usage: python portable_gather.py IN_DIR OUT_DIR

quantize.py --embed 4 stores the token table as com.microsoft.GatherBlockQuantized. The WebAssembly build of
onnxruntime-web has no kernel for that op ("Failed to find kernel for com.microsoft.GatherBlockQuantized"), so
the model fails to load in any browser without WebGPU. This rewrites the node as two standard ONNX ops with the
same 4-bit initializers:

    DequantizeLinear(data UINT4 [V, K], scales [V, K/32], zero_points UINT4 [V, K/32], axis=1, block_size=32)
      -> Gather(axis=0, input_ids)

Same bytes on disk, so the download size is unchanged. The runtime dequantizes the table once (constant folding
at session start), which costs RAM (V x K in the activation type) but no per-token work.
"""
import json, shutil, sys
from pathlib import Path

import onnx
from onnx import helper

src, out = Path(sys.argv[1]), Path(sys.argv[2])
(out / "onnx").mkdir(parents=True, exist_ok=True)
fname = next(f.name for f in (src / "onnx").glob("model_q4*.onnx"))
m = onnx.load(src / "onnx" / fname)
nodes = list(m.graph.node)
changed = 0
for i, n in enumerate(nodes):
    if n.op_type != "GatherBlockQuantized":
        continue
    a = {x.name: helper.get_attribute_value(x) for x in n.attribute}
    assert a.get("gather_axis", 0) == 0 and a.get("quantize_axis", 1) == 1, a
    data, idx, scales, zps = n.input
    table = n.name + "_table"
    dq = helper.make_node("DequantizeLinear", [data, scales, zps], [table], name=n.name + "_dq", axis=1,
                          block_size=a["block_size"])
    g = helper.make_node("Gather", [table, idx], list(n.output), name=n.name + "_gather", axis=0)
    nodes[i:i + 1] = [dq, g]
    changed += 1
assert changed == 1, f"expected one GatherBlockQuantized, found {changed}"
del m.graph.node[:]
m.graph.node.extend(nodes)
onnx.checker.check_model(m)
onnx.save_model(m, out / "onnx" / fname, save_as_external_data=False)
for f in src.iterdir():
    if f.is_file():
        shutil.copy(f, out / f.name)
print("wrote", out / "onnx" / fname, round((out / "onnx" / fname).stat().st_size / 1e6), "MB")
