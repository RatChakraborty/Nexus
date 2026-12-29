import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono } from "next/font/google";
import { CompanionLoader } from "@/components/nexus/CompanionLoader";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { profile, profileDescription } from "@/lib/content/registry";
import { siteUrl } from "@/lib/site";
import "./globals.css";

// Supria Sans (Medium) is licensed through Adobe Fonts: set NEXT_PUBLIC_ADOBE_FONTS_KIT to the web project ID to load it.
// Hanken Grotesk, a free humanist grotesque, stands in until then.
const hanken = Hanken_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-hanken", display: "swap" });
const adobeKit = /^[a-z0-9]{5,12}$/.test(process.env.NEXT_PUBLIC_ADOBE_FONTS_KIT ?? "") ? process.env.NEXT_PUBLIC_ADOBE_FONTS_KIT : null;
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${profile.name}`, template: `%s / ${profile.name}` },
  description: profileDescription,
  alternates: { canonical: "/" },
  // No title, description or url here: a page without its own would inherit them, and share as the home page.
  // Next fills in each page's own title and description.
  openGraph: { type: "website", siteName: profile.name },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#f4f1e9", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hanken.variable} ${plexMono.variable}`}>
      {adobeKit ? (
        <head>
          <link rel="preconnect" href="https://use.typekit.net" crossOrigin="anonymous" />
          <link rel="stylesheet" href={`https://use.typekit.net/${adobeKit}.css`} />
        </head>
      ) : null}
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Header />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <Footer />
        <CompanionLoader />
      </body>
    </html>
  );
}
