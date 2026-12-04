"use client";

// Notifications: circle full, every draw result, bridge cover, refunds.
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { dateLabel } from "@/lib/format";
import { markNotificationsRead, useDemo, useHydrated } from "@/lib/store";

export function Inbox() {
  const state = useDemo();
  const hydrated = useHydrated();
  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading" />;

  const items = [...state.notifications].reverse();
  const unread = items.filter((n) => !n.read).length;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1>Inbox</h1>
          <p className="text-muted">{unread > 0 ? `${unread} new` : "All read"}</p>
        </div>
        {unread > 0 ? (
          <button type="button" className="btn btn-secondary" onClick={markNotificationsRead}>
            Mark all read
          </button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <EmptyState title="No messages yet" body="We will message you when your circle starts, and after every payout." />
      ) : (
        <ul className="inbox">
          {items.map((n) => (
            <li key={n.id} data-unread={!n.read || undefined} data-tone={n.tone}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-body text-md font-medium">
                  {!n.read ? <span className="you-tag">New</span> : null} {n.title}
                </h2>
                <span className="text-sm text-muted">{dateLabel(n)}</span>
              </div>
              <p>{n.text}</p>
              {n.title === "Circle finished" ? (
                <Link href={`/circles/${n.circleId}/thank-you`} className="row-link text-sm">
                  View your circle summary
                </Link>
              ) : (
                <Link href={`/circles/${n.circleId}`} className="row-link text-sm">
                  Open circle
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
