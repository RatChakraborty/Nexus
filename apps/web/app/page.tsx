import Link from "next/link";
import { HeroAnchor } from "@/components/nexus/HeroAnchor";
import { TalkButton } from "@/components/nexus/TalkButton";
import { ProjectEntry } from "@/components/work/ProjectEntry";
import { featuredProjects, profile } from "@/lib/content/registry";
import styles from "./home.module.css";

export default function Home() {
  return (
    <>
      <section className={`page ${styles.hero}`} aria-labelledby="hero-title">
        <div className={styles.heroText}>
          <p className="eyebrow">{profile.role}</p>
          <h1 id="hero-title" className={styles.title}>
            {profile.name}
          </h1>
          <p className="lede">{profile.summary}</p>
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
      </section>

      <section className="page" aria-labelledby="selected-title">
        <h2 id="selected-title" className={styles.sectionTitle}>
          Selected work
        </h2>
        {featuredProjects.map((p, i) => (
          <ProjectEntry key={p.slug} project={p} index={i + 1} />
        ))}
        <Link href="/work" className={styles.more}>
          <span className="eyebrow">Everything else</span>
          <span className={styles.moreTitle}>All work, archive &amp; research →</span>
          <span>Every project in the same format, with what it measured and where it stops.</span>
        </Link>
      </section>
    </>
  );
}
