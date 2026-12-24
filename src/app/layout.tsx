import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import type { CSSProperties } from "react";
import { NavigationLoader } from "@/components/layout/navigation-loader";
import { Toaster } from "@/components/shared/toaster";
import { siteConfig } from "@/config/site";
import { getSiteUrl, isNoIndexSite } from "@/lib/env";
import "./globals.css";

const body = Inter({ variable: "--font-body", subsets: ["latin"], display: "swap" });
const display = Plus_Jakarta_Sans({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700", "800"], display: "swap" });

// Every page reads the visitor's session (header, dashboards), so render on
// request regardless of whether Supabase env vars exist at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: `${siteConfig.name}: New Car & Bike Prices in India, Specs, Mileage & Group Deals`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: ["new cars", "car price in India", "on-road price", "bike price", "scooter price", "car specifications",
    "car mileage", "compare cars", "EMI calculator", "car group buying", "best car deals"],
  robots: isNoIndexSite()
    ? { index: false, follow: false }
    : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    locale: "en_IN",
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: siteConfig.colors.ink,
  width: "device-width",
  initialScale: 1,
};

const brandVars = {
  "--brand-primary": siteConfig.colors.primary,
  "--brand-primary-hover": siteConfig.colors.primaryHover,
  "--brand-primary-foreground": siteConfig.colors.primaryForeground,
  "--brand-ink": siteConfig.colors.ink,
  "--brand-accent-soft": siteConfig.colors.accentSoft,
} as CSSProperties;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${body.variable} ${display.variable}`} style={brandVars}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-[100] rounded-md bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        {children}
        <NavigationLoader />
        <Toaster />
      </body>
    </html>
  );
}
