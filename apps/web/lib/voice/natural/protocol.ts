export type ToVoiceWorker = { type: "load" } | { type: "speak"; id: number; text: string } | { type: "stop" };
export type FromVoiceWorker =
  | { type: "progress"; progress: number }
  | { type: "ready"; backend: "webgpu" | "wasm" }
  | { type: "error"; message: string }
  /** One synthesised sentence, in order. `last` marks the end of the utterance. */
  | { type: "audio"; id: number; samples: Float32Array; rate: number; last: boolean };
