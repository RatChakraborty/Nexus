"use client";
import { naturalSpeaking, naturalVoiceReady, speakNatural, stopNatural } from "./natural";

/**
 * Browser voice adapter: Web Speech API recognition + synthesis, plus a microphone
 * level meter (Web Audio AnalyserNode) that drives the avatar while listening.
 * Behind an interface so a realtime speech provider can replace it later.
 */

type RecognitionResultEvent = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };
type RecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type RecognitionCtor = new () => RecognitionLike;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function voiceSupport() {
  const stt = Boolean(recognitionCtor()) && typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
  const tts = (typeof window !== "undefined" && "speechSynthesis" in window) || naturalVoiceReady();
  return { stt, tts };
}

/**
 * The most natural English voice the browser offers. Edge's "Online (Natural)" voices and Chrome's Google
 * voices are neural; Apple's "Premium" and "Enhanced" voices are too. Older, local voices come last.
 */
export function bestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural/i.test(v.name) ? 8 : 0) +
    (/premium|enhanced/i.test(v.name) ? 6 : 0) +
    (/^google/i.test(v.name) ? 5 : 0) +
    (/online/i.test(v.name) ? 3 : 0) +
    (/samantha|ava|aria|jenny|serena|daniel/i.test(v.name) ? 2 : 0) +
    (/en[-_](US|GB)/i.test(v.lang) ? 1 : 0) -
    (/espeak|compact|novelty|bad news|bells|whisper|zarvox|trinoids|albert|fred|junior|ralph|kathy|bahh|boing|bubbles|cellos|deranged|hysterical|organ|superstar/i.test(v.name) ? 20 : 0);
  return english.sort((a, b) => score(b) - score(a))[0] ?? voices[0];
}

export type ListenHandlers = {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onLevel: (level: number) => void;
  onError: (kind: "denied" | "no-speech" | "network" | "other", detail: string) => void;
  onEnd: () => void;
};

export class VoiceSession {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private raf = 0;
  private recognition: RecognitionLike | null = null;
  private utterance: SpeechSynthesisUtterance | null = null;
  private closed = false;

  /** Ask for the microphone. Only called after a deliberate visitor gesture. */
  async open(): Promise<void> {
    if (this.stream) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    // The visitor may have cancelled while the browser was still asking for permission.
    if (this.closed) stream.getTracks().forEach((t) => t.stop());
    else this.stream = stream;
  }

  get isOpen() {
    return Boolean(this.stream);
  }

  listen(h: ListenHandlers, lang = "en-US") {
    const Ctor = recognitionCtor();
    if (!Ctor || !this.stream) {
      h.onError("other", "Speech recognition is not available in this browser.");
      return;
    }
    this.stopListening();
    this.startMeter(h.onLevel);
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let finalText = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      if (interim) h.onInterim(interim);
    };
    r.onerror = (e) => {
      const kind = e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" ? "no-speech" : e.error === "network" ? "network" : "other";
      if (e.error !== "aborted") h.onError(kind, e.error);
    };
    r.onend = () => {
      this.stopMeter();
      h.onLevel(0);
      this.recognition = null;
      const text = finalText.trim();
      if (text) h.onFinal(text);
      h.onEnd();
    };
    this.recognition = r;
    r.start();
  }

  stopListening() {
    if (this.recognition) {
      this.recognition.onend = null;
      this.recognition.abort();
      this.recognition = null;
    }
    this.stopMeter();
  }

  /** Finish the current utterance (push-to-talk release). */
  finishListening() {
    this.recognition?.stop();
  }

  /**
   * Speak a reply: with the natural voice when the visitor has turned it on and it is ready (onLevel then
   * follows the real audio), otherwise with the browser's own voice (onBoundary fires on each word).
   */
  speak(text: string, h: { onStart: () => void; onBoundary: () => void; onEnd: () => void; onLevel?: (level: number) => void }) {
    this.cancelSpeech();
    if (speakNatural(text, { onStart: h.onStart, onEnd: h.onEnd, onLevel: h.onLevel ?? (() => {}) })) return;
    if (!("speechSynthesis" in window)) {
      h.onEnd();
      return;
    }
    this.cancelSpeech();
    const u = new SpeechSynthesisUtterance(text);
    // A neutral pitch and rate sound least synthetic; raising the pitch made the old voice sound robotic.
    u.rate = 1;
    u.pitch = 1;
    const preferred = bestVoice(window.speechSynthesis.getVoices());
    if (preferred) u.voice = preferred;
    u.onstart = h.onStart;
    u.onboundary = h.onBoundary;
    u.onend = () => {
      if (this.utterance === u) this.utterance = null;
      h.onEnd();
    };
    u.onerror = u.onend;
    this.utterance = u;
    window.speechSynthesis.speak(u);
  }

  get speaking() {
    return Boolean(this.utterance) || naturalSpeaking();
  }

  /** Barge-in / mute: stop speech immediately. */
  cancelSpeech() {
    stopNatural();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const u = this.utterance;
      this.utterance = null;
      if (u) u.onend = null;
      window.speechSynthesis.cancel();
    }
  }

  /** Release everything: no microphone capture survives this. */
  close() {
    this.closed = true;
    this.stopListening();
    this.cancelSpeech();
    this.source?.disconnect();
    this.source = null;
    this.analyser = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  private startMeter(onLevel: (l: number) => void) {
    if (!this.stream) return;
    this.stopMeter();
    this.ctx ??= new AudioContext();
    // One source and analyser per microphone stream, reused across listens.
    if (!this.analyser) {
      this.source = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.source.connect(this.analyser);
    }
    const analyser = this.analyser;
    const data = new Uint8Array(analyser.fftSize);
    let smoothed = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const v of data) sum += ((v - 128) / 128) ** 2;
      const rms = Math.sqrt(sum / data.length);
      smoothed = smoothed * 0.7 + Math.min(1, rms * 6) * 0.3;
      onLevel(smoothed);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private stopMeter() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}
