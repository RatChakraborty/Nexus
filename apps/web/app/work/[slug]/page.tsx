import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StochasticDemo } from "@/components/demos/StochasticDemo";
import { FlowDiagram } from "@/components/work/FlowDiagram";
import { ProjectMeta } from "@/components/work/ProjectMeta";
import { SectionHighlighter } from "@/components/work/SectionHighlighter";
import { TalkButton } from "@/components/nexus/TalkButton";
import { getProject, profile, projectHref, projects } from "@/lib/content/registry";
import styles from "./case.module.css";

export function generateStaticParams() {
  // Projects with their own page (e.g. /perimeter) have no case study here; next.config redirects them.
  return projects.filter((p) => !p.page).map((p) => ({ slug: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) return {};
  return {
    title: p.title,
    description: p.summary,
    alternates: { canonical: `/work/${p.slug}` },
    openGraph: { title: p.title, description: p.summary, url: `/work/${p.slug}`, type: "article" },
  };
}

function repoHref(project: { links: { kind: string; href: string }[] }, path: string) {
  const repo = project.links.find((l) => l.kind === "repository")?.href;
  if (!repo || !repo.startsWith("https://github.com/")) return null;
  return `${repo.replace(/\/$/, "")}/blob/HEAD/${path.replace(/^\//, "")}`.replace(/\/blob\/HEAD\/(.*)\/$/, "/tree/HEAD/$1");
}

export default async function CaseStudy({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();
  const index = projects.findIndex((x) => x.slug === p.slug);
  const next = projects[(index + 1) % projects.length];

  const toc = [
    ["overview", "Overview"],
    ["problem", "Problem"],
    ["approach", "Approach"],
    ...(p.architecture ? [["architecture", "Architecture"]] : []),
    ...(p.decisions.length ? [["decisions", "Decisions"]] : []),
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
          <Link href="/work">Work</Link> / {p.categories.join(" · ")}
        </p>
        <h1 className={styles.title}>{p.title}</h1>
        <p className={styles.summary}>{p.summary}</p>
        <ProjectMeta project={p} showTech={false} />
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
              <h2>Architecture &amp; data flow</h2>
              <p>{p.architecture.text}</p>
              <FlowDiagram steps={p.architecture.flow} label={`${p.title}: stages in order${p.links.some((l) => l.kind === "repository") ? ", as documented in the repository" : ""}.`} />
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

          <nav className={styles.next} aria-label="Next project">
            <span className="eyebrow">Next</span>
            <Link href={projectHref(next)}>{next.title} →</Link>
          </nav>
        </div>
      </div>
    </article>
  );
}
