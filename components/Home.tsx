"use client";

// Home. Signed out: what Jam'iya is and a way in. Signed in: your circles.
import Link from "next/link";
import { CircleStatusChip } from "@/components/Chips";
import { EmptyState } from "@/components/EmptyState";
import { Ring } from "@/components/Ring";
import { circleLine, circleSeats } from "@/components/view";
import { circleTitle, formatOMR, ordinalDay } from "@/lib/format";
import { YOU_ID, you } from "@/lib/matching";
import { DEPOSIT_MONTHS, DRAW_DAY } from "@/lib/rules";
import { useDemo, useHydrated } from "@/lib/store";

export function Home() {
  const state = useDemo();
  const hydrated = useHydrated();
  const me = you(state);

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading" />;
  if (!me) return <Landing />;

  const mine = state.circles.filter((c) => c.memberIds.includes(YOU_ID)).reverse();

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <h1>My circles</h1>
            <p className="text-muted">
              Signed in as {me.name}.{" "}
              <Link href="/signup" className="row-link">
                Change
              </Link>
            </p>
          </div>
          <Link href="/join" className="btn btn-primary">
            Join a circle
          </Link>
        </div>
        <dl className="facts">
          <div>
            <dt>Wallet</dt>
            <dd className="figure text-xl">{formatOMR(me.walletBalance)}</dd>
          </div>
          <div>
            <dt>Verified salary</dt>
            <dd className="figure text-xl">{formatOMR(me.monthlyIncome)}</dd>
          </div>
          <div>
            <dt>Payday</dt>
            <dd className="figure text-xl">{ordinalDay(me.paydayDay)}</dd>
          </div>
          <div>
            <dt>Credit score</dt>
            <dd className="figure text-xl">{me.creditScore ?? "None yet"}</dd>
          </div>
        </dl>
      </section>

      {mine.length === 0 ? (
        <EmptyState
          title="No circles yet"
          body="Pick a monthly amount and a period, and we match you with people who chose the same."
        />
      ) : (
        <ul className="circle-list" aria-label="Your circles">
          {mine.map((c) => (
            <li key={c.id}>
              <Link href={`/circles/${c.id}`} className="circle-row">
                <Ring seats={circleSeats(c)} size={48} />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium">{circleTitle(c)}</span>
                  <span className="text-sm text-muted">
                    {circleLine(c, state.clock)}. You are {c.aliases[YOU_ID]}.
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

function Landing() {
  return (
    <div className="flex flex-col gap-16">
      <section className="landing">
        <div className="flex flex-col items-start gap-6">
          <h1 className="landing-title">A savings circle, held by the bank</h1>
          <p className="lead text-muted">
            Choose what you put in each month. We match you with people who chose the same, hold the pot, and draw
            one member to receive it each month.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/signup" className="btn btn-primary">
              Sign up
            </Link>
            <Link href="/bank" className="btn btn-quiet">
              The bank&rsquo;s view
            </Link>
          </div>
        </div>
        <Ring size={200} className="landing-ring" label="Six seats, one per member; yours in maroon" />
      </section>

      <section className="flex flex-col gap-6" aria-labelledby="how-heading">
        <h2 id="how-heading">From sign-up to your turn with the pot</h2>
        <ol className="steps">
          <li>
            <h3>Pick an amount and a period</h3>
            <p className="text-muted">OMR 10 to 200 a month, for 3 to 12 months. One member per month.</p>
          </li>
          <li>
            <h3>We check and match</h3>
            <p className="text-muted">Your credit score and salary first, then people who chose the same.</p>
          </li>
          <li>
            <h3>A deposit keeps it whole</h3>
            <p className="text-muted">
              {DEPOSIT_MONTHS} months of contribution, held by the bank and refunded at the end.
            </p>
          </li>
          <li>
            <h3>A draw every month</h3>
            <p className="text-muted">On the {ordinalDay(DRAW_DAY)}, one member who has not won yet receives the pot.</p>
          </li>
        </ol>
      </section>
    </div>
  );
}
