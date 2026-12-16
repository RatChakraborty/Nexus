import Link from "next/link";
import { ProjectMeta } from "@/components/work/ProjectMeta";
import { projectHref } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import styles from "./ProjectEntry.module.css";

/**
 * The one project format used on the home page and the work page: number, status line, title, summary,
 * one highlight, and (when detailed) the question it answers and its headline results.
 */
export function ProjectEntry({ project: p, index, detailed = false, as: Heading = "h3" }: { project: Project; index: number; detailed?: boolean; as?: "h2" | "h3" }) {
  const href = projectHref(p);
  const cta = p.slug === "nexus" ? "How NEXUS works" : p.page ? `Open ${p.title}` : "Read the case study";
  return (
    <article className={styles.entry} data-detailed={detailed || undefined}>
      <p className={styles.index}>{String(index).padStart(2, "0")}</p>
      <div className={styles.body}>
        <ProjectMeta project={p} />
        <Heading className={styles.title}>
          <Link href={href}>{p.title}</Link>
        </Heading>
        <p className={styles.summary}>{p.summary}</p>
        {p.demo ? (
          <p className={styles.highlight}>
            <span className="tag">{p.demo.provenance === "live" ? "Live demo" : p.demo.provenance}</span> {p.demo.label}: simulate, calibrate and
            inspect the results in your browser.
          </p>
        ) : null}
        {detailed ? <p className={styles.problem}>{p.problem}</p> : null}
        {p.results.length ? (
          <dl className={styles.results}>
            {p.results.slice(0, detailed ? 3 : 2).map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <Link href={href} className="btn">
          {cta}
        </Link>
      </div>
    </article>
  );
}
