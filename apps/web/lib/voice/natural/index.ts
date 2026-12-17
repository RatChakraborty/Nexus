"use client";
/**
 * Opt-in natural voice. The worker synthesises one sentence at a time; this side queues the audio on an
 * AudioContext so speech starts after the first sentence, and reads its loudness to move the robot's mouth.
 * Until it is ready (or if it fails) NEXUS keeps using the browser's own voice.
 */
import { useNexus } from "@/lib/store";
import { VOICE_PREF_KEY } from "./config";
import type { FromVoiceWorker } from "./protocol";

export type SpeakHandlers = { onStart: () => void; onLevel: (level: number) => void; onEnd: () => void };

let worker: Worker | null = null;
let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let nextId = 1;
let active: { id: number; h: SpeakHandlers; started: boolean; playAt: number; sources: AudioBufferSourceNode[]; raf: number } | null = null;

export function naturalVoiceCapable(): boolean {
  return typeof window !== "undefined" && typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && typeof AudioContext !== "undefined";
}

export function naturalVoiceOptedIn(): boolean {
  try {
    return window.localStorage.getItem(VOICE_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

function setPref(on: boolean) {
  try {
    if (on) window.localStorage.setItem(VOICE_PREF_KEY, "1");
    else window.localStorage.removeItem(VOICE_PREF_KEY);
  } catch {
    /* storage unavailable: the choice lasts for this visit */
  }
}

export function naturalVoiceReady(): boolean {
  return useNexus.getState().naturalVoice === "ready" && Boolean(worker && ctx);
}

function finish() {
  const a = active;
  if (!a) return;
  active = null;
  cancelAnimationFrame(a.raf);
  for (const s of a.sources) {
    s.onended = null;
    try {
      s.stop();
    } catch {
      /* not started */
    }
  }
  a.h.onLevel(0);
  a.h.onEnd();
}

function meter(a: NonNullable<typeof active>) {
  if (!analyser) return;
  const data = new Uint8Array(analyser.fftSize);
  let smoothed = 0;
  const tick = () => {
    if (active !== a) return;
    analyser!.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += ((v - 128) / 128) ** 2;
    smoothed = smoothed * 0.6 + Math.min(1, Math.sqrt(sum / data.length) * 5) * 0.4;
    a.h.onLevel(smoothed);
    a.raf = requestAnimationFrame(tick);
  };
  a.raf = requestAnimationFrame(tick);
}

function play(m: Extract<FromVoiceWorker, { type: "audio" }>) {
  const a = active;
  if (!a || a.id !== m.id || !ctx || !analyser) return;
  if (m.samples.length) {
    const buf = ctx.createBuffer(1, m.samples.length, m.rate);
    buf.copyToChannel(new Float32Array(m.samples), 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(analyser);
    const at = Math.max(ctx.currentTime + 0.02, a.playAt);
    src.start(at);
    a.playAt = at + buf.duration + 0.12; // a short breath between sentences
    a.sources.push(src);
    if (!a.started) {
      a.started = true;
      a.h.onStart();
      meter(a);
    }
    if (m.last) src.onended = () => active === a && finish();
  } else if (m.last) {
    const lastSrc = a.sources.at(-1);
    if (lastSrc) lastSrc.onended = () => active === a && finish();
    else finish();
  }
}

function fail(message: string) {
  finish();
  worker?.terminate();
  worker = null;
  useNexus.setState({ naturalVoice: "error", naturalVoiceProgress: 0 });
  if (process.env.NODE_ENV !== "production") console.warn("natural voice:", message);
}

/**
 * Browsers keep audio locked until the visitor interacts, and Safari only unlocks it inside the click or key
 * press itself. The voice can be restored on page load, outside any click, so the next click or key press
 * (asking a question is one) unlocks it.
 */
let unlockListening = false;
function unlockOnInteraction() {
  if (unlockListening) return;
  unlockListening = true;
  const unlock = () => {
    if (!ctx) return;
    void ctx.resume();
    if (ctx.state === "running") {
      for (const ev of ["pointerdown", "keydown", "touchend"]) document.removeEventListener(ev, unlock, true);
      unlockListening = false;
    }
  };
  for (const ev of ["pointerdown", "keydown", "touchend"]) document.addEventListener(ev, unlock, true);
}

/** Download (or load from the browser cache) and start the voice. Visitor-initiated only. */
export function enableNaturalVoice() {
  if (!naturalVoiceCapable()) {
    useNexus.setState({ naturalVoice: "unsupported" });
    return;
  }
  setPref(true);
  // Created inside the click when there is one, so the browser lets it play; otherwise unlocked by the next one.
  ctx ??= new AudioContext();
  void ctx.resume();
  unlockOnInteraction();
  if (!analyser) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.connect(ctx.destination);
  }
  if (worker) return;
  useNexus.setState({ naturalVoice: "loading", naturalVoiceProgress: 0 });
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker.onerror = () => fail("worker failed");
  worker.onmessage = (e: MessageEvent<FromVoiceWorker>) => {
    const m = e.data;
    if (m.type === "progress") useNexus.setState({ naturalVoiceProgress: m.progress });
    else if (m.type === "ready") useNexus.setState({ naturalVoice: "ready", naturalVoiceProgress: 100, naturalVoiceBackend: m.backend });
    else if (m.type === "audio") play(m);
    else if (m.type === "error") {
      if (useNexus.getState().naturalVoice === "loading") fail(m.message);
      else finish();
    }
  };
  worker.postMessage({ type: "load" });
}

export function disableNaturalVoice() {
  setPref(false);
  stopNatural();
  worker?.terminate();
  worker = null;
  useNexus.setState({ naturalVoice: "off", naturalVoiceProgress: 0, naturalVoiceBackend: null });
}

/** Speak with the natural voice. Returns false if it isn't ready, so the caller can use the browser voice. */
export function speakNatural(text: string, h: SpeakHandlers): boolean {
  if (!naturalVoiceReady() || !worker || !ctx) return false;
  stopNatural();
  if (ctx.state !== "running") {
    // Still locked: try again, and use the browser's voice this time rather than play into silence.
    void ctx.resume();
    unlockOnInteraction();
    return false;
  }
  active = { id: nextId++, h, started: false, playAt: 0, sources: [], raf: 0 };
  worker.postMessage({ type: "speak", id: active.id, text });
  return true;
}

export function naturalSpeaking(): boolean {
  return Boolean(active);
}

/** Barge-in / mute: stop at once, and tell the worker to drop the rest. */
export function stopNatural() {
  if (!active) return;
  worker?.postMessage({ type: "stop" });
  const a = active;
  active = null;
  cancelAnimationFrame(a.raf);
  for (const s of a.sources) {
    s.onended = null;
    try {
      s.stop();
    } catch {
      /* not started */
    }
  }
  a.h.onLevel(0);
}
