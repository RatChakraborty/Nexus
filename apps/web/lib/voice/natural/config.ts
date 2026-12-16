/**
 * The opt-in natural voice: Kokoro-82M (Apache-2.0), run in the visitor's browser with kokoro-js.
 * With WebGPU it runs the full-precision build on the GPU (the combination kokoro-js recommends, and fast
 * enough to keep up with speech). Without it, the 8-bit build runs on the CPU: a smaller download, but
 * single-threaded it can be slower than real time, so there may be pauses between sentences.
 */
export const NATURAL_VOICE = {
  id: "onnx-community/Kokoro-82M-v1.0-ONNX",
  voice: "af_heart",
  label: "Kokoro-82M",
  build: {
    webgpu: { dtype: "fp32", sizeMb: 330 },
    wasm: { dtype: "q8", sizeMb: 90 },
  },
} as const;

export type VoiceBackend = keyof typeof NATURAL_VOICE.build;

export const VOICE_PREF_KEY = "nexus.naturalVoice";

/** WebGPU if the browser offers an adapter, else WebAssembly. Works in a page or a worker. */
export async function voiceBackend(): Promise<VoiceBackend> {
  const gpu = (globalThis.navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } } | undefined)?.gpu;
  if (!gpu) return "wasm";
  try {
    return (await gpu.requestAdapter()) ? "webgpu" : "wasm";
  } catch {
    return "wasm";
  }
}
