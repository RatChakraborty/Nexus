import Image from "next/image";
import Link from "next/link";
import { projectHref } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import { GALLERY_SPAN, VISUAL_WANTED, VISUALS, oneLine, tagOf } from "@/lib/work/gallery";
import styles from "./Gallery.module.css";

function secondary(p: Project): { href: string; label: string; external: boolean } | null {
  if (p.demo) return { href: `${projectHref(p)}#demo`, label: "Live demo", external: false };
  const l = p.links.find((x) => x.kind === "demo") ?? p.links.find((x) => x.kind === "paper");
  if (!l) return null;
  return { href: l.href, label: l.kind === "demo" ? "Demo" : "Paper", external: true };
}

export function Frame({ slug, sizes }: { slug: string; sizes: string }) {
  const v = VISUALS[slug];
  if (!v) {
    return (
      <div className={`${styles.frame} ${styles.wanted}`}>
        <span>
          <em>Visual to come</em>
          {VISUAL_WANTED[slug] ? <small>{VISUAL_WANTED[slug]}</small> : null}
        </span>
      </div>
    );
  }
  return (
    <div className={`${styles.frame} ${styles[`mat_${v.mat}`]}`}>
      <Image src={v.src} width={v.width} height={v.height} alt={v.alt} sizes={sizes} />
    </div>
  );
}

export function GalleryCard({ project: p, span }: { project: Project; span: 5 | 6 | 7 }) {
  const s = secondary(p);
  const href = projectHref(p);
  return (
    <article className={styles.card} data-span={span}>
      <Link href={href} tabIndex={-1} aria-hidden className={styles.frameLink}>
        <Frame slug={p.slug} sizes={`(max-width: 860px) 100vw, ${Math.round((span / 12) * 1180)}px`} />
      </Link>
      <div className={styles.meta}>
        <p className={styles.tag}>{tagOf(p)}</p>
        <h3>
          <Link href={href}>{p.title}</Link>
        </h3>
        <p className={styles.line}>{oneLine(p)}</p>
        <p className={styles.links}>
          <Link href={href} className={styles.primary}>
            {p.page ? "How it works" : "Read the case study"}
          </Link>
          {s ? (
            s.external ? (
              <a href={s.href} rel="noopener">
                {s.label} <span aria-hidden>↗</span>
              </a>
            ) : (
              <Link href={s.href}>{s.label}</Link>
            )
          ) : null}
        </p>
      </div>
    </article>
  );
}

/** `uniform` keeps every card at half width, for filtered views where the alternating rows would not pair up. */
export function Gallery({ projects, uniform = false }: { projects: Project[]; uniform?: boolean }) {
  return (
    <div className={styles.grid}>
      {projects.map((p) => (
        <GalleryCard key={p.slug} project={p} span={uniform ? 6 : (GALLERY_SPAN[p.slug] ?? 6)} />
      ))}
    </div>
  );
}
