import type { Metadata } from "next";
import { Suspense } from "react";
import { Figtree, Fraunces, IBM_Plex_Sans_Arabic, Noto_Naskh_Arabic } from "next/font/google";
import { DemoPanel } from "@/components/DemoPanel";
import { LangSwitch, T, Wordmark } from "@/components/Lang";
import { NavLinks, NavList } from "@/components/NavLinks";
import "./globals.css";

// Body face: Figtree. Display and large figures: Fraunces.
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz"], // variable weight and optical size: headlines get the display cut
  display: "swap",
});

// Arabic: Noto Naskh Arabic for the tagline and Arabic headings,
// IBM Plex Sans Arabic for Arabic body text. Loaded only when used (no preload),
// so the English pages cost nothing extra.
const notoNaskh = Noto_Naskh_Arabic({
  variable: "--font-noto-naskh",
  subsets: ["arabic"],
  weight: ["600"],
  display: "swap",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  display: "swap",
  preload: false,
});

// Before the first paint: Arabic reads right to left. The page text itself
// switches right after hydration (lib/lang.ts).
const LANG_SCRIPT = `try{if(localStorage.getItem("jamiya-lang")==="ar"){var d=document.documentElement;d.lang="ar";d.dir="rtl"}}catch(e){}`;

// Shared links need a full address for the preview image: the live site on
// Vercel, otherwise this machine.
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : `http://localhost:${process.env.PORT ?? 3000}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Jam'iya, a bank-held savings circle", template: "%s · Jam'iya" },
  robots: { index: false, follow: false },
  description:
    "A rotating savings circle where the bank holds the pot, collects on payday and pays out on schedule.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${figtree.variable} ${fraunces.variable} ${notoNaskh.variable} ${plexArabic.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <header className="topbar">
          <nav
            aria-label="Main"
            className="container flex h-16 items-center justify-between gap-4"
          >
            <Wordmark />
            <div className="flex min-w-0 items-center gap-1">
              <Suspense fallback={<NavList />}>
                <NavLinks />
              </Suspense>
              <LangSwitch />
            </div>
          </nav>
        </header>

        <main className="container flex-1 py-10">{children}</main>

        <footer className="border-t border-rule">
          {/* Bottom padding leaves room for the floating demo panel. */}
          <div className="container flex flex-wrap items-center justify-between gap-2 pt-6 pb-28 text-sm text-muted">
            <p><T>Simulated demo data. No real money, accounts or credit checks.</T></p>
          </div>
        </footer>

        <DemoPanel />
      </body>
    </html>
  );
}
