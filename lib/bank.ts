// The bank's view of the demo: escrow, matching, circles at risk, bridge
// revenue and the thin-file credit-building path. Pure functions over
// DemoState; every figure that could raise a question carries its reason.

import { formatOMR, ordinalDay, monthLabel, roundOMR } from "./format.ts";
import { potValue, riskInCircle } from "./rules.ts";
import type { Circle, DemoState, Member } from "./types.ts";

export type CircleHealth = { circle: Circle; atRisk: boolean; reasons: string[] };

/**
 * An active circle is at risk while any of these hold:
 *   - a member has bridge cover still to repay
 *   - a member who has already received the pot is in the red band
 */
export function circleHealth(state: DemoState, circle: Circle): CircleHealth {
  if (circle.status !== "active") return { circle, atRisk: false, reasons: [] };
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const alias = (id: string) => circle.aliases[id] ?? "A member";
  const reasons: string[] = [];

  for (const a of state.advances) {
    if (a.circleId === circle.id && a.status === "active") {
      reasons.push(
        `${alias(a.memberId)} has ${formatOMR(a.amount + a.fee)} of bridge cover to repay on the ${ordinalDay(a.repayOn)} of ${monthLabel(a.repayMonth)}`,
      );
    }
  }
  for (const id of circle.winners) {
    const m = byId.get(id);
    if (!m) continue;
    const risk = riskInCircle(m, circle);
    if (risk.band === "red") reasons.push(`${alias(id)} has received the pot and is high risk (${risk.score}, red)`);
  }
  return { circle, atRisk: reasons.length > 0, reasons };
}

export type ThinFileMember = { member: Member; alias: string; circle: Circle; onTime: number; bridged: number };

/** Members with no credit score, building a payment record through their circles. */
export function thinFilePath(state: DemoState): ThinFileMember[] {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  return state.circles.flatMap((circle) =>
    circle.memberIds.flatMap((id) => {
      const member = byId.get(id);
      if (!member || member.creditScore !== null || circle.status === "forming") return [];
      const mine = state.contributions.filter((c) => c.circleId === circle.id && c.memberId === id);
      return [
        {
          member,
          alias: circle.aliases[id] ?? id,
          circle,
          onTime: mine.filter((c) => c.status === "paid").length,
          bridged: mine.filter((c) => c.status === "bridged").length,
        },
      ];
    }),
  );
}

export function bankSummary(state: DemoState) {
  const active = state.circles.filter((c) => c.status === "active");
  const forming = state.circles.filter((c) => c.status === "forming");
  const byCircle = new Map(state.circles.map((c) => [c.id, c]));
  const health = state.circles.map((c) => circleHealth(state, c));

  const collected = roundOMR(
    state.contributions.reduce((sum, c) => sum + (byCircle.get(c.circleId)?.contribution ?? 0), 0),
  );
  const paidOut = roundOMR(state.circles.reduce((sum, c) => sum + c.winners.length * potValue(c.contribution, c.months), 0));
  const draws = state.circles.reduce((sum, c) => sum + c.winners.length, 0);

  return {
    clock: state.clock,
    activeCircles: active.length,
    formingCircles: forming.length,
    waitingSeats: forming.reduce((sum, c) => sum + (c.months - c.memberIds.length), 0),
    membersInCircles: new Set(active.flatMap((c) => c.memberIds)).size,
    depositsHeld: roundOMR(state.deposits.filter((d) => d.status === "held").reduce((s, d) => s + d.amount, 0)),
    collected,
    paidOut,
    draws,
    notified: state.circles.reduce((sum, c) => sum + c.winners.length * (c.memberIds.length - 1), 0),
    circlesAtRisk: health.filter((h) => h.atRisk).length,
    health,
    advanceRevenue: roundOMR(state.advances.reduce((s, a) => s + a.fee, 0)),
    advanced: roundOMR(state.advances.reduce((s, a) => s + a.amount, 0)),
    outstanding: roundOMR(state.advances.filter((a) => a.status === "active").reduce((s, a) => s + a.amount + a.fee, 0)),
    thinFile: thinFilePath(state),
  };
}

export type BankSummary = ReturnType<typeof bankSummary>;
