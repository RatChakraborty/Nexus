import { PortraitIntro } from "@/components/home/PortraitIntro";
import Image from "next/image";
import Link from "next/link";
import { HeroStage } from "@/components/nexus/HeroStage";
import { Gallery } from "@/components/work/Gallery";
import { UpdateItem } from "@/components/weekly/UpdateItem";
import { experience, films, formatMonth, getProject, profile, projectHref, projects, radio, updates, weekly } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import { GALLERY, VISUALS, kindOf, oneLine } from "@/lib/work/gallery";
import styles from "./home.module.css";

/** Renders the bio with the start-up's name linked to its page. */
function Bio({ text, link }: { text: string; link?: { word: string; href: string } }) {
  if (!link || !text.includes(link.word)) return <>{text}</>;
  const i = text.indexOf(link.word);
  return (
    <>
      {text.slice(0, i)}
      <Link href={link.href}>{link.word}</Link>
      {text.slice(i + link.word.length)}
    </>
  );
}

function Item({ p }: { p: Project }) {
  return (
    <li className={styles.item}>
      <h3>
        <Link href={projectHref(p)}>{p.title}</Link>
      </h3>
      <span className={styles.year}>{p.updated.slice(0, 4)}</span>
      <p>{oneLine(p)}</p>
    </li>
  );
}

const FREQ_MIN = 87.5;
const FREQ_MAX = 108;

export default function Home() {
  const gallery = GALLERY.map((s) => getProject(s)).filter((p): p is Project => Boolean(p));
  const perimeter = getProject("perimeter");
  const github = profile.links.find((l) => l.kind === "github");
  const research = projects.filter((p) => kindOf(p) === "Research");
  const engineering = projects.filter((p) => kindOf(p) !== "Research" && !GALLERY.includes(p.slug) && !p.page);
  const cmu = experience.experience.find((e) => e.id === "cmu-math-research");
  const hackathons = experience.events.filter((e) => e.kind === "hackathon");
  // Only entries added to the Weekly log; hackathons already appear under Experience.
  const latest = updates.filter((u) => weekly.entries.some((e) => e.id === u.id)).slice(0, 3);
  const favourites = films.favorites.map((id) => films.diary.find((f) => f.id === id)).filter((f) => f !== undefined);
  const station = radio.stations[0];

  return (
    <>
      <PortraitIntro />
      <section className={`page ${styles.hero}`} aria-labelledby="hero-title">
        <div className={styles.intro}>
          <h1 id="hero-title" className={styles.bio}>
            {(profile.headline ?? profile.summary).split(/\n\s*\n/).map((para) => (
              // A heading can't hold paragraphs, so each one is a block-level span.
              <span key={para} className={styles.bioPara}>
                <Bio text={para} link={profile.current ? { word: "Perimeter", href: profile.current.href } : undefined} />
              </span>
            ))}
          </h1>
          <p className={styles.actions}>
            <a href="#selected-work" className="btn btn-primary">
              See featured projects
            </a>
            <Link href="/resume">Résumé</Link>
            {github ? (
              <a href={github.href} rel="me noopener">
                GitHub <span aria-hidden>↗</span>
              </a>
            ) : null}
            <Link href="/contact">Contact</Link>
          </p>
        </div>
        <HeroStage name={profile.shortName} />
      </section>

      <section id="selected-work" className={`page ${styles.section}`} aria-labelledby="selected-title">
        <div className={styles.head}>
          <h2 id="selected-title">
            Featured projects
          </h2>
          <p>Six projects, each with a case study that keeps the methods, results and limitations.</p>
          <Link href="/work" className={styles.headLink}>
            All work <span aria-hidden>→</span>
          </Link>
        </div>
        <Gallery projects={gallery} />
      </section>

      {perimeter ? (
        <section className={`page ${styles.bandWrap}`} aria-labelledby="perimeter-title">
          <div className={styles.band}>
            <div>
              <p className={styles.bandKicker}>Now</p>
              <h2 id="perimeter-title">
                Co-founding Perimeter
              </h2>
              <p className={styles.bandText}>{perimeter.summary}</p>
              {profile.current ? <p className={styles.bandNote}>{profile.current.text}</p> : null}
              <p className={styles.bandLinks}>
                <Link href="/perimeter">
                  Inside Perimeter <span aria-hidden>→</span>
                </Link>
                {perimeter.links
                  .filter((l) => l.kind === "deck")
                  .map((l) => (
                    <a key={l.href} href={l.href}>
                      {l.label}
                    </a>
                  ))}
              </p>
            </div>
            {VISUALS.perimeter ? (
              <Link href="/perimeter" className={styles.bandImage} tabIndex={-1} aria-hidden>
                <Image src={VISUALS.perimeter.src} width={VISUALS.perimeter.width} height={VISUALS.perimeter.height} alt="" sizes="(max-width: 860px) 100vw, 640px" />
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className={`page ${styles.section} ${styles.two}`} aria-label="Research and engineering">
        <div>
          <h2>Research</h2>
          <p className={styles.colNote}>Mathematics and machine learning, from convex geometry to evaluation studies.</p>
          <ul className={styles.list}>
            {cmu ? (
              <li className={`${styles.item} ${styles.lead}`}>
                <h3>
                  Convex geometry &amp; machine learning
                </h3>
                <span className={styles.year}>now</span>
                <p>{cmu.highlights[0]}</p>
              </li>
            ) : null}
            {research.map((p) => (
              <Item key={p.slug} p={p} />
            ))}
          </ul>
        </div>
        <div>
          <h2>Engineering</h2>
          <p className={styles.colNote}>Systems, tools and games built end to end.</p>
          <ul className={styles.list}>
            {engineering.map((p) => (
              <Item key={p.slug} p={p} />
            ))}
          </ul>
          <p className={styles.more}>
            <Link href="/work#archive">
              The full archive <span aria-hidden>→</span>
            </Link>
          </p>
        </div>
      </section>

      {latest.length ? (
        <section className={`page ${styles.section}`} aria-labelledby="latest-title">
          <div className={styles.head}>
            <h2 id="latest-title">
              The latest
            </h2>
            <Link href="/weekly" className={styles.headLink}>
              All weekly projects <span aria-hidden>→</span>
            </Link>
          </div>
          <ul className={styles.latest}>
            {latest.map((u) => (
              <UpdateItem key={u.id} u={u} level={3} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className={`page ${styles.section}`} aria-labelledby="experience-title">
        <div className={styles.head}>
          <h2 id="experience-title">Experience</h2>
          <Link href="/resume" className={styles.headLink}>
            Résumé <span aria-hidden>→</span>
          </Link>
        </div>
        <ul className={styles.xp}>
          {experience.experience.map((e) => (
            <li key={e.id}>
              <span className={styles.when}>{e.period}</span>
              <h3>{e.title.replace(/ \(advisor:.*\)$/, "")}</h3>
              <p>{e.href ? <a href={e.href}>{e.organization}</a> : e.organization}</p>
            </li>
          ))}
          {hackathons.map((e) => (
            <li key={e.id}>
              <span className={styles.when}>{formatMonth(e.date)}</span>
              <h3>{e.title}</h3>
              {e.projectSlug && getProject(e.projectSlug) ? (
                <p>
                  Built <Link href={projectHref(getProject(e.projectSlug)!)}>{getProject(e.projectSlug)!.title}</Link>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className={`page ${styles.section}`} aria-labelledby="off-title">
        <div className={styles.head}>
          <h2 id="off-title">
            Off the clock
          </h2>
        </div>
        <div className={styles.off}>
          <Link href="/radio" className={styles.radio}>
            <h3>Radio</h3>
            <p>
              {radio.stations.length} records on the dial, played through Spotify.
            </p>
            <span className={styles.dial} aria-hidden>
              {radio.stations.map((s) => (
                <b key={s.id} style={{ left: `${((Number(s.frequency) - FREQ_MIN) / (FREQ_MAX - FREQ_MIN)) * 100}%` }}>
                  {s.frequency}
                </b>
              ))}
              {station ? <i style={{ left: `${((Number(station.frequency) - FREQ_MIN) / (FREQ_MAX - FREQ_MIN)) * 100}%` }} /> : null}
            </span>
            {station ? <span className={styles.station}>{station.title}</span> : null}
            <span className={styles.tune}>
              Tune in <span aria-hidden>→</span>
            </span>
          </Link>
          <Link href="/screening-room" className={styles.screen}>
            <h3>Screening Room</h3>
            {films.intro ? <p>{films.intro}</p> : null}
            <span className={styles.posters}>
              {favourites.map((f) =>
                f.poster ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote Letterboxd art, already sized
                  <img key={f.id} src={f.poster} alt={`Poster for ${f.title}`} width={600} height={900} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                ) : (
                  <span key={f.id} className={styles.posterText}>
                    {f.title}
                  </span>
                ),
              )}
            </span>
          </Link>
        </div>
      </section>
    </>
  );
}
