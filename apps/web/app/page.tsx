import Link from "next/link";
import { HeroAnchor } from "@/components/nexus/HeroAnchor";
import { TalkButton } from "@/components/nexus/TalkButton";
import { ProjectEntry } from "@/components/work/ProjectEntry";
import { archiveProjects, featuredProjects, profile } from "@/lib/content/registry";
import styles from "./home.module.css";

export default function Home() {
  // The headline already says what the rest of the summary does; the hero keeps the first sentence.
  const intro = profile.headline ? (profile.summary.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? profile.summary) : profile.summary;
  return (
    <>
      <section className={`page ${styles.hero}`} aria-labelledby="hero-title">
        <p className={`eyebrow ${styles.role}`}>{profile.role}</p>
        <h1 id="hero-title" className={styles.title}>
          {profile.name}
        </h1>
        <div className={styles.heroGrid}>
          <div className={styles.statement}>
            {profile.headline ? <p className={styles.headline}>{profile.headline}</p> : null}
            <p className={styles.summary}>{intro}</p>
            {profile.current ? (
              <p className={styles.now}>
                <span className={styles.nowLabel}>Now</span> <Link href={profile.current.href}>{profile.current.text}</Link>
              </p>
            ) : null}
            <div className={styles.actions}>
              <Link href="/work" className="btn btn-primary">
                See the work <span aria-hidden>→</span>
              </Link>
              <TalkButton name={profile.shortName} className="btn">
                <span className={styles.liveDot} aria-hidden /> Talk to NEXUS
              </TalkButton>
            </div>
          </div>
          <div className={styles.heroRobot}>
            <HeroAnchor />
          </div>
        </div>

        <nav className={styles.remember} aria-label="Selected work at a glance">
          <p className={`eyebrow ${styles.rememberLabel}`}>Three things to remember</p>
          <ol>
            {featuredProjects.map((p, i) => (
              <li key={p.slug}>
                <a href={`#project-${p.slug}`}>
                  <span className={styles.rememberNum}>{String(i + 1).padStart(2, "0")}</span>
                  <span className={styles.rememberTitle}>{p.title}</span>
                  <span className={styles.rememberHook}>{p.hook ?? p.summary}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </section>

      <section className="page" aria-labelledby="selected-title">
        <h2 id="selected-title" className={styles.sectionTitle}>
          Selected work
        </h2>
        {featuredProjects.map((p, i) => (
          <ProjectEntry key={p.slug} project={p} index={i + 1} />
        ))}
        <Link href="/work" className={styles.more}>
          <span className={styles.moreTitle}>All work, archive &amp; research</span>
          <span className={styles.moreCount}>{archiveProjects.length} more projects, in the same format →</span>
        </Link>
      </section>
    </>
  );
}
