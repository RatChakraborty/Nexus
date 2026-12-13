import type { Metadata } from "next";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Privacy", description: "What this website collects and which services it uses.", alternates: { canonical: "/privacy" } };

export default function Privacy() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Privacy</p>
        <h1>Privacy</h1>
        <p className="lede">Short version: no accounts, no tracking cookies, no stored conversations.</p>
      </header>
      <div className="prose">
        <h2>Talking to NEXUS</h2>
        <p>
          Typed or spoken questions are sent to this site&apos;s server to produce a reply. When a language model is configured, the question,
          the recent conversation and the page you are on are forwarded to that model provider (currently Anthropic) to generate the answer. The
          site does not store conversations or log their contents.
        </p>
        <p>
          Voice input uses your browser&apos;s built-in speech recognition. In some browsers (for example Chrome) that audio is processed by
          the browser vendor&apos;s speech service. The microphone is only requested when you press the microphone button, and it is released
          when you turn voice off or end the session. Spoken replies use your device&apos;s speech synthesis.
        </p>
        <h2>Demos</h2>
        <p>Simulation parameters you submit are sent to a separate computation service and are not stored.</p>
        <h2>Embeds</h2>
        <p>
          Music players on the Radio page are official Spotify embeds and only load when you choose to open them. Spotify&apos;s own privacy
          policy applies to them.
        </p>
        <h2>Local storage</h2>
        <p>The site remembers that you have seen the introduction, in your browser&apos;s local storage. Nothing else.</p>
        <h2>Abuse limits</h2>
        <p>To keep costs bounded, the server counts requests per network address for a few minutes. These counters are kept in memory only.</p>
      </div>
    </div>
  );
}
