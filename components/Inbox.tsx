"use client";

// Notifications: circle full, every draw result, bridge cover, refunds.
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { dateLabel } from "@/lib/format";
import { useT } from "@/lib/lang";
import { markNotificationsRead, useDemo, useHydrated } from "@/lib/store";

export function Inbox() {
  const state = useDemo();
  const hydrated = useHydrated();
  const { t } = useT();
  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label={t("Loading")} />;

  const items = [...state.notifications].reverse();
  const unread = items.filter((n) => !n.read).length;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1>{t("Inbox")}</h1>
          <p className="text-muted">{unread > 0 ? t("{#n} new", { n: unread }) : t("All read")}</p>
        </div>
        {unread > 0 ? (
          <button type="button" className="btn btn-secondary" onClick={markNotificationsRead}>
            {t("Mark all read")}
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
                  {!n.read ? <span className="you-tag">{t("New")}</span> : null} {t(n.title)}
                </h2>
                <span className="text-sm text-muted">{t(dateLabel(n))}</span>
              </div>
              <p>{t(n.text)}</p>
              {n.title === "Circle finished" ? (
                <Link href={`/circles/${n.circleId}`} className="row-link text-sm">
                  {t("View your circle summary")}
                </Link>
              ) : (
                <Link href={`/circles/${n.circleId}`} className="row-link text-sm">
                  {t("Open circle")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
