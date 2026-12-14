import type { Metadata } from "next";
import { LetterboxdActivity } from "@/components/screening/LetterboxdActivity";
import { Poster, Stars } from "@/components/screening/Poster";
import styles from "@/components/screening/Screening.module.css";
import { films } from "@/lib/content/registry";
import page from "../page.module.css";

export const metadata: Metadata = { title: "Screening Room", description: "A film diary: four favourites and everything logged lately on Letterboxd.", alternates: { canonical: "/screening-room" } };

function longDate(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export default function ScreeningRoom() {
  const byId = new Map(films.diary.map((f) => [f.id, f]));
  const now = films.nowScreening ? byId.get(films.nowScreening) : undefined;
  const favorites = films.favorites.map((id) => byId.get(id)!).filter(Boolean);
  const diary = [...films.diary].filter((f) => f.watched).sort((a, b) => (b.watched ?? "").localeCompare(a.watched ?? ""));
  const profileUrl = films.letterboxdUsername ? `https://letterboxd.com/${films.letterboxdUsername}/` : null;

  return (
    <div className="page">
      <header className={page.head}>
        <p className="eyebrow">Screening Room</p>
        <h1>A film diary</h1>
        <p className="lede">{films.intro && !films.isExample ? films.intro : "What's been on the screen lately, and what keeps coming back."}</p>
        {profileUrl ? (
          <p>
            <a href={profileUrl} rel="me noopener">
              Letterboxd profile ↗
            </a>
          </p>
        ) : null}
      </header>
      {films.isExample ? <p className="banner-example">Preview with example data. These are not Ratul&apos;s films. {films.intro}</p> : null}

      {films.diary.length === 0 ? (
        <p className={page.pending}>The projector is warming up: the diary hasn&apos;t been published yet.</p>
      ) : (
        <>
          {now ? (
            <section className={styles.marquee} aria-labelledby="now-screening">
              <Poster film={now} index={0} />
              <div>
                <p className="eyebrow">Now screening</p>
                <h2 id="now-screening">
                  {now.title} <span style={{ fontSize: "0.5em" }}>({now.year})</span>
                </h2>
                {now.director ? <p>Directed by {now.director}</p> : null}
                {now.note ? <p style={{ fontFamily: "var(--font-display)", fontSize: "var(--step-1)" }}>{now.note}</p> : null}
                {now.letterboxdUrl ? (
                  <a href={now.letterboxdUrl} rel="noopener">
                    On Letterboxd ↗
                  </a>
                ) : null}
              </div>
            </section>
          ) : null}

          {favorites.length ? (
            <section aria-labelledby="favorites">
              <h2 id="favorites">Favourites</h2>
              <ol className={styles.row}>
                {favorites.map((f, i) => (
                  <li key={f.id}>
                    <figure>
                      <Poster film={f} index={i + 1} />
                      <figcaption>
                        <span className={styles.rank} aria-hidden>
                          No. {i + 1}
                        </span>
                        {f.letterboxdUrl ? <a href={f.letterboxdUrl}>{f.title}</a> : f.title} ({f.year}) <Stars rating={f.rating} />
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {diary.length ? (
            <section aria-labelledby="diary">
              <h2 id="diary">Diary</h2>
              <table className={styles.diary}>
                <thead>
                  <tr>
                    <th scope="col">Film</th>
                    <th scope="col" className={styles.hideSm}>
                      Director
                    </th>
                    <th scope="col">Rating</th>
                    <th scope="col" className={styles.hideSm}>
                      Watched
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {diary.map((f) => (
                    <tr key={f.id}>
                      <th scope="row">
                        {f.letterboxdUrl ? <a href={f.letterboxdUrl}>{f.title}</a> : f.title} <span className="mono">{f.year}</span>
                        {f.note ? <span className={styles.diaryNote}>{f.note}</span> : null}
                      </th>
                      <td className={styles.hideSm}>{f.director ?? "—"}</td>
                      <td>
                        <Stars rating={f.rating} />
                      </td>
                      <td className={`mono ${styles.hideSm}`}>{f.watched ? longDate(f.watched) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}

          {films.collections.map((c) => (
            <section key={c.id} aria-labelledby={`col-${c.id}`}>
              <h2 id={`col-${c.id}`}>{c.title}</h2>
              {c.note ? <p>{c.note}</p> : null}
              <ul className={styles.row}>
                {c.filmIds.map((id, i) => {
                  const f = byId.get(id)!;
                  return (
                    <li key={id}>
                      <figure>
                        <Poster film={f} index={i + 2} />
                        <figcaption>{f.title}</figcaption>
                      </figure>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}
      <LetterboxdActivity />
    </div>
  );
}
