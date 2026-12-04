"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDemo } from "@/lib/store";

const links = [
  { href: "/", label: "Circles" },
  { href: "/join", label: "Join" },
  { href: "/notifications", label: "Inbox" },
  { href: "/bank", label: "Bank" },
];

function isActive(href: string, pathname: string | null) {
  if (!pathname) return false;
  if (href === "/") return pathname === "/" || pathname.startsWith("/circles");
  return pathname.startsWith(href);
}

/** The links themselves. With no pathname (the prerendered shell) nothing is marked active. */
export function NavList({ pathname = null, unread = 0 }: { pathname?: string | null; unread?: number }) {
  return (
    <ul className="flex items-center gap-1 overflow-x-auto">
      {links.map(({ href, label }) => (
        <li key={href}>
          <Link href={href} className="nav-link" aria-current={isActive(href, pathname) ? "page" : undefined}>
            {label}
            {href === "/notifications" && unread > 0 ? (
              <span className="count" aria-label={`${unread} unread`}>
                {unread}
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Reads the URL to mark the current page. Render inside <Suspense> with <NavList /> as the fallback. */
export function NavLinks() {
  const state = useDemo();
  const unread = state.notifications.filter((n) => !n.read).length;
  return <NavList pathname={usePathname()} unread={unread} />;
}
