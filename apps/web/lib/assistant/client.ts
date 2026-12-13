"use client";

import { dispatchActions, type Navigator } from "@/lib/actions/dispatch";
import { useNexus } from "@/lib/store";
import { VoiceSession, voiceSupport } from "@/lib/voice/speech";
import type { ChatResponse } from "./types";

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

function say(text: string) {
  const s = useNexus.getState();
  if (!s.speakReplies || !voiceSupport().tts) {
    useNexus.setState({ avatar: "idle" });
    if (conversational) startListening();
    return;
  }
  let pulse = 0;
  v().speak(text, {
    onStart: () => useNexus.setState({ avatar: "speaking", level: 0.5 }),
    // Speech synthesis exposes word boundaries, not audio; mouth pulses on each word.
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

export function greet(name: string) {
  const s = useNexus.getState();
  s.activate();
  if (s.transcript.length === 0) {
    s.push({ role: "assistant", text: GREETING(name) });
    useNexus.setState({ avatar: "happy" });
    window.setTimeout(() => {
      if (useNexus.getState().avatar === "happy") say(GREETING(name));
    }, 450);
  }
}

export async function sendMessage(text: string, ctx: Ctx) {
  const trimmed = text.trim().slice(0, 600);
  if (!trimmed) return;
  const store = useNexus.getState();
  // Barge-in: a new question cancels speech and any in-flight request.
  v().cancelSpeech();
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
    const results = dispatchActions(data.actions, { router: ctx.router, pathname: ctx.pathname, navSeqAtRequest, entryId });
    if (results.length) {
      useNexus.getState().update(entryId, { results });
      useNexus.setState({ unreportedResults: results });
    }
    useNexus.setState({ pending: false });
    say(data.reply);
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
  v().cancelSpeech();
  controller?.abort();
  useNexus.setState({ avatar: "idle", level: 0, pending: false });
}

/** Turn off voice entirely and release the microphone. */
export function stopVoice() {
  conversational = false;
  voice?.close();
  voice = null;
  useNexus.setState({ voice: "off", level: 0, avatar: useNexus.getState().avatar === "listening" ? "idle" : useNexus.getState().avatar });
}

/** End the session: stop audio and microphone, clear the conversation. */
export function endSession() {
  stopVoice();
  controller?.abort();
  useNexus.getState().reset();
  useNexus.setState({ avatar: "idle" });
}

export function setSpeakReplies(on: boolean) {
  if (!on) v().cancelSpeech();
  useNexus.setState({ speakReplies: on, avatar: on ? useNexus.getState().avatar : useNexus.getState().avatar === "speaking" ? "idle" : useNexus.getState().avatar });
}
