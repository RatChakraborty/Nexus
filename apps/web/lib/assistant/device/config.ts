/** The small model the on-device assistant runs, and what visitors download. */
export const DEVICE_MODEL = {
  id: "onnx-community/Qwen2.5-0.5B-Instruct",
  label: "Qwen2.5 0.5B Instruct",
  /** Approximate download, for the opt-in prompt. WebGPU uses 4-bit weights; the WebAssembly fallback uses 8-bit. */
  sizeMb: { webgpu: 483, wasm: 512 },
  maxNewTokens: 160,
} as const;

/** Self-hosted ONNX Runtime files (copied from node_modules by scripts/copy-ort.mjs). */
export const ORT_BASE = "/ort/";

export const DEVICE_PREF_KEY = "nexus.deviceModel";
