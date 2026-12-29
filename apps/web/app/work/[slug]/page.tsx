import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudyView } from "@/components/work/CaseStudyView";
import { getProject, workProjects } from "@/lib/content/registry";
import { shareImages } from "@/lib/work/gallery";

export function generateStaticParams() {
  // Projects with their own page (/perimeter, /nexus) have no case study here; next.config redirects them.
  return workProjects.map((p) => ({ slug: p.slug }));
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
    openGraph: { title: p.title, description: p.summary, url: `/work/${p.slug}`, type: "article", images: shareImages(p.slug) },
  };
}

export default async function CaseStudy({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p || p.page) notFound();
  return <CaseStudyView project={p} />;
}
