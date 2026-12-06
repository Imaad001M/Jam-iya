"use client";

// The finale: once everyone in a circle has been paid, the member gets a page
// of its own. Thank you, what they did, the deposit back, and the tagline in
// English and Arabic. The ring lights up seat by seat (CSS only; still with
// reduced motion).
import Link from "next/link";
import { createElement } from "react";
import { EmptyState } from "@/components/EmptyState";
import { Ring } from "@/components/Ring";
import { circleSeats } from "@/components/view";
import { circleTitle, dateLabel, formatOMR } from "@/lib/format";
import { useT } from "@/lib/lang";
import { YOU_ID } from "@/lib/matching";
import { DRAW_DAY, depositFor, potValue } from "@/lib/rules";
import { useDemo, useHydrated } from "@/lib/store";
import type { Circle, Member } from "@/lib/types";

export function ThankYou({ circleId }: { circleId: string }) {
  const state = useDemo();
  const hydrated = useHydrated();
  const circle = state.circles.find((c) => c.id === circleId);
  const me = state.members.find((m) => m.id === YOU_ID);
  const { t } = useT();

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label={t("Loading")} />;
  if (!circle || !me) {
    // Same as the circle page for a circle that does not exist.
    return (
      <section className="flex flex-col items-start gap-6">
        <h1>{t("Circle not found")}</h1>
        <EmptyState title="This circle is gone" body="Reset demo removes all circles." />
        <Link href="/circles" className="btn btn-secondary">{t("My circles")}</Link>
      </section>
    );
  }
  if (circle.status !== "complete") {
    return (
      <section className="flex flex-col items-start gap-6">
        <h1>{t("Not finished yet")}</h1>
        <EmptyState title="This page opens when everyone has been paid" body="Keep going: your turn is coming." />
        <Link href={`/circles/${circle.id}`} className="btn btn-secondary">{t("Back to the circle")}</Link>
      </section>
    );
  }

  return <Finale circle={circle} me={me} showCircleLink />;
}

/** The thank-you block: on its own page, and at the top of a finished circle's page. */
export function Finale({ circle, me, showCircleLink = false }: { circle: Circle; me: Member; showCircleLink?: boolean }) {
  const first = me.name?.split(" ")[0];
  const pot = potValue(circle.contribution, circle.months);
  const deposit = depositFor(circle.contribution);
  const yourTurn = circle.winners.indexOf(YOU_ID);
  const paidOn = yourTurn >= 0 && circle.startMonth != null ? dateLabel({ month: circle.startMonth + yourTurn, day: DRAW_DAY }) : null;
  // Every seat lit as paid; yours stays maroon.
  const seats = circleSeats(circle).map((s) => ({ ...s, state: "won" as const }));
  const { t } = useT();

  return (
    <section className="finale" aria-labelledby="finale-heading">
      <Ring seats={seats} size={220} className="finale-ring" label={t("All {#n} people got paid", { n: circle.months })} />

      <div className="finale-copy">
        {createElement(
          // Its own page: the page title. On the circle page, which has its own title: a section heading.
          showCircleLink ? "h1" : "h2",
          { id: "finale-heading", className: "finale-title" },
          first ? t("Thank you, {x}.", { x: first }) : t("Thank you."),
        )}
        <p className="lead text-muted">
          {t("You and {#n} others finished your circle.", { n: circle.months - 1 })} {t("Everyone got paid.")}
        </p>
      </div>

      <dl className="facts finale-facts">
        <div>
          <dt>{t("You paid in")}</dt>
          <dd className="figure text-xl">{t(formatOMR(circle.contribution * circle.months))}</dd>
        </div>
        <div>
          <dt>{t("You got")}</dt>
          <dd className="figure text-xl">{t(formatOMR(pot))}</dd>
          {paidOn ? <dd className="text-sm text-muted">{t("On the {@d}", { d: paidOn })}</dd> : null}
        </div>
        <div>
          <dt>{t("Deposit back")}</dt>
          <dd className="figure text-xl text-maroon">{t(formatOMR(deposit))}</dd>
          <dd className="text-sm text-muted">{t("Back in your bank account")}</dd>
        </div>
      </dl>

      <p className="tagline finale-tagline">
        <span lang="en" dir="ltr">Good Things Go Around.</span>
        <span lang="ar" dir="rtl">الخير يدور.</span>
      </p>

      <div className="finale-actions">
        <Link href="/join" className="btn btn-primary">{t("Start a new circle")}</Link>
        {showCircleLink ? <Link href={`/circles/${circle.id}`} className="btn btn-secondary">{t("See the circle")}</Link> : null}
        <Link href="/circles" className="row-link">{t("See your record")}</Link>
      </div>
      <p className="text-sm text-muted">{t(circleTitle(circle))}. {t("Your nickname: {x}", { x: circle.aliases[YOU_ID] })}</p>
    </section>
  );
}
