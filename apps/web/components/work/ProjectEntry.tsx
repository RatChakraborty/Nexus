import Link from "next/link";
import { ProjectMeta } from "@/components/work/ProjectMeta";
import { projectHref } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import styles from "./ProjectEntry.module.css";

/**
 * The one project format, used on the home page and the work page. Swiss grid: a large index, then the
 * title and the one line to remember, then the evidence in its own column. `detailed` adds the question
 * the project set out to answer and more results.
 */
export function ProjectEntry({ project: p, index, detailed = false, as: Heading = "h3" }: { project: Project; index: number; detailed?: boolean; as?: "h2" | "h3" }) {
  const href = projectHref(p);
  const cta = p.slug === "nexus" ? "How NEXUS works" : p.page ? `Open ${p.title}` : "Read the case study";
  const results = p.results.slice(0, detailed ? 3 : 2);
  return (
    <article className={styles.entry} id={`project-${p.slug}`} data-detailed={detailed || undefined}>
      <p className={styles.index} aria-hidden>
        {String(index).padStart(2, "0")}
      </p>
      <div className={styles.body}>
        <ProjectMeta project={p} showTech={false} />
        <Heading className={styles.title}>
          <Link href={href}>{p.title}</Link>
        </Heading>
        {p.hook ? <p className={styles.hook}>{p.hook}</p> : null}
        <p className={styles.summary}>{p.summary}</p>
        {detailed ? <p className={styles.problem}>{p.problem}</p> : null}
        {p.demo ? (
          <p className={styles.highlight}>
            <span className="tag">{p.demo.provenance === "live" ? "Live demo" : p.demo.provenance}</span> {p.demo.label}
          </p>
        ) : null}
        <p className={styles.tech}>{p.technologies.slice(0, 5).join(" / ")}</p>
        <Link href={href} className={styles.cta}>
          {cta} <span aria-hidden>→</span>
        </Link>
      </div>
      {results.length ? (
        <dl className={styles.results}>
          {results.map((r) => (
            <div key={r.label}>
              <dd>{r.value}</dd>
              <dt>{r.label}</dt>
            </div>
          ))}
        </dl>
      ) : (
        <div className={styles.results} />
      )}
    </article>
  );
}
