export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const NAV = [
  { href: "/work", label: "Work" },
  { href: "/perimeter", label: "Perimeter" },
  { href: "/about", label: "About" },
  { href: "/resume", label: "Résumé" },
  { href: "/radio", label: "Radio" },
  { href: "/screening-room", label: "Screening Room" },
  { href: "/contact", label: "Contact" },
] as const;
