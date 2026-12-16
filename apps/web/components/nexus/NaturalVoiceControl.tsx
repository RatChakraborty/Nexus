"use client";

import { useEffect, useState } from "react";
import { NATURAL_VOICE, voiceBackend, type VoiceBackend } from "@/lib/voice/natural/config";
import { disableNaturalVoice, enableNaturalVoice, naturalVoiceOptedIn } from "@/lib/voice/natural";
import { useNexus } from "@/lib/store";
import styles from "./Companion.module.css";

/** Opt-in switch for the natural voice, which is synthesised in the visitor's browser. */
export function NaturalVoiceControl() {
  const state = useNexus((s) => s.naturalVoice);
  const progress = useNexus((s) => s.naturalVoiceProgress);
  const speak = useNexus((s) => s.speakReplies);
  const running = useNexus((s) => s.naturalVoiceBackend);
  const [backend, setBackend] = useState<VoiceBackend>("wasm");

  useEffect(() => {
    void voiceBackend().then(setBackend);
    if (naturalVoiceOptedIn() && useNexus.getState().naturalVoice === "off") enableNaturalVoice();
  }, []);

  if (!speak && state === "off") return null;

  return (
    <div className={styles.device} data-state={state} data-testid="natural-voice">
      {state === "off" ? (
        <>
          <span>
            Give NEXUS a natural voice, generated on your device (about {NATURAL_VOICE.build[backend].sizeMb} MB, downloaded once)
            {backend === "wasm" ? ". Without WebGPU it may pause between sentences." : "."}
          </span>
          <button type="button" className={styles.linkBtn} onClick={enableNaturalVoice} aria-label="Turn on the natural voice">
            Turn on
          </button>
        </>
      ) : state === "loading" ? (
        <>
          <span id="voice-progress-label">Loading the natural voice… {progress}%</span>
          <progress max={100} value={progress} aria-labelledby="voice-progress-label" />
          <button type="button" className={styles.linkBtn} onClick={disableNaturalVoice}>
            Cancel
          </button>
        </>
      ) : state === "ready" ? (
        <>
          <span>
            Natural voice on ({NATURAL_VOICE.label}, {running === "webgpu" ? "WebGPU" : "WebAssembly"}, generated in your browser).
          </span>
          <button type="button" className={styles.linkBtn} onClick={disableNaturalVoice} aria-label="Turn off the natural voice">
            Turn off
          </button>
        </>
      ) : state === "unsupported" ? (
        <span>This browser can&rsquo;t run the natural voice. NEXUS uses the browser&rsquo;s own voice.</span>
      ) : (
        <>
          <span>The natural voice couldn&rsquo;t start. NEXUS uses the browser&rsquo;s own voice.</span>
          <button type="button" className={styles.linkBtn} onClick={() => (disableNaturalVoice(), enableNaturalVoice())}>
            Try again
          </button>
        </>
      )}
    </div>
  );
}
