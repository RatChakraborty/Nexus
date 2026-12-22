import Link from "next/link";
import cv from "@content/cv.json";
import { experience, getProject, profile, projectHref, resumes } from "@/lib/content/registry";
import type { ResumeTrack } from "@/lib/content/schema";
import styles from "@/app/page.module.css";
import own from "./Resume.module.css";

/** One role-specific résumé, rendered from content/resumes.json plus shared education and experience. */
export function ResumeView({ track }: { track: ResumeTrack }) {
  return (
    <div className="page">
      {resumes.tracks.some((t) => t.pdf) ? (
        <nav aria-label="Download a résumé" className={`${own.downloads} ${styles.noPrint}`}>
          <span className={own.downloadsLabel}>Download a résumé (PDF)</span>
          {resumes.tracks.map((t) =>
            t.pdf ? (
              <a key={t.id} href={t.pdf} download className={own.download}>
                {t.label} <span aria-hidden>↓</span>
              </a>
            ) : null,
          )}
        </nav>
      ) : null}
      {/* The longer CV with every project and paper, kept apart from the one-page versions. */}
      <nav aria-label="Download the full CV" className={`${own.downloads} ${own.cv} ${styles.noPrint}`}>
        <span className={own.downloadsLabel}>Full CV, every project and paper (PDF)</span>
        <a href={cv.pdf} download className={own.download}>
          Full CV <span aria-hidden>↓</span>
        </a>
      </nav>
      <header className={styles.head}>
        <p className="eyebrow">Résumé</p>
        <h1>{profile.name}</h1>
        <p className="lede">{profile.role}</p>
        <p className={styles.noPrint}>{resumes.intro}</p>
        <nav aria-label="Résumé versions" className={`${own.tabs} ${styles.noPrint}`}>
          {resumes.tracks.map((t) => (
            <Link key={t.id} href={`/resume/${t.id}`} aria-current={t.id === track.id ? "page" : undefined} className={own.tab}>
              {t.label}
            </Link>
          ))}
        </nav>
        <p className={own.blurb}>
          <span className="visually-hidden">Showing the {track.label} version. </span>
          {track.blurb}
        </p>
      </header>

      {experience.education.length ? (
        <section className={styles.grid} aria-labelledby="r-edu">
          <h2 id="r-edu">Education</h2>
          <ul className={styles.entries}>
            {experience.education.map((e) => (
              <li key={e.id}>
                <p className={styles.entryTitle}>{e.institution}</p>
                <p className={styles.entryMeta}>
                  {e.degree} / {e.period}
                </p>
                {e.notes.map((n) => (
                  <p key={n}>{n}</p>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {experience.experience.length ? (
        <section className={styles.grid} aria-labelledby="r-exp">
          <h2 id="r-exp">Experience</h2>
          <ul className={styles.entries}>
            {experience.experience.map((e) => (
              <li key={e.id}>
                <p className={styles.entryTitle}>
                  {e.title}, {e.href ? <a href={e.href}>{e.organization}</a> : e.organization}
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

      {track.sections.map((section, i) => (
        <section key={section.heading} className={styles.grid} aria-labelledby={`r-s${i}`}>
          <h2 id={`r-s${i}`}>{section.heading}</h2>
          <ul className={styles.entries}>
            {section.entries.map((entry) => {
              const project = entry.projectSlug ? getProject(entry.projectSlug) : undefined;
              return (
                <li key={entry.title}>
                  <p className={styles.entryTitle}>{project ? <Link href={projectHref(project)}>{entry.title}</Link> : entry.title}</p>
                  <p className={styles.entryMeta}>{entry.period}</p>
                  <ul>
                    {entry.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section className={styles.grid} aria-labelledby="r-skills">
        <h2 id="r-skills">Skills</h2>
        <dl className={styles.skills}>
          {track.skills.map((s) => (
            <div key={s.group}>
              <dt>{s.group}</dt>
              <dd>{s.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className={styles.noPrint}>
        <Link href="/work">All projects →</Link> / <Link href="/contact">Get in touch →</Link>
      </p>
    </div>
  );
}
