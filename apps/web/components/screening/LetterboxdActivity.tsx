"use client";

import { useEffect, useState } from "react";
import type { FeedEntry } from "@/lib/integrations/letterboxd";
import { Poster, Stars } from "./Poster";
import styles from "./Screening.module.css";

type State = { status: "loading" } | { status: "off" } | { status: "error" } | { status: "fresh" | "stale"; entries: FeedEntry[]; fetchedAt: string };

function shortDate(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** The most recent public diary entries (up to 50) from the Letterboxd RSS feed: ratings only, no review text. */
export function LetterboxdActivity() {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    fetch("/api/films/activity")
      .then((r) => r.json())
      .then((b) => setState(b.status === "disabled" ? { status: "off" } : b.snapshot ? { status: b.status, ...b.snapshot } : { status: "error" }))
      .catch(() => setState({ status: "error" }));
  }, []);
  if (state.status === "off") return null;
  if (state.status === "loading")
    return (
      <section aria-labelledby="lb-recent" aria-busy="true">
        <h2 id="lb-recent">Recently logged</h2>
        <p style={{ color: "var(--ink-soft)" }}>Loading the diary from Letterboxd…</p>
      </section>
    );
  if (state.status === "error") return <p style={{ color: "var(--ink-soft)" }}>Recent Letterboxd activity is unavailable right now.</p>;
  return (
    <section aria-labelledby="lb-recent">
      <h2 id="lb-recent">Recently logged</h2>
      <ol className={styles.logGrid}>
        {state.entries.map((e, i) => (
          <li key={e.url + e.watched}>
            <figure>
              <Poster film={{ title: e.title, year: e.year, director: null, poster: e.poster }} index={i} />
              <figcaption>
                <a href={e.url} rel="noopener">
                  {e.title}
                </a>{" "}
                {e.year ? <span className="mono">{e.year}</span> : null}
                <span className={styles.logMeta}>
                  <Stars rating={e.rating} />
                  {e.liked ? <span aria-label="liked"> ♥</span> : null}
                  {e.rewatch ? <span> · rewatch</span> : null}
                </span>
                {e.watched ? <span className={styles.logMeta}>{shortDate(e.watched)}</span> : null}
              </figcaption>
            </figure>
          </li>
        ))}
      </ol>
      <p style={{ fontSize: "0.82rem", color: "var(--ink-soft)" }}>
        The {state.entries.length} most recent entries from Letterboxd, updated {new Date(state.fetchedAt).toLocaleString()}
        {state.status === "stale" ? " (last good copy; the feed is currently unavailable)" : ""}.
      </p>
    </section>
  );
}
