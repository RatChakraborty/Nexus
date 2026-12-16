import type { Metadata } from "next";
import { ProjectEntry } from "@/components/work/ProjectEntry";
import { archiveProjects, featuredProjects } from "@/lib/content/registry";
import styles from "./work.module.css";

export const metadata: Metadata = {
  title: "Work",
  description: "Projects and research: stochastic simulation, agent systems with host-enforced policy, on-device language models and small-model evaluation.",
  alternates: { canonical: "/work" },
};

export default function WorkIndex() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Work &amp; research</p>
        <h1>Work</h1>
        <p className="lede">
          Each project says what was built, what it measured, and where it stops. Statuses are literal: completed, experimental, in progress.
        </p>
      </header>

      <section aria-labelledby="selected-title">
        <h2 id="selected-title" className={styles.sectionTitle}>
          Selected work
        </h2>
        {featuredProjects.map((p, i) => (
          <ProjectEntry key={p.slug} project={p} index={i + 1} />
        ))}
      </section>

      <section aria-labelledby="archive-title" className={styles.archive}>
        <div className={styles.archiveHead}>
          <h2 id="archive-title" className={styles.sectionTitle}>
            Archive &amp; research
          </h2>
          <p>
            {archiveProjects.length} more projects: research, experiments and earlier builds, each with the question it set out to answer.
          </p>
        </div>
        {archiveProjects.map((p, i) => (
          <ProjectEntry key={p.slug} project={p} index={featuredProjects.length + i + 1} detailed />
        ))}
      </section>
    </div>
  );
}
