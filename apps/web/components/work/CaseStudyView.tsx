import Link from "next/link";
import type { ReactNode } from "react";
import { StochasticDemo } from "@/components/demos/StochasticDemo";
import { FlowDiagram } from "@/components/work/FlowDiagram";
import { ProjectMeta } from "@/components/work/ProjectMeta";
import { SectionHighlighter } from "@/components/work/SectionHighlighter";
import { TalkButton } from "@/components/nexus/TalkButton";
import { profile, projectHref, workProjects } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import styles from "./CaseStudy.module.css";

function repoHref(project: { links: { kind: string; href: string }[]; linkSources?: boolean }, path: string) {
  // Only a bare file path can be linked; notes such as "My résumé (Dec 2026)" stay as text.
  if (project.linkSources === false || /\s/.test(path.trim())) return null;
  const repo = project.links.find((l) => l.kind === "repository")?.href;
  if (!repo || !repo.startsWith("https://github.com/")) return null;
  return `${repo.replace(/\/$/, "")}/blob/HEAD/${path.replace(/^\//, "")}`.replace(/\/blob\/HEAD\/(.*)\/$/, "/tree/HEAD/$1");
}

/**
 * The full case-study layout. A project with its own page (NEXUS) passes extra sections, which are placed
 * after the engineering decisions and listed in the table of contents.
 */
export function CaseStudyView({
  project: p,
  extra,
  extraToc = [],
  crumb = { href: "/work", label: "Work" },
}: {
  project: Project;
  extra?: ReactNode;
  extraToc?: (readonly [string, string])[];
  crumb?: { href: string; label: string };
}) {
  const index = workProjects.findIndex((x) => x.slug === p.slug);
  const next = workProjects[(index + 1) % workProjects.length] ?? workProjects[0];

  const toc = [
    ["overview", "Overview"],
    ["problem", "Problem"],
    ["approach", "Approach"],
    ...(p.architecture ? [["architecture", "Architecture"]] : []),
    ...(p.decisions.length ? [["decisions", "Decisions"]] : []),
    ...extraToc,
    ...(p.demo ? [["demo", "Live demo"]] : []),
    ...(p.results.length ? [["results", "Results"]] : []),
    ["limitations", "Limitations"],
    ["evidence", "Evidence"],
  ] as const;

  return (
    <article className="page">
      <SectionHighlighter />
      <header id="overview" className={styles.header}>
        <p className="eyebrow">
          <Link href={crumb.href}>{crumb.label}</Link> / {p.title}
        </p>
        <h1 className={styles.title}>{p.title}</h1>
        <p className={styles.summary}>{p.summary}</p>
        <ProjectMeta project={p} showTech={false} showCategories />
        <ul className={styles.links}>
          {p.links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="btn" rel="noopener">
                {l.label} <span aria-hidden>↗</span>
              </a>
            </li>
          ))}
          {p.demo ? (
            <li>
              <a href="#demo" className="btn btn-primary">
                {p.demo.label}
              </a>
            </li>
          ) : null}
        </ul>
      </header>

      <div className={styles.layout}>
        <nav className={styles.toc} aria-label="On this page">
          <ol>
            {toc.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`}>{label}</a>
              </li>
            ))}
          </ol>
          <TalkButton name={profile.shortName} className={styles.ask}>
            Ask NEXUS about this →
          </TalkButton>
        </nav>

        <div className={styles.body}>
          <dl className={styles.facts}>
            <div>
              <dt>Stack</dt>
              <dd>{p.technologies.join(", ")}</dd>
            </div>
            {p.contribution ? (
              <div>
                <dt>Role</dt>
                <dd>{p.contribution}</dd>
              </div>
            ) : null}
            {p.collaborators.length ? (
              <div>
                <dt>With</dt>
                <dd>{p.collaborators.join(", ")}</dd>
              </div>
            ) : null}
          </dl>

          <section id="problem" className={styles.section}>
            <h2>The problem</h2>
            <p className={styles.problem}>{p.problem}</p>
          </section>

          <section id="approach" className={styles.section}>
            <h2>Approach</h2>
            <ul className={styles.list}>
              {p.approach.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </section>

          {p.architecture ? (
            <section id="architecture" className={styles.section}>
              <h2>{p.architecture.flow ? <>Architecture &amp; data flow</> : "Architecture"}</h2>
              <p>{p.architecture.text}</p>
              {p.architecture.flow ? <FlowDiagram steps={p.architecture.flow} label={`${p.title}: stages in order${p.links.some((l) => l.kind === "repository") ? ", as documented in the repository" : ""}.`} /> : null}
            </section>
          ) : null}

          {p.decisions.length ? (
            <section id="decisions" className={styles.section}>
              <h2>Engineering decisions</h2>
              <div className={styles.decisions}>
                {p.decisions.map((d) => (
                  <div key={d.title}>
                    <h3>{d.title}</h3>
                    <p>{d.body}</p>
                  </div>
                ))}
              </div>
              {p.challenges.length ? (
                <>
                  <h3 className={styles.subhead}>Hard parts</h3>
                  <ul className={styles.list}>
                    {p.challenges.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </>
              ) : null}
            </section>
          ) : null}

          {extra}

          {p.demo?.id === "stochastic-simulation" ? (
            <section id="demo" className={styles.section}>
              <h2>Live demo</h2>
              <StochasticDemo repoHref={repoHref(p, "stochastic_inference_engine/dynamics/sdes.py")} />
            </section>
          ) : null}

          {p.results.length ? (
            <section id="results" className={styles.section}>
              <h2>Results</h2>
              <div className={styles.results}>
                {p.results.map((r) => {
                  const href = repoHref(p, r.source);
                  return (
                    <figure key={r.label} className={styles.result}>
                      <p className={styles.resultValue}>{r.value}</p>
                      <figcaption>
                        <strong>{r.label}.</strong> {r.context}{" "}
                        {href ? (
                          <a href={href} rel="noopener">
                            Source
                          </a>
                        ) : (
                          <span className="mono">{r.source}</span>
                        )}
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section id="limitations" className={styles.section}>
            <h2>Limitations &amp; next steps</h2>
            {p.limitations.length ? (
              <ul className={styles.list}>
                {p.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            ) : (
              <p>None recorded yet.</p>
            )}
          </section>

          <section id="evidence" className={styles.section}>
            <h2>Evidence</h2>
            {p.testEvidence ? <p>{p.testEvidence}</p> : <p>No test evidence has been published for this project.</p>}
            <p className={styles.sourcesLine}>
              Written from:{" "}
              {p.sources.map((s, i) => {
                const href = repoHref(p, s);
                return (
                  <span key={s}>
                    {i > 0 ? ", " : ""}
                    {href ? <a href={href}>{s}</a> : <span className="mono">{s}</span>}
                  </span>
                );
              })}
            </p>
          </section>

          {p.cta ? (
            <section className={styles.cta} aria-label={`Try ${p.title}`}>
              <p>{p.cta.text}</p>
              <Link href={p.cta.href} className="btn btn-primary">
                {p.cta.label}
              </Link>
            </section>
          ) : null}

          <nav className={styles.next} aria-label="Next project">
            <span className="eyebrow">Next</span>
            <Link href={projectHref(next)}>{next.title} →</Link>
          </nav>
        </div>
      </div>
    </article>
  );
}
