import type { Film } from "@/lib/content/schema";
import styles from "./Screening.module.css";

const TONES = ["#2b2a26", "#9c4a32", "#3f6b77", "#5e5d55", "#6b4f2a"];

/** Typographic poster: no third-party artwork needed. */
export function Poster({ film, index }: { film: Film; index: number }) {
  return (
    <div className={styles.poster} style={{ background: TONES[index % TONES.length] }} aria-hidden>
      <span className={styles.posterYear}>{film.year}</span>
      <span className={styles.posterTitle}>{film.title}</span>
      {film.director ? <span className={styles.posterDir}>{film.director}</span> : null}
    </div>
  );
}

export function Stars({ rating }: { rating: number | null }) {
  if (rating === null) return null;
  const full = Math.floor(rating);
  const half = rating % 1 !== 0;
  return (
    <span className={styles.stars} aria-label={`${rating} out of 5`}>
      <span aria-hidden>
        {"★".repeat(full)}
        {half ? "½" : ""}
      </span>
    </span>
  );
}
