"use client";

// Home (/): always the welcome page, what Jam'iya is and a way in.
// My circles (/circles): your profile and your circles.
import Link from "next/link";
import { CircleStatusChip } from "@/components/Chips";
import { EmptyState } from "@/components/EmptyState";
import { RecordCard } from "@/components/RecordCard";
import { Ring } from "@/components/Ring";
import { circleLine, circleSeats } from "@/components/view";
import { circleTitle, formatSalary, ordinalDay } from "@/lib/format";
import { useT } from "@/lib/lang";
import { YOU_ID, you } from "@/lib/matching";
import { DRAW_DAY } from "@/lib/rules";
import { useDemo, useHydrated } from "@/lib/store";

export function Home() {
  const state = useDemo();
  const hydrated = useHydrated();
  return <Landing signedIn={hydrated && !!you(state)} />;
}

export function MyCircles() {
  const state = useDemo();
  const hydrated = useHydrated();
  const { t } = useT();
  const me = you(state);

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label={t("Loading")} />;
  if (!me) {
    return (
      <section className="flex flex-col items-start gap-6">
        <h1>{t("My circles")}</h1>
        <EmptyState title="Sign up first" body="Then pick an amount to start a circle." />
        <Link href="/signup" className="btn btn-primary">{t("Sign up")}</Link>
      </section>
    );
  }

  const mine = state.circles.filter((c) => c.memberIds.includes(YOU_ID)).reverse();

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <h1>{t("My circles")}</h1>
            <p className="text-muted">
              {t("Signed in as {x}.", { x: me.name ?? "" })}{" "}
              <Link href="/signup" className="row-link">
                {t("Change")}
              </Link>
            </p>
          </div>
          <Link href="/join" className="btn btn-primary">
            {t("Join a circle")}
          </Link>
        </div>
        <dl className="facts">
          <div>
            <dt>{t("Verified salary")}</dt>
            <dd className="figure text-xl">{t(formatSalary(me.monthlyIncome))}</dd>
          </div>
          <div>
            <dt>{t("Payday")}</dt>
            <dd className="figure text-xl">{t(ordinalDay(me.paydayDay))}</dd>
          </div>
          <div>
            <dt>{t("Credit score")}</dt>
            <dd className="figure text-xl">{me.creditScore ?? t("None yet")}</dd>
          </div>
          {me.employer ? (
            <div>
              <dt>{t("Employer pilot")}</dt>
              <dd className="figure text-xl">{t(me.employer)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <RecordCard state={state} me={me} />

      {mine.length === 0 ? (
        <EmptyState
          title="No circles yet"
          body="Choose an amount to start."
        />
      ) : (
        <ul className="circle-list" aria-label={t("Your circles")}>
          {mine.map((c) => (
            <li key={c.id}>
              <Link href={`/circles/${c.id}`} className="circle-row">
                <Ring seats={circleSeats(c)} size={48} />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium">{t(circleTitle(c))}</span>
                  <span className="text-sm text-muted">
                    {t(circleLine(c, state.clock))}. {t("Your nickname: {x}", { x: c.aliases[YOU_ID] })}
                  </span>
                </span>
                <CircleStatusChip status={c.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Landing({ signedIn }: { signedIn: boolean }) {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-16">
      <section className="landing">
        <div className="flex flex-col items-start gap-6">
          <h1 className="landing-title">{t("Save every month. Get it all at once.")}</h1>
          <p className="tagline landing-tagline">
            <span lang="en" dir="ltr">Good Things Go Around.</span>
            <span lang="ar" dir="rtl">الخير يدور.</span>
          </p>
          <p className="lead text-muted">
            {t("A group pays the same amount each month. Each month, one person gets the full amount. The bank keeps the money safe.")}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {signedIn ? (
              <Link href="/circles" className="btn btn-primary">
                {t("My circles")}
              </Link>
            ) : (
              <Link href="/signup" className="btn btn-primary">
                {t("Sign up")}
              </Link>
            )}
          </div>
        </div>
        <Ring size={200} className="landing-ring" label={t("A group of six, you in gold")} />
      </section>

      <section className="flex flex-col gap-6" aria-labelledby="how-heading">
        <h2 id="how-heading">{t("4 steps")}</h2>
        <ol className="steps">
          <li>
            <h3>{t("Choose an amount")}</h3>
            <p className="text-muted">{t("{$a} to {b} a month.", { a: "OMR 10", b: 200 })}</p>
          </li>
          <li>
            <h3>{t("We check you")}</h3>
            <p className="text-muted">{t("Your credit score and salary.")}</p>
          </li>
          <li>
            <h3>{t("We find your group")}</h3>
            <p className="text-muted">{t("People who chose the same.")}</p>
          </li>
          <li>
            <h3>{t("Everyone gets a turn")}</h3>
            <p className="text-muted">{t("On the {@d} of each month, one person gets paid.", { d: ordinalDay(DRAW_DAY) })}</p>
          </li>
        </ol>
      </section>
    </div>
  );
}
