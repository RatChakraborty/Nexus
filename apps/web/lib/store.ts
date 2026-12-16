"use client";

import { create } from "zustand";
import type { ActionResult } from "@/lib/actions/schema";
import type { SimulationParams } from "@/lib/demo/params";
import type { Source } from "@/lib/assistant/types";

/** Conversation/avatar state. Independent of where the companion is shown. */
export type AvatarState = "dormant" | "idle" | "listening" | "thinking" | "speaking" | "happy" | "curious" | "error";
/** Where the companion is shown. */
export type Presentation = "full" | "docked" | "collapsed";

export type TranscriptEntry = {
  id: string;
  role: "user" | "assistant" | "notice";
  text: string;
  sources?: Source[];
  results?: ActionResult[];
  mode?: "model" | "local" | "device";
  runOffer?: boolean;
};

/** The opt-in small model that runs in the visitor's browser. */
export type DeviceStatus = "off" | "loading" | "ready" | "error" | "unsupported";

export type VoiceStatus = "off" | "unsupported" | "requesting" | "ready" | "denied" | "error";

type State = {
  avatar: AvatarState;
  presentation: Presentation;
  panelOpen: boolean;
  /** True once the visitor has deliberately activated NEXUS in this tab. */
  activated: boolean;
  transcript: TranscriptEntry[];
  pending: boolean;
  /** Live partial speech recognition text. */
  interim: string;
  voice: VoiceStatus;
  /** Speak replies aloud. */
  speakReplies: boolean;
  /** Mic or speech level 0..1, drives the face. */
  level: number;
  /** Incremented on every manual (visitor-initiated) navigation. */
  navSeq: number;
  /** Route the assistant just asked for; a pathname change to it is not manual. */
  assistantNavTarget: string | null;
  unreportedResults: ActionResult[];
  demoMounted: boolean;
  demoConfig: Partial<SimulationParams> | null;
  highlight: { section: string; at: number } | null;
  /** Set when the visitor presses an offered Run button. */
  runRequest: number;
  /** Hero anchor box in document coordinates (home page only). */
  hero: { top: number; left: number; size: number } | null;
  heroVisible: boolean;
  device: DeviceStatus;
  /** Download progress, 0 to 100, while loading. */
  deviceProgress: number;
  deviceBackend: "webgpu" | "wasm" | null;
  /** Text the on-device model is still writing; shown outside the live transcript. */
  draft: string | null;
  /** The opt-in natural voice (Kokoro, in the browser). */
  naturalVoice: "off" | "loading" | "ready" | "error" | "unsupported";
  naturalVoiceProgress: number;
  naturalVoiceBackend: "webgpu" | "wasm" | null;
};

type Actions = {
  set: (patch: Partial<State>) => void;
  push: (entry: Omit<TranscriptEntry, "id">) => string;
  update: (id: string, patch: Partial<TranscriptEntry>) => void;
  activate: () => void;
  reset: () => void;
};

let seq = 0;
export const newId = (prefix = "t") => `${prefix}_${Date.now().toString(36)}_${(seq = (seq + 1) % 1e6)}`;

const initial: State = {
  avatar: "dormant",
  presentation: "docked",
  panelOpen: false,
  activated: false,
  transcript: [],
  pending: false,
  interim: "",
  voice: "off",
  speakReplies: true,
  level: 0,
  navSeq: 0,
  assistantNavTarget: null,
  unreportedResults: [],
  demoMounted: false,
  demoConfig: null,
  highlight: null,
  runRequest: 0,
  hero: null,
  heroVisible: false,
  device: "off",
  deviceProgress: 0,
  deviceBackend: null,
  draft: null,
  naturalVoice: "off",
  naturalVoiceProgress: 0,
  naturalVoiceBackend: null,
};

export const useNexus = create<State & Actions>((set) => ({
  ...initial,
  set: (patch) => set(patch),
  push: (entry) => {
    const id = newId();
    set((s) => ({ transcript: [...s.transcript, { ...entry, id }].slice(-60) }));
    return id;
  },
  update: (id, patch) => set((s) => ({ transcript: s.transcript.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
  activate: () => set((s) => (s.activated ? { panelOpen: true } : { activated: true, panelOpen: true, avatar: "happy" })),
  reset: () => {
    const { presentation, hero, heroVisible, navSeq, demoMounted, device, deviceProgress, deviceBackend, naturalVoice, naturalVoiceProgress, naturalVoiceBackend } = useNexus.getState();
    set({ ...initial, presentation, hero, heroVisible, navSeq, demoMounted, device, deviceProgress, deviceBackend, naturalVoice, naturalVoiceProgress, naturalVoiceBackend, activated: true });
  },
}));
