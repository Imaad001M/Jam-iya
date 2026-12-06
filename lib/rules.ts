// Business rules for Jam'iya. Pure functions: no state, no I/O, deterministic.
// Every result carries its reasons in plain language so the UI can show the logic.

import { formatOMR, formatPercent, ordinalDay, roundOMR } from "./format.ts";
import type { Circle, Eligibility, EligibilityReason, Member, Risk, RiskBand, RiskFactor } from "./types.ts";

// --- Named constants ---------------------------------------------------------

export const AMOUNT_OPTIONS = [10, 20, 30, 50, 100, 200]; // OMR a month
export const PERIOD_OPTIONS = [3, 6, 9, 12]; // months; also the number of members

export const AFFORDABILITY_CAP = 0.4; // the monthly contribution must be <= 40% of monthly salary
export const MIN_CREDIT_SCORE = 500; // below this: cannot join
export const DEPOSIT_MONTHS = 1.5; // deposit = 1.5 months of contribution, held for the whole circle
export const DEMO_SHORT_SHARE = 0.6; // "Short next payout": the bank account covers only 40%, 60% is missing
export const BRIDGE_FEE_RATE = 0.02; // 2% flat fee on cover from the bridge fund
export const DRAW_DAY = 28; // contributions collected and the draw held on the 28th
export const DAYS_IN_MONTH = 30; // simulated calendar

// Risk score points (higher = riskier)
export const RISK_CREDIT_GOOD = 700; // at or above: +0
export const RISK_POINTS_CREDIT_FAIR = 15; // 500-699
export const RISK_POINTS_CREDIT_POOR = 30; // below 500
export const RISK_POINTS_THIN_FILE = 20; // no credit history
export const RISK_AFFORD_MID = 0.1; // contribution above 10% of income: +10
export const RISK_AFFORD_HIGH = 0.15; // above 15%: +20
export const RISK_POINTS_LATE = 5; // per late payment
export const RISK_POINTS_MISSED = 15; // per missed payment
export const RISK_HISTORY_CAP = 40;
export const RISK_POINTS_TIMING = 10; // payday falls after draw day
export const RISK_POINTS_RECEIVED = 10; // already received the pot while other factors are high
export const RISK_RECEIVED_THRESHOLD = 30; // "other factors above 30"
export const BAND_AMBER_FROM = 30; // 0-29 green
export const BAND_RED_FROM = 60; // 30-59 amber, 60-100 red
export const SUGGEST_SHARE = RISK_AFFORD_MID; // best fit: everything you pay stays at 10% of salary or less

/** When each risk factor adds points, in plain words (shown under "How we worked it out"). */
export const RISK_RULES: Record<RiskFactor["key"], string> = {
  credit: `+${RISK_POINTS_CREDIT_FAIR} if your credit score is under ${RISK_CREDIT_GOOD}, +${RISK_POINTS_THIN_FILE} if you have no score yet`,
  affordability: `+10 if the monthly amount is over ${formatPercent(RISK_AFFORD_MID)} of your salary, +20 if over ${formatPercent(RISK_AFFORD_HIGH)}`,
  history: `+${RISK_POINTS_LATE} for each late payment, +${RISK_POINTS_MISSED} for each missed one (up to ${RISK_HISTORY_CAP})`,
  timing: `+${RISK_POINTS_TIMING} if your salary comes after the ${ordinalDay(DRAW_DAY)}`,
  received: `+${RISK_POINTS_RECEIVED} if you were already paid and your other points are over ${RISK_RECEIVED_THRESHOLD}`,
};

// --- Basics -----------------------------------------------------------------

/** Pot value = contribution x number of members (one member per month). */
export function potValue(contribution: number, months: number): number {
  return roundOMR(contribution * months);
}

/** The deposit each member puts down when the circle starts. */
export function depositFor(contribution: number): number {
  return roundOMR(contribution * DEPOSIT_MONTHS);
}

/** The smallest salary that passes the affordability cap for a monthly contribution. */
export function minIncomeFor(contribution: number): number {
  return roundOMR(contribution / AFFORDABILITY_CAP);
}

export function riskBand(score: number): RiskBand {
  if (score >= BAND_RED_FROM) return "red";
  if (score >= BAND_AMBER_FROM) return "amber";
  return "green";
}

// --- Entry check ------------------------------------------------------------

type Applicant = Pick<Member, "monthlyIncome" | "creditScore">;

/**
 * Can this person join a circle of `contribution` a month? Two checks only:
 *   1. credit score at or above the minimum (thin-file: assessed on salary instead)
 *   2. the monthly contribution at most 40% of verified monthly salary
 * Payments come straight from the member's linked bank account, so there is no balance to check.
 */
/**
 * `alreadyPaying` is what the person already pays each month in their other
 * running circles: the 40% cap is on everything they pay, not one circle.
 */
export function checkEligibility(person: Applicant, contribution: number, alreadyPaying = 0): Eligibility {
  const reasons: EligibilityReason[] = [];
  let allowed = true;

  if (person.creditScore === null) {
    reasons.push({ kind: "note", text: "No credit score yet, so we checked your salary instead" });
  } else if (person.creditScore < MIN_CREDIT_SCORE) {
    allowed = false;
    reasons.push({
      kind: "block",
      text: `Credit score ${person.creditScore} is below ${MIN_CREDIT_SCORE}`,
    });
  } else {
    reasons.push({ kind: "pass", text: `Credit score ${person.creditScore} is ${MIN_CREDIT_SCORE} or more` });
  }

  // The cap is on what you pay each month, not on the payout: months do not change it.
  const limit = roundOMR(person.monthlyIncome * AFFORDABILITY_CAP);
  const cap = `${formatOMR(limit)} a month (${formatPercent(AFFORDABILITY_CAP)} of your salary)`;
  if (contribution + alreadyPaying > limit) {
    allowed = false;
    reasons.push({
      kind: "block",
      text:
        alreadyPaying > 0
          ? `You already pay ${formatOMR(alreadyPaying)} a month. Your limit is ${cap}`
          : `Over your limit of ${cap}`,
    });
  } else {
    reasons.push({
      kind: "pass",
      text:
        alreadyPaying > 0
          ? `Within your limit of ${cap}, with the ${formatOMR(alreadyPaying)} you already pay`
          : `Within your limit of ${cap}`,
    });
  }

  return { allowed, reasons };
}

/** The first plain-language block, for one-line summaries. */
export function firstBlock(e: Eligibility): string | null {
  return e.reasons.find((r) => r.kind === "block")?.text ?? null;
}

export type Suggestion = { amount: number; reasons: string[] };

/**
 * "Best fit for you" on the Join page: the largest amount you can join where
 * everything you pay a month (this circle and your other running ones) stays
 * at 10% of your salary or less, the share that adds nothing to the risk
 * score. If even the smallest amount is over 10%, the smallest amount you can
 * join. Null when no amount passes the entry check.
 */
export function suggestAmount(person: Applicant, alreadyPaying = 0): Suggestion | null {
  const allowed = AMOUNT_OPTIONS.filter((a) => checkEligibility(person, a, alreadyPaying).allowed);
  if (allowed.length === 0) return null;
  const comfortable = allowed.filter((a) => a + alreadyPaying <= person.monthlyIncome * SUGGEST_SHARE + 1e-9);
  const amount = comfortable.length > 0 ? comfortable[comfortable.length - 1] : allowed[0];
  const total = amount + alreadyPaying;
  const share = formatPercent(total / person.monthlyIncome);
  const limit = roundOMR(person.monthlyIncome * AFFORDABILITY_CAP);
  const reasons = [
    alreadyPaying > 0
      ? `With the ${formatOMR(alreadyPaying)} you already pay, you would pay ${formatOMR(total)} a month, ${share} of your salary.`
      : `${formatOMR(amount)} is ${share} of your salary.`,
    comfortable.length > 0
      ? `We suggest keeping it to ${formatPercent(SUGGEST_SHARE)} or less, so your risk score stays lower.`
      : `It is the smallest amount. Anything over ${formatPercent(SUGGEST_SHARE)} adds to your risk score.`,
    `It leaves you ${formatOMR(roundOMR(limit - total))} under your limit.`,
  ];
  return { amount, reasons };
}

// --- Risk score -------------------------------------------------------------

function creditFactor(member: Member): RiskFactor {
  const s = member.creditScore;
  const label = "Credit score";
  if (s === null) return { key: "credit", label, points: RISK_POINTS_THIN_FILE, detail: "No credit score yet" };
  if (s >= RISK_CREDIT_GOOD) return { key: "credit", label, points: 0, detail: `Credit score ${s} (${RISK_CREDIT_GOOD} or more)` };
  if (s >= MIN_CREDIT_SCORE) {
    return { key: "credit", label, points: RISK_POINTS_CREDIT_FAIR, detail: `Credit score ${s} (under ${RISK_CREDIT_GOOD})` };
  }
  return { key: "credit", label, points: RISK_POINTS_CREDIT_POOR, detail: `Credit score ${s} (under ${MIN_CREDIT_SCORE})` };
}

function affordabilityFactor(member: Member, contribution: number): RiskFactor {
  const ratio = member.monthlyIncome > 0 ? contribution / member.monthlyIncome : 1;
  let points = 0;
  if (ratio > RISK_AFFORD_HIGH) points = 20;
  else if (ratio > RISK_AFFORD_MID) points = 10;
  return {
    key: "affordability",
    label: "Amount vs salary",
    points,
    detail: `${formatOMR(contribution)} is ${formatPercent(ratio)} of your salary`,
  };
}

function historyFactor(member: Member): RiskFactor {
  const { onTime, late, missed } = member.history;
  const raw = late * RISK_POINTS_LATE + missed * RISK_POINTS_MISSED;
  const points = Math.min(raw, RISK_HISTORY_CAP);
  const capped = raw > RISK_HISTORY_CAP ? ` (counted up to ${RISK_HISTORY_CAP})` : "";
  return { key: "history", label: "Past payments", points, detail: `${onTime} on time, ${late} late, ${missed} missed${capped}` };
}

function timingFactor(member: Member): RiskFactor {
  const after = member.paydayDay > DRAW_DAY;
  return {
    key: "timing",
    label: "Payday",
    points: after ? RISK_POINTS_TIMING : 0,
    detail: `Salary comes on the ${ordinalDay(member.paydayDay)}, ${after ? "after" : "before"} the ${ordinalDay(DRAW_DAY)}`,
  };
}

/**
 * Risk score 0-100 (higher = riskier) with every contributing factor.
 * `received`: the member has already won the pot in this circle. That only adds
 * risk when the other factors are already high (less reason to keep paying).
 */
export function riskScore(member: Member, contribution: number, received: boolean): Risk {
  const factors: RiskFactor[] = [creditFactor(member), affordabilityFactor(member, contribution), historyFactor(member), timingFactor(member)];
  const base = factors.reduce((sum, f) => sum + f.points, 0);
  const applies = received && base > RISK_RECEIVED_THRESHOLD;
  factors.push({
    key: "received",
    label: "Already paid out",
    points: applies ? RISK_POINTS_RECEIVED : 0,
    detail: received
      ? applies
        ? `Already got paid, and the other points add up to ${base} (over ${RISK_RECEIVED_THRESHOLD})`
        : `Already got paid; the other points add up to ${base} (not over ${RISK_RECEIVED_THRESHOLD})`
      : "Not paid out yet",
  });
  const score = Math.max(0, Math.min(100, base + (applies ? RISK_POINTS_RECEIVED : 0)));
  return { score, band: riskBand(score), factors };
}

export function riskInCircle(member: Member, circle: Circle): Risk {
  return riskScore(member, circle.contribution, circle.winners.includes(member.id));
}

// --- Bridge cover -----------------------------------------------------------

/** How much is missing when the demo switch makes a member short on draw day. */
export function demoShortfall(contribution: number): number {
  return roundOMR(contribution * DEMO_SHORT_SHARE);
}

export function bridgeFee(amount: number): number {
  return roundOMR(amount * BRIDGE_FEE_RATE);
}
