// The bank's view of the demo: escrow, circles at risk, advance revenue and the
// thin-file credit-building path. Pure functions over DemoState; every figure
// that could raise a question carries its reason in plain language.

import { formatOMR, monthLabel, ordinalDay, roundOMR } from "./format.ts";
import { potValue, riskInCircle, suggestOrder } from "./rules.ts";
import { demoMonth, isRunning } from "./simulate.ts";
import type { BridgeAdvance, Circle, DemoState, Member } from "./types.ts";

export type CircleHealth = {
  circle: Circle;
  running: boolean;
  atRisk: boolean;
  reasons: string[]; // why it is at risk; empty when on track
};

/**
 * A running circle is at risk when, this month, any of these hold:
 *   - a member is short and their bridge advance offer is still unanswered
 *   - a member missed the contribution in the month just settled
 *   - a red-band member still waits for the pot, and the suggested order
 *     would move them later but has not been applied
 */
export function circleHealth(state: DemoState, circle: Circle): CircleHealth {
  const month = demoMonth(state);
  const running = isRunning(circle, month);
  if (!running) return { circle, running, atRisk: false, reasons: [] };

  const byId = new Map(state.members.map((m) => [m.id, m]));
  const name = (id: string) => byId.get(id)?.name ?? id;
  const reasons: string[] = [];

  for (const a of state.advances) {
    if (a.circleId === circle.id && a.month === month && a.status === "offered") {
      reasons.push(
        `${name(a.memberId)} is ${formatOMR(a.amount)} short before the ${ordinalDay(circle.dueDay)}, and the bridge advance is not accepted yet`,
      );
    }
  }

  for (const c of state.contributions) {
    if (c.circleId === circle.id && c.month === month - 1 && c.status === "missed") {
      reasons.push(`${name(c.memberId)} missed the ${monthLabel(c.month)} contribution`);
    }
  }

  const suggested = suggestOrder(circle, state.members);
  for (const move of suggested.moves) {
    const member = byId.get(move.memberId);
    if (!member || move.to <= move.from) continue;
    const risk = riskInCircle(member, circle);
    if (risk.band !== "red") continue;
    reasons.push(
      `${member.name} (risk ${risk.score}, red) receives in ${monthLabel(circle.startMonth + move.from)}, ahead of safer members. The suggested order is not applied yet`,
    );
  }

  return { circle, running, atRisk: reasons.length > 0, reasons };
}

export type ThinFileMember = {
  member: Member;
  circles: Circle[];
  onTime: number; // on-time payments recorded through circles
  late: number;
  missed: number;
};

/** Members with no credit score who are in at least one circle, with the record they are building. */
export function thinFilePath(state: DemoState): ThinFileMember[] {
  return state.members.flatMap((member) => {
    if (member.creditScore !== null) return [];
    const circles = state.circles.filter((c) => c.memberIds.includes(member.id));
    if (circles.length === 0) return [];
    const mine = state.contributions.filter((c) => c.memberId === member.id);
    const repaid = state.advances.filter((a) => a.memberId === member.id && a.status === "repaid").length;
    return [
      {
        member,
        circles,
        onTime: mine.filter((c) => c.status === "paid").length + repaid,
        late: mine.filter((c) => c.status === "late").length,
        missed: mine.filter((c) => c.status === "missed").length,
      },
    ];
  });
}

export type BankSummary = {
  month: number;
  activeCircles: number;
  membersInCircles: number;
  heldThisMonth: number; // pots of running circles, held by the bank until payout
  collectedToDate: number; // contributions collected in settled months (paid, late or bridged), all paid out
  circlesAtRisk: number;
  health: CircleHealth[];
  advances: BridgeAdvance[];
  advanceRevenue: number; // fees on accepted and repaid advances
  advancedToDate: number;
  outstanding: number; // accepted, not yet repaid: amount + fee
  thinFile: ThinFileMember[];
};

export function bankSummary(state: DemoState): BankSummary {
  const month = demoMonth(state);
  const running = state.circles.filter((c) => isRunning(c, month));
  const circleById = new Map(state.circles.map((c) => [c.id, c]));

  // Settled months only: a bridge accepted this month is collected on the due day.
  const collected = state.contributions.filter(
    (c) => c.month < month && (c.status === "paid" || c.status === "late" || c.status === "bridged"),
  );
  const collectedToDate = roundOMR(collected.reduce((sum, c) => sum + (circleById.get(c.circleId)?.contribution ?? 0), 0));

  const taken = state.advances.filter((a) => a.status === "accepted" || a.status === "repaid");
  const health = state.circles.map((c) => circleHealth(state, c));

  return {
    month,
    activeCircles: running.length,
    membersInCircles: new Set(running.flatMap((c) => c.memberIds)).size,
    heldThisMonth: roundOMR(running.reduce((sum, c) => sum + potValue(c), 0)),
    collectedToDate,
    circlesAtRisk: health.filter((h) => h.atRisk).length,
    health,
    advances: state.advances,
    advanceRevenue: roundOMR(taken.reduce((sum, a) => sum + a.fee, 0)),
    advancedToDate: roundOMR(taken.reduce((sum, a) => sum + a.amount, 0)),
    outstanding: roundOMR(
      state.advances.filter((a) => a.status === "accepted").reduce((sum, a) => sum + a.amount + a.fee, 0),
    ),
    thinFile: thinFilePath(state),
  };
}
