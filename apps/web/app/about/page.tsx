import type { Metadata } from "next";
import Link from "next/link";
import { bioParagraphs, experience, formatMonth, getProject, profile, profileDescription, projectHref } from "@/lib/content/registry";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "About", description: profileDescription, alternates: { canonical: "/about" } };

export default function About() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">About</p>
        <h1>{profile.name}</h1>
        {bioParagraphs.map((para) => (
          <p key={para} className={`lede ${styles.wide}`}>
            {para}
          </p>
        ))}
        {profile.current ? (
          <p>
            <Link href={profile.current.href}>{profile.current.text}</Link>
          </p>
        ) : null}
      </header>

      <section className={styles.grid} aria-labelledby="interests">
        <h2 id="interests">Interests</h2>
        <p className="prose">{profile.interests.join(" · ")}</p>
      </section>

      <section className={styles.grid} aria-labelledby="experience-title" id="experience">
        <h2 id="experience-title">Experience</h2>
        <div>
          {experience.experience.length ? (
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
          ) : (
            <p className={styles.pending}>Work history will appear here once the résumé is published.</p>
          )}
          <ul className={styles.entries} aria-label="Hackathons, papers and events">
            {experience.events.map((e) => {
              const p = e.projectSlug ? getProject(e.projectSlug) : undefined;
              return (
                <li key={e.id}>
                  <p className={styles.entryTitle}>{e.title}</p>
                  <p className={styles.entryMeta}>
                    {formatMonth(e.date)} · {e.kind}
                  </p>
                  <p>
                    {e.summary} {p ? <Link href={projectHref(p)}>Read about {p.title} →</Link> : null}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className={styles.grid} aria-labelledby="education">
        <h2 id="education">Education</h2>
        {experience.education.length ? (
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
        ) : (
          <p className={styles.pending}>To be added from the approved résumé.</p>
        )}
      </section>

      <section className={styles.grid} aria-labelledby="skills">
        <h2 id="skills">Skills</h2>
        <dl className={styles.skills}>
          {experience.skills.map((s) => (
            <div key={s.group}>
              <dt>{s.group}</dt>
              <dd>{s.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
