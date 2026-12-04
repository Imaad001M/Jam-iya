"use client";

// Join: amount, then period, then a summary to accept. Every option shows the
// entry check's verdict and its reason before anyone commits.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { circleTitle, dateLabel, formatOMR, formatPercent, ordinalDay } from "@/lib/format";
import { firstDrawMonth, you } from "@/lib/matching";
import {
  AFFORDABILITY_CAP,
  AMOUNT_OPTIONS,
  BRIDGE_FEE_RATE,
  DEPOSIT_MONTHS,
  DRAW_DAY,
  PERIOD_OPTIONS,
  checkEligibility,
  depositFor,
  firstBlock,
  potValue,
} from "@/lib/rules";
import { joinNewCircle, useDemo, useHydrated } from "@/lib/store";

const STEPS = ["Amount", "Period", "Summary"];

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
        <EmptyState title="Sign up first" body="We check your credit score and salary before you choose an amount." />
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
      setError("You can no longer join this circle. Check the reasons above.");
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
            <span className="text-muted">You pay this on the {ordinalDay(DRAW_DAY)} of every month the circle runs.</span>
          </legend>
          <div className="option-grid">
            {AMOUNT_OPTIONS.map((a) => {
              const ok = anyAllowed(a);
              return (
                <label key={a} className="option" data-blocked={!ok || undefined}>
                  <input type="radio" name="amount" value={a} checked={amount === a} onChange={() => { setAmount(a); setMonths(null); }} />
                  <span className="figure text-xl whitespace-nowrap">{formatOMR(a)}</span>
                  <span className="text-sm text-muted">
                    {ok ? `Deposit ${formatOMR(depositFor(a))}` : "Too large for your salary or wallet"}
                  </span>
                </label>
              );
            })}
          </div>
          <div>
            <button type="button" className="btn btn-primary" disabled={amount === null} onClick={() => setStep(1)}>
              Next: period
            </button>
          </div>
        </fieldset>
      ) : null}

      {step === 1 && amount !== null ? (
        <fieldset className="flex flex-col gap-6">
          <legend className="mb-6 flex flex-col gap-1">
            <span className="h2">For how long?</span>
            <span className="text-muted">One member per month, so the period is also the size of the circle.</span>
          </legend>
          <div className="option-grid option-grid-wide">
            {PERIOD_OPTIONS.map((m) => {
              const e = checkEligibility(me, amount, m);
              const block = firstBlock(e);
              return (
                <label key={m} className="option" data-blocked={!e.allowed || undefined}>
                  <input type="radio" name="months" value={m} checked={months === m} disabled={!e.allowed} onChange={() => setMonths(m)} />
                  <span className="figure text-xl">{m} months</span>
                  <span className="text-sm">{m} members, pot {formatOMR(potValue(amount, m))}</span>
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
              Next: summary
            </button>
          </div>
        </fieldset>
      ) : null}

      {step === 2 && amount !== null && months !== null && eligibility ? (
        <section className="flex flex-col gap-8" aria-labelledby="summary-heading">
          <div className="flex flex-col gap-1">
            <h2 id="summary-heading">Your circle: {circleTitle({ contribution: amount, months })}</h2>
            <p className="text-muted">Read this before you accept.</p>
          </div>

          <dl className="facts">
            <div>
              <dt>Each month</dt>
              <dd className="figure text-xl">{formatOMR(amount)}</dd>
            </div>
            <div>
              <dt>The pot</dt>
              <dd className="figure text-xl">{formatOMR(potValue(amount, months))}</dd>
            </div>
            <div>
              <dt>Deposit ({DEPOSIT_MONTHS} months)</dt>
              <dd className="figure text-xl text-maroon">{formatOMR(depositFor(amount))}</dd>
            </div>
            <div>
              <dt>First draw, once full</dt>
              <dd className="figure text-xl">{dateLabel({ month: firstDrawMonth(state.clock), day: DRAW_DAY })}</dd>
            </div>
          </dl>

          <ul className="summary-points">
            <li>
              <strong>Matching.</strong> Once we find {months - 1} more people who chose {formatOMR(amount)} for {months}{" "}
              months, the circle starts. We tell you when it is full.
            </li>
            <li>
              <strong>The deposit.</strong> When the circle starts, {formatOMR(depositFor(amount))} moves from your wallet
              to the bank. It is your guarantee and funds the bridge fund, and it comes back when the circle ends.
            </li>
            <li>
              <strong>The draw.</strong> On the {ordinalDay(DRAW_DAY)} of each month the bank collects from everyone,
              then a randomizer picks one member who has not won yet. They receive the pot and everyone else is
              notified. Everyone wins exactly once.
            </li>
            <li>
              <strong>Anonymous.</strong> Members see each other only by an alias, never a name.
            </li>
            <li>
              <strong>If you are short.</strong> The bridge fund covers the gap so the pot stays whole, for a{" "}
              {formatPercent(BRIDGE_FEE_RATE)} fee, repaid on your payday.
            </li>
          </ul>

          <div className="result" data-allowed={eligibility.allowed}>
            <h3>What we checked</h3>
            <ul className="reasons">
              {eligibility.reasons.map((r) => (
                <li key={r.text} data-kind={r.kind}>{r.text}</li>
              ))}
            </ul>
            <p className="text-sm text-muted">
              The pot may be at most {formatPercent(AFFORDABILITY_CAP)} of your verified salary. Simulated credit
              bureau and payroll.
            </p>
          </div>

          <label className="consent">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              I agree to pay {formatOMR(amount)} on the {ordinalDay(DRAW_DAY)} of each month for {months} months, and to
              the {formatOMR(depositFor(amount))} deposit when the circle starts.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>Back</button>
            <button type="button" className="btn btn-primary" disabled={!agreed || !eligibility.allowed} onClick={accept}>
              Accept and find members
            </button>
            {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
