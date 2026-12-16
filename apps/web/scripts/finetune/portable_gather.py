"""Make a 4-bit embedding table loadable by onnxruntime-web's WebAssembly build.

Usage: python portable_gather.py IN_DIR OUT_DIR

quantize.py --embed 4 stores the token table as com.microsoft.GatherBlockQuantized. The WebAssembly build of
onnxruntime-web has no kernel for that op ("Failed to find kernel for com.microsoft.GatherBlockQuantized"), so
the model fails to load in any browser without WebGPU. This rewrites the node with standard ONNX ops over the
same packed 4-bit bytes (viewed as uint8), gathering only the rows the current tokens need:

    rows  = Gather(data_u8 [V, K/2], input_ids)            two 4-bit values per byte, low nibble first
    q     = interleave(rows & 15, rows >> 4)  -> [.., K/bs, bs]
    zp    = same for the packed zero points  -> [.., K/bs, 1]
    out   = (float(q) - float(zp)) * Gather(scales)[.., K/bs, 1]  -> [.., K] (cast back to the scale type)

Same bytes on disk, so the download size is unchanged, and the per-token work is a few rows.
(A first version used DequantizeLinear on the whole table before Gather: correct, but onnxruntime-web did not
fold it, so every token dequantized all V x K weights and answers took ~40 % longer.)
"""
import shutil, sys
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

src, out = Path(sys.argv[1]), Path(sys.argv[2])
(out / "onnx").mkdir(parents=True, exist_ok=True)
fname = next(f.name for f in (src / "onnx").glob("model_q4*.onnx"))
m = onnx.load(src / "onnx" / fname)
inits = {t.name: t for t in m.graph.initializer}


def as_u8(name):
    """Re-declare a packed UINT4 [R, C] initializer as UINT8 [R, C/2] with the same bytes."""
    t = inits[name]
    assert t.data_type == TensorProto.UINT4 and t.raw_data and t.dims[1] % 2 == 0, name
    r, c = t.dims
    assert len(t.raw_data) == r * c // 2, name
    u = numpy_helper.from_array(np.frombuffer(t.raw_data, dtype=np.uint8).reshape(r, c // 2), name + "_u8")
    m.graph.initializer.remove(t)
    m.graph.initializer.append(u)
    return u.name, r, c


nodes = list(m.graph.node)
changed = 0
for i, n in enumerate(nodes):
    if n.op_type != "GatherBlockQuantized":
        continue
    a = {x.name: helper.get_attribute_value(x) for x in n.attribute}
    assert a.get("gather_axis", 0) == 0 and a.get("quantize_axis", 1) == 1, a
    bs = a["block_size"]
    data, idx, scales, zps = n.input
    out_type = inits[scales].data_type
    data_u8, _, k = as_u8(data)
    zp_u8, _, nb = as_u8(zps)
    assert nb * bs == k
    p = n.name + "_p_"

    def c(nm, arr):
        m.graph.initializer.append(numpy_helper.from_array(np.array(arr), p + nm))
        return p + nm
    c15, c4 = c("15", np.uint8(15)), c("4", np.uint8(4))
    last = c("last", np.array([-1], dtype=np.int64))
    shape_q = c("shape_q", np.array([0, 0, nb, bs], dtype=np.int64))
    shape_z = c("shape_z", np.array([0, 0, nb, 1], dtype=np.int64))
    shape_o = c("shape_o", np.array([0, 0, k], dtype=np.int64))
    N = helper.make_node
    new = []

    def unpack(src_u8, shape, tag):
        new.extend([
            N("Gather", [src_u8, idx], [p + tag + "rows"], axis=0),
            N("BitwiseAnd", [p + tag + "rows", c15], [p + tag + "lo"]),
            N("BitShift", [p + tag + "rows", c4], [p + tag + "hi"], direction="RIGHT"),
            N("Unsqueeze", [p + tag + "lo", last], [p + tag + "lo1"]),
            N("Unsqueeze", [p + tag + "hi", last], [p + tag + "hi1"]),
            N("Concat", [p + tag + "lo1", p + tag + "hi1"], [p + tag + "pair"], axis=-1),
            N("Reshape", [p + tag + "pair", shape], [p + tag + "u"]),
            N("Cast", [p + tag + "u"], [p + tag + "f"], to=TensorProto.FLOAT),
        ])
        return p + tag + "f"

    qf = unpack(data_u8, shape_q, "q")
    zf = unpack(zp_u8, shape_z, "z")
    new.extend([
        N("Gather", [scales, idx], [p + "s"], axis=0),
        N("Unsqueeze", [p + "s", last], [p + "s1"]),
        N("Cast", [p + "s1"], [p + "sf"], to=TensorProto.FLOAT),
        N("Sub", [qf, zf], [p + "d"]),
        N("Mul", [p + "d", p + "sf"], [p + "x"]),
        N("Reshape", [p + "x", shape_o], [p + "xf"]),
        N("Cast", [p + "xf"], list(n.output), to=out_type),
    ])
    for j, x in enumerate(new):
        x.name = p + str(j)
    nodes[i:i + 1] = new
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
