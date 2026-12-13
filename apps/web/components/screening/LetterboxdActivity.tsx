"use client";

import { useEffect, useState } from "react";
import type { FeedEntry } from "@/lib/integrations/letterboxd";

type State = { status: "loading" } | { status: "off" } | { status: "error" } | { status: "fresh" | "stale"; entries: FeedEntry[]; fetchedAt: string };

/** Recent public diary entries from Letterboxd, when the optional sync is enabled. */
export function LetterboxdActivity() {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    fetch("/api/films/activity")
      .then((r) => r.json())
      .then((b) => setState(b.status === "disabled" ? { status: "off" } : b.snapshot ? { status: b.status, ...b.snapshot } : { status: "error" }))
      .catch(() => setState({ status: "error" }));
  }, []);
  if (state.status === "off" || state.status === "loading") return null;
  if (state.status === "error") return <p style={{ color: "var(--ink-soft)" }}>Recent Letterboxd activity is unavailable right now.</p>;
  return (
    <section aria-labelledby="lb-recent">
      <h2 id="lb-recent">Recently logged</h2>
      <ul>
        {state.entries.slice(0, 8).map((e) => (
          <li key={e.url + e.watched}>
            <a href={e.url} rel="noopener">
              {e.title}
            </a>{" "}
            {e.year ? `(${e.year})` : null} {e.rating ? `· ${e.rating}/5` : null} {e.watched ? `· ${e.watched}` : null}
          </li>
        ))}
      </ul>
      <p style={{ fontSize: "0.82rem", color: "var(--ink-soft)" }}>
        From Letterboxd, updated {new Date(state.fetchedAt).toLocaleString()}
        {state.status === "stale" ? " (last good copy; the feed is currently unavailable)" : ""}.
      </p>
    </section>
  );
}
