// Business rules for Jam'iya. Pure functions: no state, no I/O, deterministic.
// Every result carries its reasons in plain language so the UI can show the logic.

import { formatOMR, formatPercent, monthLabel, ordinalDay, roundOMR } from "./format.ts";
import type {
  BridgeAdvance,
  Circle,
  Contribution,
  Eligibility,
  EligibilityReason,
  Member,
  OrderMove,
  Risk,
  RiskBand,
  RiskFactor,
  SuggestedOrder,
} from "./types.ts";

// --- Named constants ---------------------------------------------------------

export const AFFORDABILITY_CAP = 0.4; // pot value must be <= 40% of member's monthly income
export const MIN_CREDIT_SCORE = 500; // below this: cannot join
export const BRIDGE_FEE_RATE = 0.02; // 2% flat fee on the advance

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
export const RISK_POINTS_TIMING = 10; // payday falls after the due date
export const RISK_POINTS_EARLY_PAYOUT = 10; // receives early while other factors are high
export const RISK_EARLY_THRESHOLD = 30; // "other factors above 30"
export const BAND_AMBER_FROM = 30; // 0-29 green
export const BAND_RED_FROM = 60; // 30-59 amber, 60-100 red

// --- Basics -----------------------------------------------------------------

/** Pot value = contribution x number of members. */
export function potValue(circle: Pick<Circle, "contribution" | "memberIds">): number {
  return roundOMR(circle.contribution * circle.memberIds.length);
}

/** Number of months a circle runs: one payout per member. */
export function circleLength(circle: Pick<Circle, "memberIds">): number {
  return circle.memberIds.length;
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

/**
 * Can this member join this circle?
 * The pot is measured with the member counted in: if they are not yet in
 * `circle.memberIds`, joining adds one seat (and one more contribution) to the pot.
 */
export function checkEligibility(member: Member, circle: Circle): Eligibility {
  const reasons: EligibilityReason[] = [];
  let allowed = true;

  // 1. Credit score, or thin-file assessment
  if (member.creditScore === null) {
    const { onTime, late, missed } = member.history;
    reasons.push({
      kind: "note",
      text: `Thin-file: assessed on verified salary (${formatOMR(member.monthlyIncome)}) and payment history (${onTime} on time, ${late} late, ${missed} missed)`,
    });
  } else if (member.creditScore < MIN_CREDIT_SCORE) {
    allowed = false;
    reasons.push({
      kind: "block",
      text: `Blocked: credit score below minimum (${member.creditScore} is under ${MIN_CREDIT_SCORE})`,
    });
  } else {
    reasons.push({
      kind: "pass",
      text: `Credit score ${member.creditScore} meets the minimum of ${MIN_CREDIT_SCORE}`,
    });
  }

  // 2. Affordability cap: pot <= 40% of monthly income
  const joining = !circle.memberIds.includes(member.id);
  const seats = joining ? circle.memberIds.length + 1 : circle.memberIds.length;
  const seatNote = joining ? "with their seat added, " : "";
  const pot = roundOMR(circle.contribution * seats);
  const limit = roundOMR(member.monthlyIncome * AFFORDABILITY_CAP);
  if (pot > limit) {
    allowed = false;
    reasons.push({
      kind: "block",
      text: `Blocked: ${seatNote}pot ${formatOMR(pot)} is above ${formatPercent(AFFORDABILITY_CAP)} of income ${formatOMR(member.monthlyIncome)} (limit ${formatOMR(limit)}). This pot needs an income of at least ${formatOMR(minIncomeForPot(pot))}`,
    });
  } else {
    reasons.push({
      kind: "pass",
      text: `${joining ? "With their seat added, pot" : "Pot"} ${formatOMR(pot)} is within ${formatPercent(AFFORDABILITY_CAP)} of income ${formatOMR(member.monthlyIncome)} (limit ${formatOMR(limit)})`,
    });
  }

  return { allowed, reasons };
}

// --- Risk score -------------------------------------------------------------

function creditFactor(member: Member): RiskFactor {
  const s = member.creditScore;
  if (s === null) {
    return {
      key: "credit",
      label: "Credit history",
      points: RISK_POINTS_THIN_FILE,
      detail: "No credit history yet (thin-file)",
    };
  }
  if (s >= RISK_CREDIT_GOOD) {
    return { key: "credit", label: "Credit history", points: 0, detail: `Credit score ${s} is ${RISK_CREDIT_GOOD} or above` };
  }
  if (s >= MIN_CREDIT_SCORE) {
    return {
      key: "credit",
      label: "Credit history",
      points: RISK_POINTS_CREDIT_FAIR,
      detail: `Credit score ${s} is between ${MIN_CREDIT_SCORE} and ${RISK_CREDIT_GOOD - 1}`,
    };
  }
  return {
    key: "credit",
    label: "Credit history",
    points: RISK_POINTS_CREDIT_POOR,
    detail: `Credit score ${s} is below ${MIN_CREDIT_SCORE}`,
  };
}

function affordabilityFactor(member: Member, circle: Circle): RiskFactor {
  const ratio = member.monthlyIncome > 0 ? circle.contribution / member.monthlyIncome : 1;
  const share = `${formatOMR(circle.contribution)} a month is ${formatPercent(ratio)} of income ${formatOMR(member.monthlyIncome)}`;
  let points = 0;
  if (ratio > RISK_AFFORD_HIGH) points = 20;
  else if (ratio > RISK_AFFORD_MID) points = 10;
  return { key: "affordability", label: "Affordability", points, detail: share };
}

function historyFactor(member: Member): RiskFactor {
  const { onTime, late, missed } = member.history;
  const raw = late * RISK_POINTS_LATE + missed * RISK_POINTS_MISSED;
  const points = Math.min(raw, RISK_HISTORY_CAP);
  const capped = raw > RISK_HISTORY_CAP ? `, capped at ${RISK_HISTORY_CAP}` : "";
  return {
    key: "history",
    label: "Payment history",
    points,
    detail: `${onTime} on time, ${late} late, ${missed} missed${capped}`,
  };
}

function timingFactor(member: Member, circle: Circle): RiskFactor {
  const after = member.paydayDay > circle.dueDay;
  return {
    key: "timing",
    label: "Payday timing",
    points: after ? RISK_POINTS_TIMING : 0,
    detail: after
      ? `Salary lands on the ${ordinalDay(member.paydayDay)}, after the ${ordinalDay(circle.dueDay)} due date`
      : `Salary lands on the ${ordinalDay(member.paydayDay)}, before the ${ordinalDay(circle.dueDay)} due date`,
  };
}

/** True when a payout position falls in the first third of the order. */
export function isEarlyPosition(position: number, circleSize: number): boolean {
  return position >= 0 && position < circleSize / 3;
}

/**
 * Risk score 0-100 (higher = riskier) with every contributing factor.
 * `position` is the member's index in the payout order (0 = receives first).
 */
export function riskScore(member: Member, circle: Circle, position: number): Risk {
  const factors: RiskFactor[] = [
    creditFactor(member),
    affordabilityFactor(member, circle),
    historyFactor(member),
    timingFactor(member, circle),
  ];
  const base = factors.reduce((sum, f) => sum + f.points, 0);

  // Early payout is only a risk when the member is already risky:
  // once they have the pot, the incentive to keep paying drops.
  if (isEarlyPosition(position, circleLength(circle)) && base > RISK_EARLY_THRESHOLD) {
    factors.push({
      key: "position",
      label: "Payout position",
      points: RISK_POINTS_EARLY_PAYOUT,
      detail: `Receives the pot in ${monthLabel(position)}, early in the order, while other factors add up to ${base}`,
    });
  }

  const total = factors.reduce((sum, f) => sum + f.points, 0);
  const score = Math.max(0, Math.min(100, total));
  return { score, band: riskBand(score), factors };
}

/** Risk at the member's current place in the circle's payout order. */
export function riskInCircle(member: Member, circle: Circle): Risk {
  return riskScore(member, circle, circle.payoutOrder.indexOf(member.id));
}

// --- Suggested payout order -------------------------------------------------

/** How many payouts have already happened (those slots cannot move). */
export function payoutsMade(circle: Circle): number {
  return Math.max(0, Math.min(circle.payoutOrder.length, circle.currentMonth - circle.startMonth));
}

/**
 * Safer members receive first, riskier members later.
 * Members are ranked by risk without the payout-position factor (the order is
 * what we are choosing). Slots already paid out stay where they are. Ties keep
 * their current order.
 */
export function suggestOrder(circle: Circle, members: Member[]): SuggestedOrder {
  const byId = new Map(members.map((m) => [m.id, m]));
  const locked = payoutsMade(circle);
  const fixed = circle.payoutOrder.slice(0, locked);
  const open = circle.payoutOrder.slice(locked);

  // Position -1 means "not early", so the score is the base risk only.
  const baseRisk = (id: string) => {
    const m = byId.get(id);
    return m ? riskScore(m, circle, -1).score : 0;
  };

  const ranked = open
    .map((id, i) => ({ id, i, risk: baseRisk(id) }))
    .sort((a, b) => a.risk - b.risk || a.i - b.i);

  const order = [...fixed, ...ranked.map((r) => r.id)];

  const moves: OrderMove[] = [];
  order.forEach((id, to) => {
    const from = circle.payoutOrder.indexOf(id);
    if (from === to) return;
    const risk = baseRisk(id);
    const name = byId.get(id)?.name ?? id;
    const direction = to > from ? "later" : "earlier";
    const why =
      to > from
        ? `risk ${risk} (${riskBand(risk)}) is higher than members now ahead of them`
        : `risk ${risk} (${riskBand(risk)}) is lower than members who were ahead`;
    moves.push({
      memberId: id,
      from,
      to,
      reason: `${name} moves ${direction}, from ${monthLabel(from)} to ${monthLabel(to)}: ${why}`,
    });
  });

  return { order, moves, locked };
}

// --- Bridge advance ---------------------------------------------------------

/** Is a contribution due from this member in this month? */
export function isContributionDue(member: Member, circle: Circle, month: number): boolean {
  return (
    circle.memberIds.includes(member.id) &&
    month >= circle.startMonth &&
    month < circle.startMonth + circleLength(circle)
  );
}

/**
 * Offer a short advance when a member is short before the due date and their
 * salary only lands after it. The advance covers the shortfall, costs a flat
 * fee and is repaid on their payday. Returns null when no advance is needed.
 */
export function maybeOfferBridge(member: Member, circle: Circle, month: number): BridgeAdvance | null {
  if (!isContributionDue(member, circle, month)) return null;
  const shortfall = roundOMR(circle.contribution - member.walletBalance);
  if (shortfall <= 0) return null;
  if (member.paydayDay <= circle.dueDay) return null; // salary arrives in time, no gap to bridge
  return {
    memberId: member.id,
    circleId: circle.id,
    month,
    amount: shortfall,
    fee: roundOMR(shortfall * BRIDGE_FEE_RATE),
    repayOn: member.paydayDay,
    status: "offered",
  };
}

/** Plain-language summary of a bridge offer. */
export function bridgeReason(advance: BridgeAdvance, member: Member, circle: Circle): string {
  return `${member.name} is ${formatOMR(advance.amount)} short of the ${formatOMR(circle.contribution)} due on the ${ordinalDay(circle.dueDay)}. Salary lands on the ${ordinalDay(advance.repayOn)}, so the bank covers the gap for a fee of ${formatOMR(advance.fee)} (${formatPercent(BRIDGE_FEE_RATE)}), repaid on payday`;
}

/**
 * Accept an offer: the advance becomes accepted and the member's contribution
 * for that month is marked bridged, so the pot stays whole.
 */
export function acceptBridge(
  advance: BridgeAdvance,
  contributions: Contribution[],
): { advance: BridgeAdvance; contributions: Contribution[] } {
  const accepted: BridgeAdvance = { ...advance, status: "accepted" };
  let found = false;
  const next = contributions.map((c) => {
    if (c.circleId === advance.circleId && c.memberId === advance.memberId && c.month === advance.month) {
      found = true;
      return { ...c, status: "bridged" as const };
    }
    return c;
  });
  if (!found) {
    next.push({ circleId: advance.circleId, memberId: advance.memberId, month: advance.month, status: "bridged" });
  }
  return { advance: accepted, contributions: next };
}
