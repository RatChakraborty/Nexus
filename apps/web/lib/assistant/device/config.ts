/** The small model the on-device assistant runs, and what visitors download. */
export const DEVICE_MODEL = {
  /** Qwen2.5-0.5B-Instruct fine-tuned on rewordings of this site's content (scripts/finetune). */
  id: "LutarianBlackBeard/nexus-qwen2.5-0.5b-instruct-onnx",
  label: "fine-tuned Qwen2.5 0.5B",
  /** The only export: 4-bit weights (asymmetric, block 32), fp32 activations, on WebGPU and WebAssembly alike. */
  dtype: "q4",
  sizeMb: { webgpu: 775, wasm: 775 },
  maxNewTokens: 120,
} as const;

/** Self-hosted ONNX Runtime files (copied from node_modules by scripts/copy-ort.mjs). */
export const ORT_BASE = "/ort/";

export const DEVICE_PREF_KEY = "nexus.deviceModel";
