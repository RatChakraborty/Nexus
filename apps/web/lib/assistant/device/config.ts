/** The small model the on-device assistant runs, and what visitors download. */
export const DEVICE_MODEL = {
  /**
   * SmolLM2-360M-Instruct distilled from the earlier fine-tuned Qwen2.5-0.5B (scripts/finetune, RESEARCH_REPORT.md).
   * Frozen final test: 94.4 % shown & faithful vs 86.1 % for the 775 MB Qwen it replaces.
   */
  id: "LutarianBlackBeard/nexus-smollm2-360m-instruct-onnx",
  label: "distilled SmolLM2 360M",
  /**
   * The only export: 4-bit weights and embedding (asymmetric, block 32) with fp16 scales. The embedding uses
   * standard ops (portable_gather.py), so it loads on WebAssembly too; WebGPU is only used with shader-f16.
   */
  dtype: "q4f16",
  sizeMb: { webgpu: 238, wasm: 238 },
  maxNewTokens: 120,
} as const;

/** Self-hosted ONNX Runtime files (copied from node_modules by scripts/copy-ort.mjs). */
export const ORT_BASE = "/ort/";

export const DEVICE_PREF_KEY = "nexus.deviceModel";
