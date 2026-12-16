/// <reference lib="webworker" />
/**
 * Synthesises NEXUS's replies with Kokoro-82M off the main thread. Only the reply text comes in;
 * nothing leaves the device except the one-time model and voice download from Hugging Face.
 */
import { env } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";
import { ORT_BASE } from "@/lib/assistant/device/config";
import { NATURAL_VOICE, voiceBackend, type VoiceBackend } from "./config";
import { chunks } from "./text";
import type { FromVoiceWorker, ToVoiceWorker } from "./protocol";

declare const self: DedicatedWorkerGlobalScope;

env.allowLocalModels = false;
env.useWasmCache = false;
const wasm = env.backends.onnx.wasm;
if (wasm) {
  const safariOld = /Version\/(1\d|2[0-5])\..*Safari/.test(self.navigator.userAgent);
  const suffix = safariOld ? "" : ".asyncify";
  wasm.wasmPaths = { mjs: `${ORT_BASE}ort-wasm-simd-threaded${suffix}.mjs`, wasm: `${ORT_BASE}ort-wasm-simd-threaded${suffix}.wasm` };
}

let tts: KokoroTTS | null = null;
let loading: Promise<void> | null = null;
let current = 0; // id of the utterance being spoken; a newer one (or stop) abandons the rest

const post = (m: FromVoiceWorker, transfer: Transferable[] = []) => self.postMessage(m, transfer);

async function loadOn(backend: VoiceBackend, onProgress: (p: number) => void) {
  return KokoroTTS.from_pretrained(NATURAL_VOICE.id, {
    dtype: NATURAL_VOICE.build[backend].dtype,
    device: backend,
    progress_callback: (info: { status: string; progress?: number }) => {
      if (info.status === "progress_total" && typeof info.progress === "number") onProgress(Math.floor(info.progress));
    },
  });
}

async function load() {
  let last = -1;
  const progress = (p: number) => p !== last && post({ type: "progress", progress: (last = p) });
  let backend = await voiceBackend();
  try {
    tts = await loadOn(backend, progress);
    // Fetches the voice and warms up the runtime, so the first reply starts promptly.
    await tts.generate("Hi.", { voice: NATURAL_VOICE.voice });
  } catch (err) {
    if (backend !== "webgpu") throw err;
    // A GPU that offers WebGPU but can't run the model: use the CPU build instead.
    backend = "wasm";
    last = -1;
    tts = await loadOn(backend, progress);
    await tts.generate("Hi.", { voice: NATURAL_VOICE.voice });
  }
  post({ type: "ready", backend });
}

self.onmessage = async (e: MessageEvent<ToVoiceWorker>) => {
  const msg = e.data;
  if (msg.type === "load") {
    loading ??= load().catch((err: unknown) => {
      loading = null;
      post({ type: "error", message: err instanceof Error ? err.message.slice(0, 200) : "load failed" });
    });
    return;
  }
  if (msg.type === "stop") {
    current = -1;
    return;
  }
  if (msg.type === "speak") {
    if (!tts) {
      post({ type: "error", message: "voice not loaded" });
      return;
    }
    current = msg.id;
    const parts = chunks(msg.text);
    for (let i = 0; i < parts.length; i++) {
      if (current !== msg.id) return;
      try {
        const audio = await tts.generate(parts[i], { voice: NATURAL_VOICE.voice });
        if (current !== msg.id) return;
        const samples = audio.audio as Float32Array;
        post({ type: "audio", id: msg.id, samples, rate: audio.sampling_rate, last: i === parts.length - 1 }, [samples.buffer]);
      } catch (err) {
        post({ type: "error", message: err instanceof Error ? err.message.slice(0, 200) : "synthesis failed" });
        return;
      }
    }
    if (!parts.length) post({ type: "audio", id: msg.id, samples: new Float32Array(0), rate: 24000, last: true });
  }
};
