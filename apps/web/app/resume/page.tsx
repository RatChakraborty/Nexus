import type { Metadata } from "next";
import { ResumeView } from "@/components/resume/ResumeView";
import { getResumeTrack, profile, resumes } from "@/lib/content/registry";

export const metadata: Metadata = { title: "Résumé", description: `Résumé for ${profile.name}, in versions for different roles.`, alternates: { canonical: "/resume" } };

export default function Resume() {
  return <ResumeView track={getResumeTrack(resumes.defaultTrack)!} />;
}
