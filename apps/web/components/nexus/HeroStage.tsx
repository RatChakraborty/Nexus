"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GREETING, sendMessage, startVoice, stopVoice } from "@/lib/assistant/client";
import { useNexus } from "@/lib/store";
import { HeroAnchor } from "./HeroAnchor";
import styles from "./HeroStage.module.css";

const SUGGESTIONS = ["What are the featured projects?", "Show me the simulation demo", "How was Nautilus tested?"];

/** The home page's NEXUS: the large robot, its greeting, and a place to ask by text or voice. Nothing starts until the visitor acts. */
export function HeroStage({ name }: { name: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const voice = useNexus((s) => s.voice);
  const [text, setText] = useState("");
  const voiceOn = voice === "ready" || voice === "requesting";

  // Asking here brings NEXUS back if the visitor had hidden it.
  const ask = (q: string) => {
    useNexus.setState({ presentation: "docked" });
    void sendMessage(q, { router, pathname });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    ask(text);
    setText("");
  };

  return (
    <div className={styles.stage}>
      <p className={styles.bubble}>
        <span className={styles.who}>NEXUS</span>
        {GREETING(name)}
      </p>
      <div className={styles.robot}>
        <HeroAnchor />
      </div>
      <div className={styles.shadow} aria-hidden />
      <form className={styles.ask} onSubmit={submit}>
        <button
          type="button"
          className={styles.mic}
          data-active={voiceOn}
          aria-pressed={voiceOn}
          onClick={() => {
            if (voiceOn) return stopVoice();
            useNexus.setState({ presentation: "docked" });
            useNexus.getState().activate();
            void startVoice();
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
          <span className="visually-hidden">{voiceOn ? "Turn off microphone" : "Ask NEXUS with your voice"}</span>
        </button>
        <label htmlFor="hero-ask" className="visually-hidden">
          Ask NEXUS about the work
        </label>
        <input id="hero-ask" value={text} onChange={(e) => setText(e.target.value)} maxLength={600} autoComplete="off" placeholder="Ask NEXUS about the work…" />
        <button type="submit" className={styles.send} disabled={!text.trim()}>
          Ask
        </button>
      </form>
      <ul className={styles.chips} aria-label="Suggested questions">
        {SUGGESTIONS.map((s) => (
          <li key={s}>
            <button type="button" onClick={() => ask(s)}>
              {s}
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.about}>
        <p>
          NEXUS is an AI guide that knows {name}&apos;s work, engineered from a small language model that can run entirely in your
          browser. It answers only from this site, and the microphone stays off until you turn it on.
        </p>
        <Link href="/nexus">
          Learn more about how NEXUS was engineered <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}
