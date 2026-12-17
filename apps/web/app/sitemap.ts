import type { MetadataRoute } from "next";
import { projectHref, projects, resumes } from "@/lib/content/registry";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const routes = ["", "/work", "/weekly", "/about", "/resume", "/radio", "/screening-room", "/arcade", "/contact", "/privacy"];
  return [...routes.map((r) => ({ url: `${base}${r}` })), ...projects.map((p) => ({ url: `${base}${projectHref(p)}` })), ...resumes.tracks.map((t) => ({ url: `${base}/resume/${t.id}` }))];
}
