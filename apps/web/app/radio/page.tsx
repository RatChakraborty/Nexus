import type { Metadata } from "next";
import { Tuner } from "@/components/radio/Tuner";
import { radio } from "@/lib/content/registry";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Radio", description: "Albums and soundtracks I keep coming back to, with Spotify links.", alternates: { canonical: "/radio" } };

export default function Radio() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Radio</p>
        <h1>On the stereo</h1>
        <p className="lede">{radio.intro && !radio.isExample ? radio.intro : "What\u2019s on the stereo. Pick a station; nothing plays until you ask."}</p>
      </header>
      {radio.isExample ? <p className="banner-example">Preview with example data. These are not my stations. {radio.intro}</p> : null}
      {radio.stations.length ? (
        <Tuner stations={radio.stations} />
      ) : (
        <div className="prose">
          <p className={styles.pending}>Nothing on air yet: the station list isn\u2019t ready yet.</p>
        </div>
      )}
      {radio.spotifyProfile ? (
        <p style={{ marginTop: "2rem" }}>
          <a href={radio.spotifyProfile} rel="me noopener">
            Spotify profile ↗
          </a>
        </p>
      ) : null}
    </div>
  );
}
