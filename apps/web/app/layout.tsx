import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter, Inter_Tight } from "next/font/google";
import { CompanionLoader } from "@/components/nexus/CompanionLoader";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { profile } from "@/lib/content/registry";
import { siteUrl } from "@/lib/site";
import "./globals.css";

// Swiss editorial: one neo-grotesque family, tight cut for display, text cut for reading.
const interTight = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${profile.name}`, template: `%s · ${profile.name}` },
  description: profile.summary,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: profile.name, title: profile.name, description: profile.summary, url: "/" },
  twitter: { card: "summary_large_image", title: profile.name, description: profile.summary },
};

export const viewport: Viewport = { themeColor: "#f6f6f3", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${interTight.variable} ${inter.variable} ${plexMono.variable}`}>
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
