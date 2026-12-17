"use client";

import Link from "next/link";
import { useState } from "react";
import { projectHref } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import { KINDS, inKind, kindOf, oneLine, type Kind } from "@/lib/work/gallery";
import { Gallery } from "./Gallery";
import styles from "./WorkBrowser.module.css";

export function WorkBrowser({ featured, archive }: { featured: Project[]; archive: Project[] }) {
  const [kind, setKind] = useState<Kind | "All">("All");
  const show = (p: Project) => kind === "All" || inKind(p, kind);
  const f = featured.filter(show);
  const a = archive.filter(show);

  return (
    <>
      <div className={styles.filters} role="group" aria-label="Filter projects">
        {(["All", ...KINDS] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
            {k}
          </button>
        ))}
      </div>
      <p className="visually-hidden" role="status">
        {kind === "All" ? "Showing all projects" : `Showing ${f.length + a.length} ${kind} projects`}
      </p>

      {f.length ? <Gallery projects={f} uniform={kind !== "All"} /> : null}

      <section id="archive" className={styles.archive} aria-labelledby="archive-title">
        <h2 id="archive-title">
          The <em>archive</em>
        </h2>
        <p className={styles.note}>Everything else, from research papers to games.</p>
        {a.length ? (
          <ul className={styles.table}>
            {a.map((p) => (
              <li key={p.slug} className={styles.row}>
                <h3>
                  <Link href={projectHref(p)}>{p.title}</Link>
                </h3>
                <p>{oneLine(p)}</p>
                <span className={styles.kind}>{kindOf(p)}</span>
                <span className={styles.year}>{p.updated.slice(0, 4)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.note}>Nothing else under {kind}.</p>
        )}
      </section>
    </>
  );
}
