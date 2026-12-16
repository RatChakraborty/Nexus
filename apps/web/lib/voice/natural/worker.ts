/// <reference lib="webworker" />
/**
 * Synthesises NEXUS's replies off the main thread: Kokoro on WebGPU, Piper on the CPU (see config.ts).
 * Only the reply text comes in; nothing leaves the device except the one-time model download.
 */
import { ORT_BASE } from "@/lib/assistant/device/config";
import { NATURAL_VOICE, PIPER_BASE, voiceBackend, type VoiceBackend } from "./config";
import { chunks } from "./text";
import { decodeWav } from "./wav";
import type { FromVoiceWorker, ToVoiceWorker } from "./protocol";

declare const self: DedicatedWorkerGlobalScope;

type Synth = (text: string) => Promise<{ samples: Float32Array; rate: number }>;

let synth: Synth | null = null;
let loading: Promise<void> | null = null;
let current = 0; // id of the utterance being spoken; a newer one (or stop) abandons the rest

const post = (m: FromVoiceWorker, transfer: Transferable[] = []) => self.postMessage(m, transfer);

async function loadKokoro(onProgress: (p: number) => void): Promise<Synth> {
  const [{ env }, { KokoroTTS }] = await Promise.all([import("@huggingface/transformers"), import("kokoro-js")]);
  env.allowLocalModels = false;
  env.useWasmCache = false;
  const cfg = NATURAL_VOICE.webgpu;
  const tts = await KokoroTTS.from_pretrained(cfg.id, {
    dtype: cfg.dtype,
    device: "webgpu",
    progress_callback: (info: { status: string; progress?: number }) => {
      if (info.status === "progress_total" && typeof info.progress === "number") onProgress(Math.floor(info.progress));
    },
  });
  return async (text) => {
    const audio = await tts.generate(text, { voice: cfg.voice });
    return { samples: audio.audio as Float32Array, rate: audio.sampling_rate };
  };
}

async function loadPiper(onProgress: (p: number) => void): Promise<Synth> {
  const { TtsSession } = await import("@mintplex-labs/piper-tts-web");
  const session = await TtsSession.create({
    voiceId: NATURAL_VOICE.wasm.voice,
    // Same-origin runtime files: the site's CSP allows no third-party scripts.
    wasmPaths: { onnxWasm: ORT_BASE, piperData: `${PIPER_BASE}piper_phonemize.data`, piperWasm: `${PIPER_BASE}piper_phonemize.wasm` },
    progress: (p: { loaded: number; total: number }) => p.total > 0 && onProgress(Math.min(99, Math.floor((p.loaded / p.total) * 100))),
  });
  return async (text) => decodeWav(await (await session.predict(text)).arrayBuffer());
}

async function load() {
  let last = -1;
  const progress = (p: number) => p !== last && post({ type: "progress", progress: (last = p) });
  let backend: VoiceBackend = await voiceBackend();
  try {
    synth = backend === "webgpu" ? await loadKokoro(progress) : await loadPiper(progress);
    await synth("Hi."); // warm up, so the first reply starts promptly
  } catch (err) {
    if (backend !== "webgpu") throw err;
    // A GPU that offers WebGPU but can't run Kokoro: use the CPU voice instead.
    backend = "wasm";
    last = -1;
    synth = await loadPiper(progress);
    await synth("Hi.");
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
    if (!synth) {
      post({ type: "error", message: "voice not loaded" });
      return;
    }
    current = msg.id;
    const parts = chunks(msg.text);
    for (let i = 0; i < parts.length; i++) {
      if (current !== msg.id) return;
      try {
        const { samples, rate } = await synth(parts[i]);
        if (current !== msg.id) return;
        post({ type: "audio", id: msg.id, samples, rate, last: i === parts.length - 1 }, [samples.buffer]);
      } catch (err) {
        post({ type: "error", message: err instanceof Error ? err.message.slice(0, 200) : "synthesis failed" });
        return;
      }
    }
    if (!parts.length) post({ type: "audio", id: msg.id, samples: new Float32Array(0), rate: 24000, last: true });
  }
};
