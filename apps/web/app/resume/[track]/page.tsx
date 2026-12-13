import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResumeView } from "@/components/resume/ResumeView";
import { getResumeTrack, profile, resumes } from "@/lib/content/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return resumes.tracks.map((t) => ({ track: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ track: string }> }): Promise<Metadata> {
  const { track } = await params;
  const t = getResumeTrack(track);
  return t ? { title: `Résumé · ${t.label}`, description: `${t.label} résumé for ${profile.name}.`, alternates: { canonical: `/resume/${t.id}` } } : {};
}

export default async function ResumeTrackPage({ params }: { params: Promise<{ track: string }> }) {
  const { track } = await params;
  const t = getResumeTrack(track);
  if (!t) notFound();
  return <ResumeView track={t} />;
}
