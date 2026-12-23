import type { Metadata } from "next";
import { WorkBrowser } from "@/components/work/WorkBrowser";
import { experience, getProject, projects } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import { GALLERY } from "@/lib/work/gallery";
import styles from "./work.module.css";

export const metadata: Metadata = {
  title: "Work",
  description: "Projects and research: stochastic simulation, agent systems with host-enforced policy, on-device language models and small-model evaluation.",
  alternates: { canonical: "/work" },
};

export default function WorkIndex() {
  const featured = GALLERY.map((s) => getProject(s)).filter((p): p is Project => Boolean(p));
  const archive = projects.filter((p) => !GALLERY.includes(p.slug));
  // Paid and research roles, newest first; the start-up has its own page.
  const roles = ["netramind", "cmu-math-research"].map((id) => experience.experience.find((e) => e.id === id)).filter((e) => e !== undefined);
  return (
    <div className="page">
      <header className={styles.head}>
        <h1>Work</h1>
      </header>
      <section className={styles.roles} aria-labelledby="roles-title">
        <h2 id="roles-title">Professional experience</h2>
        <ul>
          {roles.map((e) => (
            <li key={e.id}>
              <div className={styles.roleHead}>
                <h3>
                  {e.title.replace(/ \(advisor:.*\)$/i, "")}, {e.href ? <a href={e.href}>{e.organization}</a> : e.organization}
                </h3>
                <span className={styles.rolePeriod}>{e.period}</span>
              </div>
              {/\(advisor:/i.test(e.title) ? <p className={styles.roleNote}>Advisor: {e.title.match(/\(advisor: ([^)]+)\)/i)?.[1]}</p> : null}
              <ul>
                {e.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
      <section className={styles.selected} aria-labelledby="selected-title">
        <h2 id="selected-title">Featured projects</h2>
        <WorkBrowser featured={featured} archive={archive} />
      </section>
    </div>
  );
}
