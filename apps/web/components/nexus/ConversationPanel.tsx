"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { endSession, interrupt, sendMessage, setSpeakReplies, startVoice, stopVoice } from "@/lib/assistant/client";
import { deviceOptedIn, enableDevice } from "@/lib/assistant/device";
import { enableNaturalVoice, naturalVoiceOptedIn } from "@/lib/voice/natural";
import { useNexus } from "@/lib/store";
import { DeviceModelControl, DeviceNudge } from "./DeviceModelControl";
import { NaturalVoiceControl } from "./NaturalVoiceControl";
import styles from "./Companion.module.css";

const STATUS_TEXT: Record<string, string> = {
  dormant: "Asleep",
  idle: "Ready",
  happy: "Ready",
  curious: "Ready",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking",
  error: "Offline",
};

const SUGGESTIONS = ["What are the featured projects?", "Show me the simulation demo", "How was Nautilus tested?", "Open the résumé"];

export function ConversationPanel({ heroMode = false }: { heroMode?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const transcript = useNexus((s) => s.transcript);
  const avatar = useNexus((s) => s.avatar);
  const level = useNexus((s) => s.level);
  const pending = useNexus((s) => s.pending);
  const voice = useNexus((s) => s.voice);
  const interim = useNexus((s) => s.interim);
  const speakReplies = useNexus((s) => s.speakReplies);
  const draft = useNexus((s) => s.draft);
  const [text, setText] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // A visitor who turned these on before gets them back (from the browser cache) when they open NEXUS.
    if (deviceOptedIn() && useNexus.getState().device === "off") enableDevice();
    if (naturalVoiceOptedIn() && useNexus.getState().naturalVoice === "off") enableNaturalVoice();
  }, []);

  useEffect(() => {
    // Focus the composer on desktop; on touch screens that would pop the keyboard uninvited.
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [transcript.length, interim, draft]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    void sendMessage(text, { router, pathname });
    setText("");
  };

  const voiceOn = voice === "ready" || voice === "requesting";
  const lastMode = [...transcript].reverse().find((t) => t.mode)?.mode;

  return (
    <section id="nexus-panel" className={styles.panel} data-hero={heroMode} aria-label="Conversation with NEXUS">
      {/* The robot speaks: the conversation is a speech bubble pointing at it. */}
      <div className={styles.bubble}>
        <header className={styles.bubbleHead}>
          <p className={styles.panelStatus} role="status" aria-live="polite">
            <span className={styles.panelTitle}>NEXUS</span>{" "}
            {voice === "requesting" ? "is waiting for microphone permission…" : STATUS_TEXT[avatar].toLowerCase()}
            {lastMode === "device" ? " / answered on this device" : ""}
          </p>
          <div className={styles.panelTools}>
            {avatar === "speaking" || pending ? (
              <button type="button" className={styles.stop} onClick={interrupt} title="Stop (Esc)">
                Stop
              </button>
            ) : null}
            <button type="button" className={styles.iconBtn} onClick={() => setSpeakReplies(!speakReplies)} aria-pressed={speakReplies} title={speakReplies ? "Mute spoken replies" : "Speak replies aloud"}>
              {speakReplies ? <IconSpeaker /> : <IconMuted />}
              <span className="visually-hidden">Spoken replies</span>
            </button>
            <button type="button" className={styles.iconBtn} onClick={() => useNexus.setState({ panelOpen: false })} title="Minimise conversation">
              <IconMinimise />
              <span className="visually-hidden">Minimise conversation</span>
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => {
                interrupt();
                stopVoice();
                useNexus.setState({ panelOpen: false, presentation: "collapsed" });
              }}
              title="Hide NEXUS"
            >
              <IconClose />
              <span className="visually-hidden">Hide NEXUS</span>
            </button>
          </div>
        </header>

        {settingsOpen ? null : <DeviceNudge />}

        <ol ref={listRef} className={styles.transcript} aria-live="polite" aria-relevant="additions">
          {transcript.map((t) => (
            <li key={t.id} className={styles[`msg_${t.role}`]}>
              <span className="visually-hidden">{t.role === "user" ? "You said:" : t.role === "assistant" ? "NEXUS said:" : "Notice:"}</span>
              <p>{t.role === "user" ? `\u201c${t.text}\u201d` : t.text}</p>
              {t.sources?.length || t.results?.length ? (
                <p className={styles.sources}>
                  {t.sources?.length ? (
                    <>
                      From{" "}
                      {t.sources.map((s, i) => (
                        <span key={s.id}>
                          {i > 0 ? (i === t.sources!.length - 1 ? " and " : ", ") : ""}
                          <Link href={s.href}>{s.title}</Link>
                        </span>
                      ))}
                    </>
                  ) : null}
                  {t.results?.map((r) => (
                    <span key={r.id} className={styles.result} data-ok={r.ok}>
                      {" / "}
                      {r.ok ? "" : "couldn\u2019t: "}
                      {r.detail}
                    </span>
                  ))}
                </p>
              ) : null}
              {t.runOffer ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    useNexus.setState({ runRequest: Date.now() });
                    useNexus.getState().update(t.id, { runOffer: false });
                  }}
                >
                  Run simulation
                </button>
              ) : null}
            </li>
          ))}
          {draft !== null ? (
            // Streaming text stays out of the live region; the finished answer is announced once.
            <li className={styles.msg_assistant} aria-hidden="true" data-draft>
              <p>{draft}</p>
            </li>
          ) : pending ? (
            <li className={styles.msg_pending} aria-label="NEXUS is thinking">
              <span />
              <span />
              <span />
            </li>
          ) : null}
          {interim ? <li className={styles.msg_interim}>{interim}…</li> : null}
        </ol>

        {transcript.length <= 1 && pathname === "/" ? (
          <div className={styles.suggestions}>
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => void sendMessage(s, { router, pathname })}>
                {s}
              </button>
            ))}
          </div>
        ) : null}

        {settingsOpen ? (
          <div id="nexus-settings" className={styles.settings}>
            <DeviceModelControl />
            <NaturalVoiceControl />
            <p className={styles.settingsFoot}>
              <Link href="/privacy">Privacy</Link> /{" "}
              <button type="button" className={styles.linkBtn} onClick={endSession}>
                End session
              </button>
            </p>
          </div>
        ) : null}
      </div>

      <div className={styles.askRow}>
        <button
          type="button"
          className={styles.gear}
          aria-expanded={settingsOpen}
          aria-controls="nexus-settings"
          onClick={() => setSettingsOpen(!settingsOpen)}
          title="NEXUS settings"
        >
          <IconGear />
          <span className="visually-hidden">NEXUS settings</span>
        </button>
        <form className={styles.composer} onSubmit={submit}>
          <label htmlFor="nexus-input" className="visually-hidden">
            Ask NEXUS
          </label>
          <input
            ref={inputRef}
            id="nexus-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={600}
            autoComplete="off"
            placeholder={voiceOn ? "Speak, or type here" : "Ask me something\u2026"}
          />
          {text.trim() ? (
            <button type="submit" className={styles.send}>
              <IconSend />
              <span className="visually-hidden">Send</span>
            </button>
          ) : (
            <button
              type="button"
              className={styles.mic}
              data-active={voiceOn}
              aria-pressed={voiceOn}
              onClick={() => (voiceOn ? stopVoice() : void startVoice())}
              title={voiceOn ? "Turn off microphone" : "Talk with your voice"}
            >
              <IconMic />
              <span className="visually-hidden">{voiceOn ? "Turn off microphone" : "Talk with your voice"}</span>
            </button>
          )}
        </form>
      </div>
    </section>
  );
}

const svg = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
function IconMic() {
  return (
    <svg {...svg}>
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
function IconSpeaker() {
  return (
    <svg {...svg}>
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  );
}
function IconMuted() {
  return (
    <svg {...svg}>
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      <path d="M17 9l5 6M22 9l-5 6" />
    </svg>
  );
}
function IconSend() {
  return (
    <svg {...svg} strokeWidth={2.2}>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}
function IconGear() {
  return (
    <svg {...svg}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}
function IconMinimise() {
  return (
    <svg {...svg}>
      <path d="M6 12h12" />
    </svg>
  );
}
function IconClose() {
  return (
    <svg {...svg}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
