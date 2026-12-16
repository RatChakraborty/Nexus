/**
 * The opt-in natural voice, generated in the visitor's browser. Two open-source engines, chosen by device:
 * - With WebGPU: Kokoro-82M (Apache-2.0) through kokoro-js, full precision on the GPU. The most natural of
 *   the two, and fast on a GPU.
 * - Without WebGPU: Piper (MIT) with the LibriTTS-R voice (CC BY 4.0). On a 4-core test machine it made
 *   speech about 3× faster than real time, with the first sentence ready in about 1.5 s, where Kokoro on the
 *   CPU was 2.4× slower than real time.
 */
export const NATURAL_VOICE = {
  webgpu: { engine: "kokoro", id: "onnx-community/Kokoro-82M-v1.0-ONNX", dtype: "fp32", voice: "af_heart", sizeMb: 330, label: "Kokoro-82M" },
  wasm: { engine: "piper", voice: "en_US-libritts_r-medium", sizeMb: 100, label: "Piper (LibriTTS-R voice)" },
} as const;

export type VoiceBackend = keyof typeof NATURAL_VOICE;

/** Same-origin copies of Piper's phonemizer (scripts/copy-ort.mjs). */
export const PIPER_BASE = "/piper/";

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
