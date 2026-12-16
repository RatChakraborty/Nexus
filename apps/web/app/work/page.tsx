import type { Metadata } from "next";
import { WorkBrowser } from "@/components/work/WorkBrowser";
import { getProject, projects } from "@/lib/content/registry";
import type { Project } from "@/lib/content/schema";
import { GALLERY } from "@/lib/work/gallery";
import styles from "./work.module.css";

export const metadata: Metadata = {
  title: "Work",
  description: "Projects and research: stochastic simulation, agent systems with host-enforced policy, on-device language models and small-model evaluation.",
  alternates: { canonical: "/work" },
};

export default function WorkIndex() {
  const featured = GALLERY.map((s) => getProject(s)).filter((p): p is Project => Boolean(p));
  const archive = projects.filter((p) => !GALLERY.includes(p.slug));
  return (
    <div className="page">
      <header className={styles.head}>
        <h1>
          Selected <em>work</em>
        </h1>
        <p>Research, AI systems and software. Each case study keeps its methods, results and limitations.</p>
      </header>
      <WorkBrowser featured={featured} archive={archive} />
    </div>
  );
}
