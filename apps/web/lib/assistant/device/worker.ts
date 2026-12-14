/// <reference lib="webworker" />
/**
 * Runs the small language model off the main thread. Only approved site text
 * and the visitor's question are passed in; nothing leaves the device except
 * the one-time model download from Hugging Face.
 */
import { env, InterruptableStoppingCriteria, pipeline, TextStreamer, type TextGenerationPipeline } from "@huggingface/transformers";
import { DEVICE_MODEL, ORT_BASE } from "./config";
import type { FromWorker, ToWorker } from "./protocol";

declare const self: DedicatedWorkerGlobalScope;

env.allowLocalModels = false;
// Load the runtime straight from /ort/ rather than re-wrapping it as a blob: script, which the CSP forbids.
env.useWasmCache = false;
const wasm = env.backends.onnx.wasm;
if (wasm) {
  // Same-origin runtime instead of the default CDN.
  const safariOld = /Version\/(1\d|2[0-5])\..*Safari/.test(self.navigator.userAgent);
  const suffix = safariOld ? "" : ".asyncify";
  wasm.wasmPaths = { mjs: `${ORT_BASE}ort-wasm-simd-threaded${suffix}.mjs`, wasm: `${ORT_BASE}ort-wasm-simd-threaded${suffix}.wasm` };
}

let generator: TextGenerationPipeline | null = null;
let loading: Promise<void> | null = null;
const stopping = new InterruptableStoppingCriteria();

const post = (m: FromWorker) => self.postMessage(m);

async function hasWebGpuF16(): Promise<boolean> {
  const gpu = (self.navigator as unknown as { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu;
  if (!gpu) return false;
  try {
    const adapter = await gpu.requestAdapter();
    return Boolean(adapter?.features.has("shader-f16"));
  } catch {
    return false;
  }
}

async function load() {
  const webgpu = await hasWebGpuF16();
  const backend = webgpu ? "webgpu" : "wasm";
  let last = -1;
  generator = (await pipeline("text-generation", DEVICE_MODEL.id, {
    device: backend,
    dtype: webgpu ? "q4f16" : "q4",
    progress_callback: (info: { status: string; progress?: number }) => {
      if (info.status === "progress_total" && typeof info.progress === "number") {
        const p = Math.floor(info.progress);
        if (p !== last) post({ type: "progress", progress: (last = p) });
      }
    },
  })) as TextGenerationPipeline;
  // Warm up so the first real answer doesn't pay for shader compilation.
  await generator([{ role: "user", content: "Hi" }], { max_new_tokens: 1, do_sample: false });
  post({ type: "ready", backend });
}

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const msg = e.data;
  if (msg.type === "load") {
    loading ??= load().catch((err: unknown) => {
      loading = null;
      post({ type: "error", message: err instanceof Error ? err.message.slice(0, 200) : "load failed" });
    });
    return;
  }
  if (msg.type === "interrupt") {
    stopping.interrupt();
    return;
  }
  if (msg.type === "generate") {
    if (!generator) {
      post({ type: "error", message: "model not loaded" });
      return;
    }
    stopping.reset();
    let text = "";
    const streamer = new TextStreamer(generator.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (t: string) => {
        text += t;
        post({ type: "token", id: msg.id, text });
      },
    });
    try {
      await generator(msg.messages, {
        max_new_tokens: DEVICE_MODEL.maxNewTokens,
        do_sample: false,
        repetition_penalty: 1.1,
        streamer,
        stopping_criteria: stopping,
      });
    } catch (err) {
      post({ type: "error", message: err instanceof Error ? err.message.slice(0, 200) : "generation failed" });
    }
    post({ type: "done", id: msg.id, text });
  }
};
