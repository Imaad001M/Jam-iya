"use client";

// Join: amount, then period, then a summary to accept. Every option shows the
// entry check's verdict and its reason before anyone commits.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { dateLabel, formatOMR, formatPercent, ordinalDay } from "@/lib/format";
import { firstDrawMonth, you } from "@/lib/matching";
import {
  AMOUNT_OPTIONS,
  BRIDGE_FEE_RATE,
  DRAW_DAY,
  PERIOD_OPTIONS,
  checkEligibility,
  depositFor,
  firstBlock,
  potValue,
} from "@/lib/rules";
import { joinNewCircle, useDemo, useHydrated } from "@/lib/store";

const STEPS = ["Amount", "Months", "Confirm"];

export function JoinFlow() {
  const state = useDemo();
  const hydrated = useHydrated();
  const router = useRouter();
  const me = you(state);
  const [step, setStep] = useState(0);
  const [amount, setAmount] = useState<number | null>(null);
  const [months, setMonths] = useState<number | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading" />;

  if (!me) {
    return (
      <section className="flex flex-col items-start gap-6">
        <h1>Join a circle</h1>
        <EmptyState title="Sign up first" body="We need to check your credit score and salary." />
        <Link href="/signup" className="btn btn-primary">Sign up</Link>
      </section>
    );
  }

  const anyAllowed = (a: number) => PERIOD_OPTIONS.some((m) => checkEligibility(me, a, m).allowed);
  const eligibility = amount !== null && months !== null ? checkEligibility(me, amount, months) : null;

  function accept() {
    if (amount === null || months === null) return;
    const id = joinNewCircle(amount, months);
    if (!id) {
      setError("You can't join this one. See why above.");
      return;
    }
    router.push(`/circles/${id}`);
  }

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-4">
        <h1>Join a circle</h1>
        <ol className="stepper" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} data-done={i < step || undefined}>
              <span className="num">{i + 1}</span> {s}
            </li>
          ))}
        </ol>
      </div>

      {step === 0 ? (
        <fieldset className="flex flex-col gap-6">
          <legend className="mb-6 flex flex-col gap-1">
            <span className="h2">How much each month?</span>
            <span className="text-muted">You pay it on the {ordinalDay(DRAW_DAY)}.</span>
          </legend>
          <div className="option-grid">
            {AMOUNT_OPTIONS.map((a) => {
              const ok = anyAllowed(a);
              return (
                <label key={a} className="option" data-blocked={!ok || undefined}>
                  <input type="radio" name="amount" value={a} checked={amount === a} onChange={() => { setAmount(a); setMonths(null); }} />
                  <span className="figure text-xl whitespace-nowrap">{formatOMR(a)}</span>
                  <span className="text-sm text-muted">
                    {ok ? `Deposit ${formatOMR(depositFor(a))}` : "Too much for you"}
                  </span>
                </label>
              );
            })}
          </div>
          <div>
            <button type="button" className="btn btn-primary" disabled={amount === null} onClick={() => setStep(1)}>
              Next
            </button>
          </div>
        </fieldset>
      ) : null}

      {step === 1 && amount !== null ? (
        <fieldset className="flex flex-col gap-6">
          <legend className="mb-6 flex flex-col gap-1">
            <span className="h2">For how many months?</span>
            <span className="text-muted">1 person gets paid each month, so 6 months means 6 people.</span>
          </legend>
          <div className="option-grid option-grid-wide">
            {PERIOD_OPTIONS.map((m) => {
              const e = checkEligibility(me, amount, m);
              const block = firstBlock(e);
              return (
                <label key={m} className="option" data-blocked={!e.allowed || undefined}>
                  <input type="radio" name="months" value={m} checked={months === m} disabled={!e.allowed} onChange={() => setMonths(m)} />
                  <span className="figure text-xl">{m} months</span>
                  <span className="text-sm">You get {formatOMR(potValue(amount, m))} once</span>
                  <span className="text-sm" data-kind={e.allowed ? "pass" : "block"}>
                    {e.allowed ? "You can join" : block}
                  </span>
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-secondary" onClick={() => setStep(0)}>Back</button>
            <button type="button" className="btn btn-primary" disabled={months === null} onClick={() => setStep(2)}>
              Next
            </button>
          </div>
        </fieldset>
      ) : null}

      {step === 2 && amount !== null && months !== null && eligibility ? (
        <section className="flex flex-col gap-8" aria-labelledby="summary-heading">
          <div className="flex flex-col gap-1">
            <h2 id="summary-heading">Check and confirm</h2>
          </div>

          <dl className="facts">
            <div>
              <dt>You pay each month</dt>
              <dd className="figure text-xl">{formatOMR(amount)}</dd>
            </div>
            <div>
              <dt>You get once</dt>
              <dd className="figure text-xl">{formatOMR(potValue(amount, months))}</dd>
            </div>
            <div>
              <dt>Deposit, returned at the end</dt>
              <dd className="figure text-xl text-maroon">{formatOMR(depositFor(amount))}</dd>
            </div>
            <div>
              <dt>First payout</dt>
              <dd className="figure text-xl">{dateLabel({ month: firstDrawMonth(state.clock), day: DRAW_DAY })}</dd>
            </div>
          </dl>

          <ol className="summary-points">
            <li>We find {months - 1} more people. Then your circle starts.</li>
            <li>We take the {formatOMR(depositFor(amount))} deposit then. You get it back at the end.</li>
            <li>
              On the {ordinalDay(DRAW_DAY)} of each month, we pick 1 person at random to get{" "}
              {formatOMR(potValue(amount, months))}. Everyone gets a turn.
            </li>
            <li>Others only see a nickname, not your name.</li>
            <li>
              Short on money one month? We pay for you. It comes out of your next salary, plus{" "}
              {formatPercent(BRIDGE_FEE_RATE)}.
            </li>
          </ol>

          <div className="result" data-allowed={eligibility.allowed}>
            <h3>{eligibility.allowed ? "You can join" : "You can't join"}</h3>
            <ul className="reasons">
              {eligibility.reasons.map((r) => (
                <li key={r.text} data-kind={r.kind}>{r.text}</li>
              ))}
            </ul>
          </div>

          <label className="consent">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              I will pay {formatOMR(amount)} on the {ordinalDay(DRAW_DAY)} of each month for {months} months, and the{" "}
              {formatOMR(depositFor(amount))} deposit.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>Back</button>
            <button type="button" className="btn btn-primary" disabled={!agreed || !eligibility.allowed} onClick={accept}>
              Join
            </button>
            {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
