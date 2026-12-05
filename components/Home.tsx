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
  const me = you(state);

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading" />;
  if (!me) {
    return (
      <section className="flex flex-col items-start gap-6">
        <h1>My circles</h1>
        <EmptyState title="Sign up first" body="Then pick an amount to start a circle." />
        <Link href="/signup" className="btn btn-primary">Sign up</Link>
      </section>
    );
  }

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
            <dt>Verified salary</dt>
            <dd className="figure text-xl">{formatSalary(me.monthlyIncome)}</dd>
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

      <RecordCard state={state} me={me} />

      {mine.length === 0 ? (
        <EmptyState
          title="No circles yet"
          body="Choose an amount to start."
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
                    {circleLine(c, state.clock)}. Your nickname: {c.aliases[YOU_ID]}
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
  return (
    <div className="flex flex-col gap-16">
      <section className="landing">
        <div className="flex flex-col items-start gap-6">
          <h1 className="landing-title">Save every month. Get it all at once.</h1>
          <p className="tagline landing-tagline">
            <span lang="en">Good Things Go Around.</span>
            <span lang="ar" dir="rtl">الخير يدور.</span>
          </p>
          <p className="lead text-muted">
            A group pays the same amount each month. Each month, one person gets the full amount. The bank keeps the
            money safe.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {signedIn ? (
              <Link href="/circles" className="btn btn-primary">
                My circles
              </Link>
            ) : (
              <Link href="/signup" className="btn btn-primary">
                Sign up
              </Link>
            )}
          </div>
        </div>
        <Ring size={200} className="landing-ring" label="A group of six, you in gold" />
      </section>

      <section className="flex flex-col gap-6" aria-labelledby="how-heading">
        <h2 id="how-heading">4 steps</h2>
        <ol className="steps">
          <li>
            <h3>Choose an amount</h3>
            <p className="text-muted">OMR 10 to 200 a month.</p>
          </li>
          <li>
            <h3>We check you</h3>
            <p className="text-muted">Your credit score and salary.</p>
          </li>
          <li>
            <h3>We find your group</h3>
            <p className="text-muted">People who chose the same.</p>
          </li>
          <li>
            <h3>Everyone gets a turn</h3>
            <p className="text-muted">On the {ordinalDay(DRAW_DAY)} of each month, one person gets paid.</p>
          </li>
        </ol>
      </section>
    </div>
  );
}
