"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/circles", label: "Circles" },
  { href: "/join", label: "Join" },
];

function isActive(href: string, pathname: string | null) {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** The links themselves. With no pathname (the prerendered shell) nothing is marked active. */
export function NavList({ pathname = null }: { pathname?: string | null }) {
  return (
    <ul className="flex items-center gap-1">
      {links.map(({ href, label }) => (
        <li key={href}>
          <Link href={href} className="nav-link" aria-current={isActive(href, pathname) ? "page" : undefined}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Reads the URL to mark the current page. Render inside <Suspense> with <NavList /> as the fallback. */
export function NavLinks() {
  return <NavList pathname={usePathname()} />;
}
