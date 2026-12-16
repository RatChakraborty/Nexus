"use client";

import { useNexus } from "@/lib/store";
import { DEVICE_PREF_KEY } from "./config";
import type { ChatMessage, FromWorker } from "./protocol";

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { onToken: (t: string) => void; resolve: (t: string) => void; reject: (e: Error) => void }>();

/** Rough capability check before offering the ~240 MB model (it needs well over that in memory). */
export function deviceCapable(): boolean {
  if (typeof window === "undefined" || typeof Worker === "undefined" || typeof WebAssembly === "undefined") return false;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  return mem === undefined || mem >= 4;
}

export function deviceOptedIn(): boolean {
  try {
    return window.localStorage.getItem(DEVICE_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

function setPref(on: boolean) {
  try {
    if (on) window.localStorage.setItem(DEVICE_PREF_KEY, "1");
    else window.localStorage.removeItem(DEVICE_PREF_KEY);
  } catch {
    /* storage can be unavailable; the choice then lasts for this visit */
  }
}

function fail(message: string) {
  for (const p of pending.values()) p.reject(new Error(message));
  pending.clear();
  useNexus.setState({ device: "error", deviceProgress: 0 });
}

/** Download (or load from the browser cache) and start the model. Visitor-initiated only. */
export function enableDevice() {
  if (!deviceCapable()) {
    useNexus.setState({ device: "unsupported" });
    return;
  }
  setPref(true);
  if (worker) return;
  useNexus.setState({ device: "loading", deviceProgress: 0 });
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker.onerror = () => fail("worker failed");
  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data;
    if (m.type === "progress") useNexus.setState({ deviceProgress: m.progress });
    else if (m.type === "ready") useNexus.setState({ device: "ready", deviceProgress: 100, deviceBackend: m.backend });
    else if (m.type === "error") {
      if (useNexus.getState().device === "loading") {
        worker?.terminate();
        worker = null;
      }
      fail(m.message);
    } else if (m.type === "token") pending.get(m.id)?.onToken(m.text);
    else if (m.type === "done") {
      pending.get(m.id)?.resolve(m.text);
      pending.delete(m.id);
    }
  };
  worker.postMessage({ type: "load" });
}

/** Stop using the model and free its memory. The browser keeps the cached download. */
export function disableDevice() {
  setPref(false);
  worker?.terminate();
  worker = null;
  for (const p of pending.values()) p.reject(new Error("disabled"));
  pending.clear();
  useNexus.setState({ device: "off", deviceProgress: 0, deviceBackend: null });
}

export function interruptDevice() {
  worker?.postMessage({ type: "interrupt" });
}

export function generateOnDevice(messages: ChatMessage[], onToken: (text: string) => void): Promise<string> {
  if (!worker || useNexus.getState().device !== "ready") return Promise.reject(new Error("not ready"));
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { onToken, resolve, reject });
    worker!.postMessage({ type: "generate", id, messages });
  });
}
