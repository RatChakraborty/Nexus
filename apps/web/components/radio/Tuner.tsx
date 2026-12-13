"use client";

import { useRef, useState } from "react";
import type { Station } from "@/lib/content/schema";
import { spotifyEmbedHeight, spotifyEmbedUrl } from "@/lib/integrations/spotify";
import styles from "./Tuner.module.css";

export function Tuner({ stations }: { stations: Station[] }) {
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const station = stations[index];
  const freqs = stations.map((s) => Number(s.frequency));
  const lo = Math.min(87.5, ...freqs);
  const hi = Math.max(108, ...freqs);
  const pos = (f: number) => ((f - lo) / (hi - lo)) * 100;

  const move = (next: number) => {
    const i = (next + stations.length) % stations.length;
    setIndex(i);
    refs.current[i]?.focus();
  };

  const embed = spotifyEmbedUrl(station.spotifyUrl);

  return (
    <div className={styles.radio}>
      <div className={styles.face}>
        <div className={styles.display} aria-live="polite">
          <span className={styles.freq}>{station.frequency}</span>
          <span className={styles.unit}>MHz</span>
          <span className={styles.stationTitle}>{station.title}</span>
          <span className={styles.kind}>{station.kind}</span>
        </div>

        <div className={styles.dial}>
          <div className={styles.scale} aria-hidden>
            {Array.from({ length: 21 }, (_, i) => (
              <span key={i} style={{ left: `${(i / 20) * 100}%` }} data-major={i % 5 === 0} />
            ))}
          </div>
          <div className={styles.needle} style={{ left: `${pos(Number(station.frequency))}%` }} aria-hidden />
          <div role="radiogroup" aria-label="Stations" className={styles.presets}>
            {stations.map((s, i) => (
              <button
                key={s.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={i === index}
                tabIndex={i === index ? 0 : -1}
                className={styles.preset}
                style={{ left: `${pos(Number(s.frequency))}%` }}
                onClick={() => setIndex(i)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                    e.preventDefault();
                    move(i + 1);
                  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                    e.preventDefault();
                    move(i - 1);
                  }
                }}
              >
                <span className="visually-hidden">
                  {s.title}, {s.frequency}
                </span>
                <span aria-hidden>{s.frequency}</span>
              </button>
            ))}
          </div>
        </div>
        <div className={styles.knobs} aria-hidden>
          <span />
          <span />
        </div>
      </div>

      <div className={styles.liner}>
        {station.note ? <p className={styles.note}>{station.note}</p> : null}
        {embed ? (
          loaded[station.id] ? (
            <iframe
              key={station.id}
              title={`Spotify player: ${station.title}`}
              src={embed}
              width="100%"
              height={spotifyEmbedHeight(station.kind)}
              loading="lazy"
              allow="encrypted-media; clipboard-write; fullscreen; picture-in-picture"
              className={styles.embed}
            />
          ) : (
            <button type="button" className="btn" onClick={() => setLoaded((l) => ({ ...l, [station.id]: true }))}>
              Load the Spotify player
            </button>
          )
        ) : null}
        <p className={styles.small}>
          {station.spotifyUrl ? (
            <a href={station.spotifyUrl} rel="noopener">
              Open in Spotify ↗
            </a>
          ) : (
            "Link coming soon."
          )}{" "}
          The player is Spotify&apos;s own; nothing starts until you press play, and full playback depends on your Spotify account.
        </p>
      </div>
    </div>
  );
}
