export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

/** The header shows these; the rest sit under "More". */
export const PRIMARY_NAV = [
  { href: "/work", label: "Work" },
  { href: "/weekly", label: "Weekly" },
  { href: "/about", label: "About" },
  { href: "/resume", label: "Résumé" },
  { href: "/nexus", label: "NEXUS" },
  { href: "/perimeter", label: "Perimeter" },
] as const;

export const MORE_NAV = [
  { href: "/radio", label: "Radio" },
  { href: "/screening-room", label: "Screening Room" },
  { href: "/arcade", label: "Arcade" },
  { href: "/contact", label: "Contact" },
] as const;

export const NAV = [...PRIMARY_NAV, ...MORE_NAV] as const;

/** Radio, Screening Room and Arcade are side rooms: reached from "More" and the home page, not the footer. */
export const SIDE_ROOMS: readonly string[] = ["/radio", "/screening-room", "/arcade"];
