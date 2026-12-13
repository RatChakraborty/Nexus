import type { Metadata } from "next";
import Link from "next/link";
import { ProjectMeta, StatusLabel } from "@/components/work/ProjectMeta";
import { archiveProjects, featuredProjects, formatMonth, projectHref } from "@/lib/content/registry";
import styles from "./work.module.css";

export const metadata: Metadata = {
  title: "Work",
  description: "Projects and research: stochastic simulation, agent systems with host-enforced policy, and small-model evaluation.",
  alternates: { canonical: "/work" },
};

export default function WorkIndex() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Work &amp; research</p>
        <h1>Work</h1>
        <p className="lede">
          Each case study says what was built, what it measured, and where it stops. Statuses are literal: completed, experimental, in
          progress.
        </p>
      </header>

      <ol className={styles.featured}>
        {featuredProjects.map((p, i) => (
          <li key={p.slug} className={styles.feature}>
            <span className={styles.num}>{String(i + 1).padStart(2, "0")}</span>
            <div className={styles.featureBody}>
              <h2 className={styles.featureTitle}>
                <Link href={projectHref(p)}>{p.title}</Link>
              </h2>
              <ProjectMeta project={p} />
              <p className={styles.summary}>{p.summary}</p>
            </div>
            <div className={styles.featureAside}>
              {p.results.slice(0, 2).map((r) => (
                <p key={r.label} className={styles.result}>
                  <span className={styles.resultValue}>{r.value}</span>
                  <span>{r.label}</span>
                </p>
              ))}
              {p.demo ? <span className="tag">Live demo</span> : null}
            </div>
          </li>
        ))}
      </ol>

      <h2 className={styles.archiveHead}>Archive &amp; research</h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Project</th>
            <th scope="col">Area</th>
            <th scope="col">Status</th>
            <th scope="col">Updated</th>
          </tr>
        </thead>
        <tbody>
          {archiveProjects.map((p) => (
            <tr key={p.slug}>
              <th scope="row">
                <Link href={projectHref(p)}>{p.title}</Link>
                <span className={styles.rowSummary}>{p.summary}</span>
              </th>
              <td>{p.categories.slice(0, 2).join(", ")}</td>
              <td>
                <StatusLabel project={p} />
              </td>
              <td className="mono">{formatMonth(p.updated)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
