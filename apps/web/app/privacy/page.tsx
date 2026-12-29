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
          Typed or spoken questions are sent to this site&apos;s server, which answers from the site&apos;s own approved content. They are not
          sent to any AI company. If you turn on the on-device model, it runs entirely in your browser. The site does not store conversations
          or log their contents.
        </p>
        <p>
          Voice input uses your browser&apos;s built-in speech recognition. In some browsers (for example Chrome) that audio is processed by
          the browser vendor&apos;s speech service. The microphone is only requested when you press the microphone button, and it is released
          when you turn voice off or end the session. Spoken replies use your device&apos;s speech synthesis, unless you turn on the natural voice (below).
        </p>
        <h2>The on-device model</h2>
        <p>
          NEXUS can optionally run a small language model (SmolLM2 360M Instruct, trained on rewordings of this site&apos;s public content) inside your browser. It only starts if you turn it on. Your
          browser then downloads the model files (about 240 MB) directly from Hugging Face, so Hugging Face sees that request and your network
          address. The files stay in your browser&apos;s cache until you clear it. While it is on, your questions are answered entirely in your
          browser and are not sent to this site&apos;s server. Turning it on is remembered in local storage so it reloads the next time you open
          NEXUS; turning it off forgets that choice.
        </p>
        <h2>The natural voice</h2>
        <p>
          NEXUS can optionally speak with a natural voice generated inside your browser: Kokoro-82M on devices with WebGPU (about
          330 MB), or Piper with the LibriTTS-R voice otherwise (about 100 MB). It only starts if you turn it on. Your browser then
          downloads the voice model directly from Hugging Face, so Hugging Face sees that request and your network address. The reply
          text is turned into speech on your device and is not sent anywhere. Like the on-device model, the choice is remembered in
          local storage until you turn it off.
        </p>
        <h2>Demos</h2>
        <p>Simulation parameters you submit are sent to a separate computation service and are not stored.</p>
        <h2>Embeds</h2>
        <p>
          Music players on the Radio page are official Spotify embeds and only load when you choose to open them. Spotify&apos;s own privacy
          policy applies to them.
        </p>
        <p>
          Film posters on the home page and in the Screening Room are loaded from Letterboxd&apos;s image server (a.ltrbxd.com), which sees that request and your
          network address. The diary itself is fetched by this site&apos;s server from Letterboxd&apos;s public feed, not by your browser.
        </p>
        {process.env.NEXT_PUBLIC_ADOBE_FONTS_KIT ? (
          <p>
            The typeface, Supria Sans, is served by Adobe Fonts (use.typekit.net), which sees that request and your network address. Adobe
            Fonts does not set cookies; its own privacy policy applies.
          </p>
        ) : null}
        <h2>Local storage</h2>
        <p>
          The site remembers, in your browser&apos;s local storage, that you have seen NEXUS wake up, whether you turned on the on-device model or
          the natural voice, and whether you said not now to the on-device model. Session storage, which the browser clears when you close the
          tab, records that the portrait introduction has played. Nothing else.
        </p>
        <h2>Abuse limits</h2>
        <p>To keep costs bounded, the server counts requests per network address, over a minute and over an hour. These counters are kept in memory only.</p>
      </div>
    </div>
  );
}
