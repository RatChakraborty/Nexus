import type { Metadata } from "next";
import Link from "next/link";
import { archiveProjects, experience, featuredProjects, profile } from "@/lib/content/registry";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Résumé", description: `Résumé summary for ${profile.name}.`, alternates: { canonical: "/resume" } };

export default function Resume() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Résumé</p>
        <h1>{profile.name}</h1>
        <p className="lede">{profile.role}</p>
        <p className={styles.noPrint}>
          {profile.resumePdf ? (
            <a className="btn btn-primary" href={profile.resumePdf} download>
              Download PDF
            </a>
          ) : (
            <span className={styles.pending}>The PDF résumé hasn&apos;t been published yet. This page lists what is public.</span>
          )}
        </p>
      </header>

      <section className={styles.grid} aria-labelledby="r-summary">
        <h2 id="r-summary">Summary</h2>
        <p className="prose">{profile.summary}</p>
      </section>

      <section className={styles.grid} aria-labelledby="r-projects">
        <h2 id="r-projects">Selected projects</h2>
        <ul className={styles.entries}>
          {featuredProjects.map((p) => (
            <li key={p.slug}>
              <p className={styles.entryTitle}>
                <Link href={`/work/${p.slug}`}>{p.title}</Link>
              </p>
              <p className={styles.entryMeta}>{p.technologies.join(" · ")}</p>
              <p>{p.summary}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.grid} aria-labelledby="r-more">
        <h2 id="r-more">More projects</h2>
        <ul className={styles.entries}>
          {archiveProjects.map((p) => (
            <li key={p.slug}>
              <p className={styles.entryTitle}>
                <Link href={`/work/${p.slug}`}>{p.title}</Link>
              </p>
              <p className={styles.entryMeta}>{p.statusNote ?? p.technologies.slice(0, 4).join(" · ")}</p>
            </li>
          ))}
        </ul>
      </section>

      {experience.experience.length ? (
        <section className={styles.grid} aria-labelledby="r-exp">
          <h2 id="r-exp">Experience</h2>
          <ul className={styles.entries}>
            {experience.experience.map((e) => (
              <li key={e.id}>
                <p className={styles.entryTitle}>
                  {e.title}, {e.organization}
                </p>
                <p className={styles.entryMeta}>{e.period}</p>
                <ul>
                  {e.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {experience.education.length ? (
        <section className={styles.grid} aria-labelledby="r-edu">
          <h2 id="r-edu">Education</h2>
          <ul className={styles.entries}>
            {experience.education.map((e) => (
              <li key={e.id}>
                <p className={styles.entryTitle}>{e.institution}</p>
                <p className={styles.entryMeta}>
                  {e.degree} · {e.period}
                </p>
                {e.notes.map((n) => (
                  <p key={n}>{n}</p>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={styles.grid} aria-labelledby="r-skills">
        <h2 id="r-skills">Skills</h2>
        <dl className={styles.skills}>
          {experience.skills.map((s) => (
            <div key={s.group}>
              <dt>{s.group}</dt>
              <dd>{s.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className={styles.noPrint}>
        <Link href="/contact">Get in touch →</Link>
      </p>
    </div>
  );
}
