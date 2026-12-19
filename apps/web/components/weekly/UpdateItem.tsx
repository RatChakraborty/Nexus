import Link from "next/link";
import { formatDate, getProject, projectHref, type Update } from "@/lib/content/registry";
import styles from "@/app/page.module.css";
import own from "./Weekly.module.css";

export const KIND_LABEL: Record<Update["kind"], string> = { weekly: "Weekly project", hackathon: "Hackathon", news: "News" };

/** One entry on the Weekly page, or in the home page's Latest list (where titles are h3). */
export function UpdateItem({ u, level = 2 }: { u: Update; level?: 2 | 3 }) {
  const project = u.projectSlug ? getProject(u.projectSlug) : undefined;
  const Title = level === 2 ? "h2" : "h3";
  return (
    <li id={u.id} className={own.item}>
      <p className={styles.entryMeta}>
        <time dateTime={u.date}>{formatDate(u.date)}</time> / {KIND_LABEL[u.kind]}
      </p>
      <Title className={styles.entryTitle}>{u.title}</Title>
      <p className={own.summary}>{u.summary}</p>
      {project || u.links.length ? (
        <p className={own.links}>
          {project ? <Link href={projectHref(project)}>{project.title}</Link> : null}
          {u.links.map((l) =>
            l.href.startsWith("/") ? (
              <Link key={l.href} href={l.href}>
                {l.label}
              </Link>
            ) : (
              <a key={l.href} href={l.href} rel="noopener">
                {l.label} <span aria-hidden>↗</span>
              </a>
            ),
          )}
        </p>
      ) : null}
    </li>
  );
}
