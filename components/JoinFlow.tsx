"use client";

// Join: amount, then period, then a summary to accept. Every option shows the
// entry check's verdict and its reason before anyone commits.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { HowItWorks } from "@/components/HowItWorks";
import { dateLabel, formatOMR, formatPercent, ordinalDay } from "@/lib/format";
import { firstDrawMonth, monthlyCommitment, you } from "@/lib/matching";
import {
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

const STEPS = ["Amount", "Duration", "Confirm"];

export function JoinFlow({ aiOn = false }: { aiOn?: boolean }) {
  const state = useDemo();
  const hydrated = useHydrated();
  const router = useRouter();
  const me = you(state);
  const [step, setStep] = useState(0);
  const [amount, setAmount] = useState<number | null>(null);
  const [months, setMonths] = useState<number | null>(null);
  const [agreedMonthly, setAgreedMonthly] = useState(false);
  const [agreedDeposit, setAgreedDeposit] = useState(false);
  const agreed = agreedMonthly && agreedDeposit;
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

  // The 40% cap counts what you already pay in your other running circles.
  const paying = monthlyCommitment(state, me.id);
  const check = (a: number) => checkEligibility(me, a, paying);
  const anyAllowed = (a: number) => check(a).allowed;
  const eligibility = amount !== null && months !== null ? check(amount) : null;

  function accept() {
    if (amount === null || months === null) return;
    const id = joinNewCircle(amount, months);
    if (!id) {
      setError("You can't join this one. See why above.");
      return;
    }
    // Next.js keeps this page mounted (hidden) after we leave it, so start the
    // form over: the next visit to Join, e.g. "Start a new circle", begins at Amount.
    setStep(0);
    setAmount(null);
    setMonths(null);
    setAgreedMonthly(false);
    setAgreedDeposit(false);
    setError("");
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
            <span className="h2">Select how much you want to contribute</span>
            <span className="text-muted">You pay it on the {ordinalDay(DRAW_DAY)}.</span>
            <span className="deposit-note">
              Deposit: <strong>{DEPOSIT_MONTHS} times</strong> your monthly amount. You get it all back at
              the end.
            </span>
          </legend>
          <div className="option-grid">
            {AMOUNT_OPTIONS.map((a) => {
              const ok = anyAllowed(a);
              return (
                <label key={a} className="option" data-blocked={!ok || undefined}>
                  <input type="radio" name="amount" value={a} checked={amount === a} onChange={() => { setAmount(a); setMonths(null); }} />
                  <span className="figure text-xl whitespace-nowrap">{formatOMR(a)}</span>
                  {ok ? (
                    <span className="text-sm text-muted">
                      Deposit <span className="font-medium text-maroon">{formatOMR(depositFor(a))}</span>
                    </span>
                  ) : (
                    <span className="text-sm text-error">{firstBlock(check(a))}</span>
                  )}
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
              const e = check(amount);
              const block = firstBlock(e);
              return (
                <label key={m} className="option" data-blocked={!e.allowed || undefined}>
                  <input type="radio" name="months" value={m} checked={months === m} disabled={!e.allowed} onChange={() => setMonths(m)} />
                  <span className="figure text-xl">{m} months</span>
                  <span className="text-sm">Your payout: {formatOMR(potValue(amount, m))}</span>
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
              <dt>Your payout</dt>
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

          <HowItWorks amount={amount} months={months} />

          {eligibility.allowed ? null : (
            <div className="result" data-allowed="false">
              <h3>You can&apos;t join</h3>
              <ul className="reasons">
                {eligibility.reasons.map((r) => (
                  <li key={r.text} data-kind={r.kind}>{r.text}</li>
                ))}
              </ul>
            </div>
          )}

          <fieldset className="flex flex-col gap-3">
            <legend className="visually-hidden">Your agreement</legend>
            <label className="consent">
              <input type="checkbox" checked={agreedMonthly} onChange={(e) => setAgreedMonthly(e.target.checked)} />
              <span>
                I agree to contribute {formatOMR(amount)} on the {ordinalDay(DRAW_DAY)} of each month for {months}{" "}
                months, and if I cannot pay in full, Jam&apos;iya may cover the shortfall and recover it, plus a{" "}
                {formatPercent(BRIDGE_FEE_RATE)} fee, from my account.
              </span>
            </label>
            <label className="consent">
              <input type="checkbox" checked={agreedDeposit} onChange={(e) => setAgreedDeposit(e.target.checked)} />
              <span>
                I authorise Jam&apos;iya to take a one-time refundable deposit of {formatOMR(depositFor(amount))} when the
                circle starts, and to hold it until the circle ends.
              </span>
            </label>
          </fieldset>

          {aiOn ? (
            <p className="text-sm text-muted">
              Some tips on your circle page are written by AI (Claude, made by Anthropic). For this, we send Anthropic
              your first name, credit score, payday, past payments, this circle&apos;s amount and what share of your
              salary it is, and whether we covered you. Never your full name.
            </p>
          ) : null}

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
