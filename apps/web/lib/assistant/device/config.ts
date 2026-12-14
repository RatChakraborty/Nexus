/** The small model the on-device assistant runs, and what visitors download. */
export const DEVICE_MODEL = {
  id: "onnx-community/Qwen2.5-0.5B-Instruct",
  label: "Qwen2.5 0.5B Instruct",
  /**
   * Approximate download. Both paths use 4-bit weights: fp16 activations on WebGPU, fp32 on WebAssembly.
   * The 8-bit ("quantized") export of this model ignores its prompt entirely, so it is never used.
   */
  sizeMb: { webgpu: 483, wasm: 786 },
  maxNewTokens: 120,
} as const;

/** Self-hosted ONNX Runtime files (copied from node_modules by scripts/copy-ort.mjs). */
export const ORT_BASE = "/ort/";

export const DEVICE_PREF_KEY = "nexus.deviceModel";
