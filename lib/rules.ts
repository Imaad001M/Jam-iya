// Business rules for Jam'iya. Pure functions: no state, no I/O, deterministic.
// Every result carries its reasons in plain language so the UI can show the logic.

import { formatOMR, formatPercent, ordinalDay, roundOMR } from "./format.ts";
import type { Circle, Eligibility, EligibilityReason, Member, Risk, RiskBand, RiskFactor } from "./types.ts";

// --- Named constants ---------------------------------------------------------

export const AMOUNT_OPTIONS = [10, 20, 30, 50, 100, 200]; // OMR a month
export const PERIOD_OPTIONS = [3, 6, 9, 12]; // months; also the number of members

export const AFFORDABILITY_CAP = 0.4; // pot value must be <= 40% of monthly income
export const MIN_CREDIT_SCORE = 500; // below this: cannot join
export const DEPOSIT_MONTHS = 1.5; // deposit = 1.5 months of contribution, held for the whole circle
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

// --- Basics -----------------------------------------------------------------

/** Pot value = contribution x number of members (one member per month). */
export function potValue(contribution: number, months: number): number {
  return roundOMR(contribution * months);
}

/** The deposit each member puts down when the circle starts. */
export function depositFor(contribution: number): number {
  return roundOMR(contribution * DEPOSIT_MONTHS);
}

/** The smallest income that passes the affordability cap for a pot. */
export function minIncomeForPot(pot: number): number {
  return roundOMR(pot / AFFORDABILITY_CAP);
}

export function riskBand(score: number): RiskBand {
  if (score >= BAND_RED_FROM) return "red";
  if (score >= BAND_AMBER_FROM) return "amber";
  return "green";
}

// --- Entry check ------------------------------------------------------------

type Applicant = Pick<Member, "monthlyIncome" | "creditScore" | "walletBalance" | "history">;

/**
 * Can this person join a circle of `contribution` a month for `months` months?
 *   1. credit score at or above the minimum (thin-file: assessed on salary instead)
 *   2. pot at most 40% of verified monthly income
 *   3. wallet covers the 1.5-month deposit
 */
export function checkEligibility(person: Applicant, contribution: number, months: number): Eligibility {
  const reasons: EligibilityReason[] = [];
  let allowed = true;

  if (person.creditScore === null) {
    reasons.push({
      kind: "note",
      text: `Thin-file: assessed on verified salary (${formatOMR(person.monthlyIncome)}) instead of a credit score`,
    });
  } else if (person.creditScore < MIN_CREDIT_SCORE) {
    allowed = false;
    reasons.push({
      kind: "block",
      text: `Blocked: credit score below minimum (${person.creditScore} is under ${MIN_CREDIT_SCORE})`,
    });
  } else {
    reasons.push({ kind: "pass", text: `Credit score ${person.creditScore} meets the minimum of ${MIN_CREDIT_SCORE}` });
  }

  const pot = potValue(contribution, months);
  const limit = roundOMR(person.monthlyIncome * AFFORDABILITY_CAP);
  if (pot > limit) {
    allowed = false;
    reasons.push({
      kind: "block",
      text: `Blocked: pot ${formatOMR(pot)} is above ${formatPercent(AFFORDABILITY_CAP)} of income ${formatOMR(person.monthlyIncome)} (limit ${formatOMR(limit)}). It needs an income of at least ${formatOMR(minIncomeForPot(pot))}`,
    });
  } else {
    reasons.push({
      kind: "pass",
      text: `Pot ${formatOMR(pot)} is within ${formatPercent(AFFORDABILITY_CAP)} of income ${formatOMR(person.monthlyIncome)} (limit ${formatOMR(limit)})`,
    });
  }

  const deposit = depositFor(contribution);
  if (person.walletBalance < deposit) {
    allowed = false;
    reasons.push({
      kind: "block",
      text: `Blocked: the ${formatOMR(deposit)} deposit is more than the wallet balance of ${formatOMR(person.walletBalance)}`,
    });
  } else {
    reasons.push({ kind: "pass", text: `Wallet ${formatOMR(person.walletBalance)} covers the ${formatOMR(deposit)} deposit` });
  }

  return { allowed, reasons };
}

/** The first plain-language block, for one-line summaries. */
export function firstBlock(e: Eligibility): string | null {
  return e.reasons.find((r) => r.kind === "block")?.text ?? null;
}

// --- Risk score -------------------------------------------------------------

function creditFactor(member: Member): RiskFactor {
  const s = member.creditScore;
  const label = "Credit history";
  if (s === null) return { key: "credit", label, points: RISK_POINTS_THIN_FILE, detail: "No credit history yet (thin-file)" };
  if (s >= RISK_CREDIT_GOOD) return { key: "credit", label, points: 0, detail: `Credit score ${s} is ${RISK_CREDIT_GOOD} or above` };
  if (s >= MIN_CREDIT_SCORE) {
    return { key: "credit", label, points: RISK_POINTS_CREDIT_FAIR, detail: `Credit score ${s} is between ${MIN_CREDIT_SCORE} and ${RISK_CREDIT_GOOD - 1}` };
  }
  return { key: "credit", label, points: RISK_POINTS_CREDIT_POOR, detail: `Credit score ${s} is below ${MIN_CREDIT_SCORE}` };
}

function affordabilityFactor(member: Member, contribution: number): RiskFactor {
  const ratio = member.monthlyIncome > 0 ? contribution / member.monthlyIncome : 1;
  let points = 0;
  if (ratio > RISK_AFFORD_HIGH) points = 20;
  else if (ratio > RISK_AFFORD_MID) points = 10;
  return {
    key: "affordability",
    label: "Affordability",
    points,
    detail: `${formatOMR(contribution)} a month is ${formatPercent(ratio)} of income ${formatOMR(member.monthlyIncome)}`,
  };
}

function historyFactor(member: Member): RiskFactor {
  const { onTime, late, missed } = member.history;
  const raw = late * RISK_POINTS_LATE + missed * RISK_POINTS_MISSED;
  const points = Math.min(raw, RISK_HISTORY_CAP);
  const capped = raw > RISK_HISTORY_CAP ? `, capped at ${RISK_HISTORY_CAP}` : "";
  return { key: "history", label: "Payment history", points, detail: `${onTime} on time, ${late} late, ${missed} missed${capped}` };
}

function timingFactor(member: Member): RiskFactor {
  const after = member.paydayDay > DRAW_DAY;
  return {
    key: "timing",
    label: "Payday timing",
    points: after ? RISK_POINTS_TIMING : 0,
    detail: `Salary lands on the ${ordinalDay(member.paydayDay)}, ${after ? "after" : "before"} the ${ordinalDay(DRAW_DAY)} draw day`,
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
    label: "Already received",
    points: applies ? RISK_POINTS_RECEIVED : 0,
    detail: received
      ? applies
        ? `Has received the pot and other factors total ${base}, above ${RISK_RECEIVED_THRESHOLD}`
        : `Has received the pot; other factors total ${base}, not above ${RISK_RECEIVED_THRESHOLD}`
      : "Has not received the pot yet",
  });
  const score = Math.max(0, Math.min(100, base + (applies ? RISK_POINTS_RECEIVED : 0)));
  return { score, band: riskBand(score), factors };
}

export function riskInCircle(member: Member, circle: Circle): Risk {
  return riskScore(member, circle.contribution, circle.winners.includes(member.id));
}

// --- Bridge cover -----------------------------------------------------------

/** The cover a member needs on draw day, or 0. */
export function shortfall(member: Member, contribution: number): number {
  return member.walletBalance >= contribution ? 0 : roundOMR(contribution - Math.max(0, member.walletBalance));
}

export function bridgeFee(amount: number): number {
  return roundOMR(amount * BRIDGE_FEE_RATE);
}
