import Link from "next/link";
import { HeroAnchor } from "@/components/nexus/HeroAnchor";
import { TalkButton } from "@/components/nexus/TalkButton";
import { ProjectMeta, StatusLabel } from "@/components/work/ProjectMeta";
import { archiveProjects, featuredProjects, profile, projectHref } from "@/lib/content/registry";
import styles from "./home.module.css";

export default function Home() {
  const [lead, ...rest] = featuredProjects;
  return (
    <>
      <section className={`page ${styles.hero}`} aria-labelledby="hero-title">
        <div className={styles.heroText}>
          <p className="eyebrow">{profile.role}</p>
          <h1 id="hero-title" className={styles.title}>
            {profile.name}
          </h1>
          <p className="lede">{profile.summary}</p>
          {profile.current ? (
            <p className={styles.current}>
              <Link href={profile.current.href}>{profile.current.text}</Link>
            </p>
          ) : null}
          <div className={styles.actions}>
            <Link href="/work" className="btn btn-primary">
              Explore work <span aria-hidden>→</span>
            </Link>
            <TalkButton name={profile.shortName} className="btn">
              <span className={styles.liveDot} aria-hidden /> Talk to NEXUS
            </TalkButton>
          </div>
          <p className={styles.note}>
            NEXUS is a robot guide that can answer questions and open the work it&apos;s describing. Typing works as well as talking, and
            nothing here needs it. <Link href="/resume">Résumé</Link> · <Link href="/contact">Contact</Link>
          </p>
        </div>
        <div className={styles.heroRobot}>
          <HeroAnchor />
        </div>
      </section>

      <section className="page" aria-labelledby="selected-title">
        <div className={styles.sectionHead}>
          <h2 id="selected-title">Selected work</h2>
          <Link href="/work">All projects →</Link>
        </div>

        {lead ? (
          <article className={styles.lead}>
            <p className={styles.index}>01</p>
            <div>
              <ProjectMeta project={lead} />
              <h3 className={styles.leadTitle}>
                <Link href={projectHref(lead)}>{lead.title}</Link>
              </h3>
              <p className={styles.leadSummary}>{lead.summary}</p>
              {lead.demo ? (
                <p className={styles.demoNote}>
                  <span className="tag">{lead.demo.provenance === "live" ? "Live demo" : lead.demo.provenance}</span> {lead.demo.label}: simulate,
                  calibrate and inspect the results in your browser.
                </p>
              ) : null}
              <Link href={projectHref(lead)} className="btn">
                Read the case study
              </Link>
            </div>
          </article>
        ) : null}

        <div className={styles.pair}>
          {rest.map((p, i) => (
            <article key={p.slug} className={styles.card}>
              <p className={styles.index}>{String(i + 2).padStart(2, "0")}</p>
              <ProjectMeta project={p} showTech={false} />
              <h3 className={styles.cardTitle}>
                <Link href={projectHref(p)}>{p.title}</Link>
              </h3>
              <p>{p.summary}</p>
              {p.results[0] ? (
                <p className={styles.figure}>
                  <span className={styles.figureValue}>{p.results[0].value}</span>
                  <span className={styles.figureLabel}>{p.results[0].label}</span>
                </p>
              ) : null}
            </article>
          ))}
        </div>

        <h3 className={styles.archiveTitle}>Also</h3>
        <ul className={styles.archive}>
          {archiveProjects.map((p) => (
            <li key={p.slug}>
              <Link href={projectHref(p)}>{p.title}</Link>
              <span className={styles.archiveSummary}>{p.categories.slice(0, 2).join(", ")}</span>
              <StatusLabel project={p} />
            </li>
          ))}
        </ul>
      </section>

      <section className={`page ${styles.offClock}`} aria-labelledby="off-title">
        <h2 id="off-title" className="visually-hidden">
          Off the clock
        </h2>
        <Link href="/radio" className={styles.room}>
          <span className="eyebrow">Radio</span>
          <span className={styles.roomTitle}>What&apos;s on the stereo</span>
          <span>Curated stations, opened on your terms. Nothing plays by itself.</span>
        </Link>
        <Link href="/screening-room" className={styles.room}>
          <span className="eyebrow">Screening Room</span>
          <span className={styles.roomTitle}>A film diary</span>
          <span>Favourites, recent watches and short notes.</span>
        </Link>
      </section>
    </>
  );
}
