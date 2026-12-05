import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Figtree, Fraunces, Noto_Naskh_Arabic } from "next/font/google";
import { DemoPanel } from "@/components/DemoPanel";
import { NavLinks, NavList } from "@/components/NavLinks";
import { Ring } from "@/components/Ring";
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

// Arabic: Noto Naskh Arabic, only for the closing tagline.
const notoNaskh = Noto_Naskh_Arabic({
  variable: "--font-noto-naskh",
  subsets: ["arabic"],
  weight: ["600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Jam'iya, a bank-held savings circle",
  description:
    "A rotating savings circle where the bank holds the pot, collects on payday and pays out on schedule.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${figtree.variable} ${fraunces.variable} ${notoNaskh.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <header className="topbar">
          <nav
            aria-label="Main"
            className="container flex h-16 items-center justify-between gap-4"
          >
            <Link href="/" className="wordmark flex items-center gap-2" aria-label="Jam'iya home">
              <Ring />
              <span className="hide-sm">Jam&rsquo;iya</span>
            </Link>
            <Suspense fallback={<NavList />}>
              <NavLinks />
            </Suspense>
          </nav>
        </header>

        <main className="container flex-1 py-10">{children}</main>

        <footer className="border-t border-rule">
          {/* Bottom padding leaves room for the floating demo panel. */}
          <div className="container flex flex-wrap items-center justify-between gap-2 pt-6 pb-28 text-sm text-muted">
            <p>Simulated demo data. No real money, accounts or credit checks.</p>
          </div>
        </footer>

        <DemoPanel />
      </body>
    </html>
  );
}
