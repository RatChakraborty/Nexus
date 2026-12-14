export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ToWorker =
  | { type: "load" }
  | { type: "generate"; id: number; messages: ChatMessage[] }
  | { type: "interrupt" };

export type FromWorker =
  | { type: "progress"; progress: number }
  | { type: "ready"; backend: "webgpu" | "wasm" }
  | { type: "error"; message: string }
  | { type: "token"; id: number; text: string }
  | { type: "done"; id: number; text: string };
