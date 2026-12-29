"use client";

import { dispatchActions, type Navigator } from "@/lib/actions/dispatch";
import { useNexus } from "@/lib/store";
import { VoiceSession, voiceSupport } from "@/lib/voice/speech";
import { spokenReply } from "@/lib/voice/spoken";
import { generateOnDevice, interruptDevice } from "./device";
import type { ActionResult, ChatResponse } from "./types";

/** How long the on-device model may take to start, and to finish, before the site's own wording is used. */
export const DEVICE_BUDGET = { firstTokenMs: 2500, totalMs: 8000 } as const;

let voice: VoiceSession | null = null;
let controller: AbortController | null = null;
let conversational = false; // keep listening after each reply (voice mode)

export const GREETING = (name: string) =>
  `Hello! I'm NEXUS. I can show you ${name}'s projects, explain how they work, or help you find something interesting. Where would you like to start?`;

function v() {
  voice ??= new VoiceSession();
  return voice;
}

type Ctx = { router: Navigator; pathname: string };

/** If the natural voice is still loading, wait for it (briefly) rather than speak in the browser's voice. */
function voiceSettled(ms: number): Promise<void> {
  if (useNexus.getState().naturalVoice !== "loading") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      unsub();
      resolve();
    };
    const timer = window.setTimeout(done, ms);
    const unsub = useNexus.subscribe((s) => s.naturalVoice !== "loading" && done());
  });
}

let replyInTurn = 0;
/** Stop speaking, and forget a reply that is still waiting for the natural voice to load. */
function hush() {
  replyInTurn++;
  voice?.cancelSpeech();
}

function say(text: string) {
  const turn = ++replyInTurn;
  if (useNexus.getState().naturalVoice === "loading" && useNexus.getState().speakReplies) {
    void voiceSettled(15000).then(() => turn === replyInTurn && sayNow(text));
    return;
  }
  sayNow(text);
}

function sayNow(text: string) {
  const s = useNexus.getState();
  if (!s.speakReplies || !voiceSupport().tts) {
    useNexus.setState({ avatar: "idle" });
    if (conversational) startListening();
    return;
  }
  let pulse = 0;
  // The screen keeps the exact text; the voice says a version written to be heard (lib/voice/spoken.ts).
  v().speak(spokenReply(text), {
    onStart: () => useNexus.setState({ avatar: "speaking", level: 0.5 }),
    // Speech synthesis exposes word boundaries, not audio; mouth pulses on each word.
    // The natural voice reports the actual loudness of its audio.
    onLevel: (level) => useNexus.setState({ level: 0.15 + level * 0.85 }),
    onBoundary: () => {
      useNexus.setState({ level: 0.9 });
      clearTimeout(pulse);
      pulse = window.setTimeout(() => useNexus.setState({ level: 0.25 }), 140);
    },
    onEnd: () => {
      clearTimeout(pulse);
      useNexus.setState({ avatar: "idle", level: 0 });
      if (conversational) startListening();
    },
  });
}

/** Away from the home page the greeting stays short, with no suggestions under it. */
export const SHORT_GREETING = (name: string) => `Hello, I'm NEXUS! Ask me any questions you have about ${name}.`;

export function greet(name: string) {
  const s = useNexus.getState();
  s.activate();
  if (s.transcript.length === 0) {
    const text = window.location.pathname === "/" ? GREETING(name) : SHORT_GREETING(name);
    s.push({ role: "assistant", text });
    useNexus.setState({ avatar: "happy" });
    window.setTimeout(() => {
      if (useNexus.getState().avatar === "happy") say(text);
    }, 450);
  }
}

export async function sendMessage(text: string, ctx: Ctx) {
  const trimmed = text.trim().slice(0, 600);
  if (!trimmed) return;
  const store = useNexus.getState();
  // Barge-in: a new question cancels speech and any in-flight request.
  hush();
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;

  store.activate();
  store.push({ role: "user", text: trimmed });
  const navSeqAtRequest = store.navSeq;
  const history = useNexus
    .getState()
    .transcript.filter((t) => t.role !== "notice")
    .slice(-12)
    .map((t) => ({ role: t.role as "user" | "assistant", text: t.text.slice(0, 1200) }));
  while (history.length && history[0].role !== "user") history.shift();

  useNexus.setState({ pending: true, avatar: "thinking" });
  const actionResults = store.unreportedResults;
  useNexus.setState({ unreportedResults: [] });

  if (useNexus.getState().device === "ready") {
    try {
      await answerOnDevice(history, actionResults, ctx, navSeqAtRequest, signal);
      return;
    } catch {
      // Fall through to the server if the on-device path fails outright.
      useNexus.setState({ draft: null });
    }
  }

  try {
    const res = await fetch("/api/assistant/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: history, pathname: ctx.pathname, actionResults }),
      signal,
    });
    if (res.status === 429) throw new Error("rate");
    if (!res.ok) throw new Error(`http ${res.status}`);
    const data = (await res.json()) as ChatResponse;
    if (signal.aborted) return;
    const entryId = useNexus.getState().push({ role: "assistant", text: data.reply, sources: data.sources, mode: data.mode });
    finish(data, entryId, ctx, navSeqAtRequest, data.reply);
  } catch (err) {
    if ((err as Error).name === "AbortError") return;
    const msg =
      (err as Error).message === "rate"
        ? "I need a short break: too many questions in a row. Try again in a minute, or browse the pages directly."
        : "I couldn't reach my answer service just now. Everything on this site still works without me.";
    useNexus.getState().push({ role: "notice", text: msg });
    useNexus.setState({ pending: false, avatar: "error" });
    window.setTimeout(() => {
      if (useNexus.getState().avatar === "error") useNexus.setState({ avatar: "idle" });
    }, 4000);
  }
}

type History = { role: "user" | "assistant"; text: string }[];

/**
 * Answer entirely in the browser: the keyword responder picks sources and
 * actions, and the small model rewrites the answer from those sources.
 */
async function answerOnDevice(history: History, actionResults: ActionResult[], ctx: Ctx, navSeqAtRequest: number, signal: AbortSignal) {
  const { planDeviceAnswer, checkDeviceReply } = await import("./device/plan");
  const plan = planDeviceAnswer({ messages: history, pathname: ctx.pathname, actionResults });
  if (signal.aborted) return;
  const { base } = plan;

  // The model only rewords an answer that is already checked, so it never gets to keep a visitor waiting.
  // Without a GPU it takes a minute or more per answer (scripts/finetune/RESEARCH_REPORT.md, Timings), so
  // there the site's wording is shown at once; with WebGPU it gets a short time budget.
  if (!plan.prompt || !plan.reference || useNexus.getState().deviceBackend !== "webgpu") {
    const entryId = useNexus.getState().push({ role: "assistant", text: base.reply, sources: base.sources, mode: "local" });
    finish(base, entryId, ctx, navSeqAtRequest, base.reply);
    return;
  }

  // Actions don't depend on the wording, so the page can move while the model writes.
  const results = dispatchActions(base.actions, { router: ctx.router, pathname: ctx.pathname, navSeqAtRequest });
  const stop = () => interruptDevice();
  signal.addEventListener("abort", stop, { once: true });
  let text: string | null = null;
  let late = false;
  let timer = 0;
  try {
    const raw = await new Promise<string | null>((resolve, reject) => {
      const giveUp = () => {
        late = true;
        interruptDevice();
        resolve(null);
      };
      // It must start writing quickly, and then finish within the overall budget.
      timer = window.setTimeout(giveUp, DEVICE_BUDGET.firstTokenMs);
      let started = false;
      generateOnDevice(plan.prompt!, (t) => {
        if (!started) {
          started = true;
          clearTimeout(timer);
          timer = window.setTimeout(giveUp, DEVICE_BUDGET.totalMs - DEVICE_BUDGET.firstTokenMs);
        }
        if (!late && !signal.aborted) useNexus.setState({ draft: t, pending: false });
      }).then((r) => resolve(late ? null : r), reject);
    });
    clearTimeout(timer);
    // Over the budget: keep the site's wording rather than a reply cut off mid-sentence.
    if (raw === null) throw new Error("over the time budget");
    const check = checkDeviceReply(raw, plan.reference);
    text = check.ok ? check.text : null;
    // Stays in this browser's console: why the site's own wording was shown instead of the model's.
    if (!check.ok) console.info(`NEXUS: on-device reply not used (${check.reason}); showing the site's wording.`, raw);
  } catch (err) {
    clearTimeout(timer);
    console.info("NEXUS: on-device reply not used; showing the site's wording.", (err as Error).message);
    text = null;
  } finally {
    signal.removeEventListener("abort", stop);
    useNexus.setState({ draft: null });
  }
  if (signal.aborted) return;
  const final = text ?? base.reply;
  useNexus.getState().push({ role: "assistant", text: final, sources: base.sources, mode: text ? "device" : "local", ...(results.length ? { results } : {}) });
  if (results.length) useNexus.setState({ unreportedResults: results });
  useNexus.setState({ pending: false });
  say(final);
}

function finish(data: ChatResponse, entryId: string, ctx: Ctx, navSeqAtRequest: number, spoken: string) {
  const results = dispatchActions(data.actions, { router: ctx.router, pathname: ctx.pathname, navSeqAtRequest, entryId });
  if (results.length) {
    useNexus.getState().update(entryId, { results });
    useNexus.setState({ unreportedResults: results });
  }
  useNexus.setState({ pending: false });
  say(spoken);
}

let ctxRef: Ctx | null = null;
export function bindContext(ctx: Ctx) {
  ctxRef = ctx;
}

/** Start voice input. Requests the microphone only on this explicit visitor gesture. */
export async function startVoice() {
  const support = voiceSupport();
  if (!support.stt) {
    useNexus.setState({ voice: "unsupported" });
    useNexus.getState().push({ role: "notice", text: "Voice input isn't supported in this browser. You can type instead; replies can still be spoken." });
    return;
  }
  conversational = true;
  try {
    if (!v().isOpen) {
      useNexus.setState({ voice: "requesting" });
      await v().open();
    }
    useNexus.setState({ voice: "ready" });
    startListening();
  } catch {
    conversational = false;
    useNexus.setState({ voice: "denied", avatar: "idle" });
    useNexus.getState().push({
      role: "notice",
      text: "Microphone access was blocked. You can allow it in your browser's site settings, or keep typing.",
    });
  }
}

export function startListening() {
  if (!v().isOpen) return;
  v().cancelSpeech();
  useNexus.setState({ avatar: "listening", level: 0 });
  v().listen({
    onInterim: (t) => useNexus.setState({ interim: t }),
    onFinal: (t) => {
      useNexus.setState({ interim: "" });
      if (ctxRef) void sendMessage(t, ctxRef);
    },
    onLevel: (l) => useNexus.setState({ level: l }),
    onError: (kind) => {
      if (kind === "denied") {
        stopVoice();
        useNexus.setState({ voice: "denied" });
        useNexus.getState().push({ role: "notice", text: "Microphone access was blocked. You can keep typing." });
      } else if (kind === "network") {
        stopVoice();
        useNexus.getState().push({ role: "notice", text: "The browser's speech service is unreachable. You can keep typing." });
      }
    },
    onEnd: () => {
      const s = useNexus.getState();
      if (s.avatar === "listening") useNexus.setState({ avatar: "idle", level: 0 });
    },
  });
}

/** Interrupt whatever NEXUS is saying. */
export function interrupt() {
  hush();
  controller?.abort();
  useNexus.setState({ avatar: "idle", level: 0, pending: false });
}

/** Turn off voice entirely and release the microphone. */
export function stopVoice() {
  conversational = false;
  hush();
  voice?.close();
  voice = null;
  const { avatar } = useNexus.getState();
  useNexus.setState({ voice: "off", level: 0, avatar: avatar === "listening" || avatar === "speaking" ? "idle" : avatar });
}

/** End the session: stop audio and microphone, clear the conversation. */
export function endSession() {
  stopVoice();
  controller?.abort();
  useNexus.getState().reset();
  useNexus.setState({ avatar: "idle" });
}

export function setSpeakReplies(on: boolean) {
  if (!on) hush();
  useNexus.setState({ speakReplies: on, avatar: on ? useNexus.getState().avatar : useNexus.getState().avatar === "speaking" ? "idle" : useNexus.getState().avatar });
}
