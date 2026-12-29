import type { Metadata } from "next";
import { PerimeterDemo } from "@/components/perimeter/PerimeterDemo";
import { PerimeterLogo } from "@/components/perimeter/PerimeterLogo";
import { SectionHighlighter } from "@/components/work/SectionHighlighter";
import { getProject, perimeterPage as pp } from "@/lib/content/registry";
import { shareImages } from "@/lib/work/gallery";
import styles from "@/components/perimeter/Perimeter.module.css";

const project = getProject("perimeter");

export const metadata: Metadata = {
  title: "Perimeter",
  description: project?.summary ?? pp.tagline,
  alternates: { canonical: "/perimeter" },
  openGraph: { title: "Perimeter", description: pp.tagline, url: "/perimeter", type: "article", images: shareImages("perimeter") },
};

export default function PerimeterPageView() {
  return (
    <article className={`page ${styles.root}`}>
      <SectionHighlighter />
      <header id="overview" className={styles.hero}>
        <div className={styles.brand}>
          <PerimeterLogo size={64} />
          <p className="eyebrow">Start-up / Agentic security</p>
        </div>
        <h1>Perimeter</h1>
        <p className={styles.tagline}>{pp.tagline}</p>
        <ul className={styles.meta}>
          {pp.meta.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <p className={styles.founders}>
          Co-founded by {pp.founders.slice(0, -1).join(", ")} and {pp.founders.at(-1)}.
        </p>
      </header>

      <section id="problem" className={styles.section} aria-labelledby="p-problem">
        <p className={styles.kicker}>The problem</p>
        <h2 id="p-problem">{pp.problem.title}</h2>
        <ol className={styles.points}>
          {pp.problem.points.map((pt, i) => (
            <li key={pt}>
              <span className={styles.pointNum}>{String(i + 1).padStart(2, "0")}</span>
              {pt}
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.section} aria-labelledby="p-compare">
        <h2 id="p-compare" className={styles.statement}>
          {pp.comparison.title}
        </h2>
        <table className={styles.compare}>
          <thead>
            <tr>
              <th scope="col">Static defenses</th>
              <th scope="col">Perimeter</th>
            </tr>
          </thead>
          <tbody>
            {pp.comparison.rows.map(([a, b]) => (
              <tr key={a}>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="approach" className={styles.section} aria-labelledby="p-product">
        <p className={styles.kicker}>The product</p>
        <h2 id="p-product">{pp.product.title}</h2>
        <p className={styles.body}>{pp.product.body}</p>
        <ol className={styles.flow} aria-label="Where Perimeter sits">
          {pp.howItWorks.flow.map((f, i) => (
            <li key={f} className={i === 1 ? styles.flowGuard : undefined}>
              {f}
            </li>
          ))}
        </ol>
        <dl className={styles.outcomes}>
          <div>
            <dt>Safe</dt>
            <dd>{pp.howItWorks.safe}</dd>
          </div>
          <div>
            <dt>Unsafe</dt>
            <dd>{pp.howItWorks.unsafe}</dd>
          </div>
        </dl>
        <p className={styles.note}>{pp.howItWorks.note}</p>
      </section>

      <section id="demo" className={styles.section} aria-labelledby="p-demo">
        <p className={styles.kicker}>How it behaves</p>
        <h2 id="p-demo">Allowed, blocked, learned</h2>
        <PerimeterDemo steps={pp.demo} flow={pp.howItWorks.flow} />
      </section>

      <section className={styles.section} aria-labelledby="p-principles">
        <p className={styles.kicker}>Design principles</p>
        <h2 id="p-principles" className="visually-hidden">
          Design principles
        </h2>
        <dl className={styles.principles}>
          {pp.principles.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="p-market">
        <p className={styles.kicker}>Market</p>
        <p className={styles.figure}>
          {pp.market.value} <span>{pp.market.label}</span>
        </p>
        <h2 id="p-market">{pp.market.note}</h2>
      </section>

      <section id="results" className={styles.section} aria-labelledby="p-building">
        <p className={styles.kicker}>Status</p>
        <h2 id="p-building">What we&rsquo;re building</h2>
        <ul className={styles.building}>
          {pp.building.map(([k, v]) => (
            <li key={k}>
              <span>{k}</span>
              <span className={`status ${v === "Built" ? "status-completed" : v === "In development" ? "status-in-progress" : "status-planned"}`}>{v}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="p-audience">
        <p className={styles.kicker}>Who it&rsquo;s for</p>
        <h2 id="p-audience">{pp.audienceNote}</h2>
        <ul className={styles.audience}>
          {pp.audience.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="p-pricing">
        <p className={styles.kicker}>Business model</p>
        <h2 id="p-pricing">{pp.pricing.title}</h2>
        <dl className={styles.pricing}>
          {pp.pricing.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="p-fit">
        <p className={styles.kicker}>Where it fits</p>
        <h2 id="p-fit" className="visually-hidden">
          Where it fits
        </h2>
        <div className={styles.fit}>
          <p className={styles.fitBefore}>
            {pp.fit.before.map((b) => (
              <span key={b}>{b}</span>
            ))}
          </p>
          <p className={styles.fitWith}>
            With Perimeter: <strong>{pp.fit.with}</strong>
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="p-raise">
        <p className={styles.kicker}>The raise</p>
        <h2 id="p-raise">
          We&rsquo;re planning to raise <span className={styles.amount}>{pp.raise.amount}</span>
        </h2>
        <ul className={styles.audience}>
          {pp.raise.uses.map((u) => (
            <li key={u}>{u}</li>
          ))}
        </ul>
        <p className={styles.note}>{pp.raise.bottleneck}</p>
      </section>

      <footer id="evidence" className={styles.closing}>
        <PerimeterLogo size={40} title="" />
        <p className={styles.closingLine}>{pp.closing}</p>
        <p>
          <a className="btn" href={pp.deck} download>
            Download the pitch deck (PDF)
          </a>
        </p>
      </footer>
    </article>
  );
}
