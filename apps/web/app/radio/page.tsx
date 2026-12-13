import type { Metadata } from "next";
import { Tuner } from "@/components/radio/Tuner";
import { radio } from "@/lib/content/registry";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Radio", description: "A curated listening room.", alternates: { canonical: "/radio" } };

export default function Radio() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Radio</p>
        <h1>On the stereo</h1>
        <p className="lede">{radio.intro && !radio.isExample ? radio.intro : "Records, playlists and the odd track on repeat. Pick a station; nothing plays until you ask."}</p>
      </header>
      {radio.isExample ? <p className="banner-example">Preview with example data. These are not Ratul&apos;s stations. {radio.intro}</p> : null}
      {radio.stations.length ? (
        <Tuner stations={radio.stations} />
      ) : (
        <div className="prose">
          <p className={styles.pending}>Nothing on air yet: the station list is still being curated. Check back soon.</p>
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
