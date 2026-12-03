// Read-only helpers for showing a circle's timeline. Pure functions.

import { circleLength, riskInCircle } from "./rules.ts";
import type { Circle, ContributionStatus, DemoState, Member, Risk } from "./types.ts";

/** A contribution cell: a recorded status, or not due yet. */
export type CellStatus = ContributionStatus | "upcoming";

export type PayoutState = "received" | "current" | "upcoming";

export type TimelineRow = {
  member: Member;
  payoutMonth: number; // month index this member receives the pot
  payout: PayoutState;
  risk: Risk;
  cells: CellStatus[]; // one per month of the circle, index = month - startMonth
};

/** Month indexes the circle runs for, e.g. [0, 1, 2, 3, 4, 5]. */
export function circleMonths(circle: Circle): number[] {
  return Array.from({ length: circleLength(circle) }, (_, i) => circle.startMonth + i);
}

/** Status of one member's contribution in one month. */
export function contributionStatus(state: DemoState, circle: Circle, memberId: string, month: number): CellStatus {
  const record = state.contributions.find(
    (c) => c.circleId === circle.id && c.memberId === memberId && c.month === month,
  );
  if (record) return record.status;
  // No record yet: due now if it is this month (or a past month not yet settled), otherwise not due yet.
  return month <= circle.currentMonth ? "pending" : "upcoming";
}

export function payoutState(circle: Circle, payoutMonth: number): PayoutState {
  if (payoutMonth < circle.currentMonth) return "received";
  if (payoutMonth === circle.currentMonth) return "current";
  return "upcoming";
}

/** Rows in payout order, each with risk and a status per month. */
export function timelineRows(state: DemoState, circle: Circle): TimelineRow[] {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const months = circleMonths(circle);
  return circle.payoutOrder.flatMap((id, index) => {
    const member = byId.get(id);
    if (!member) return [];
    const payoutMonth = circle.startMonth + index;
    return [
      {
        member,
        payoutMonth,
        payout: payoutState(circle, payoutMonth),
        risk: riskInCircle(member, circle),
        cells: months.map((m) => contributionStatus(state, circle, id, m)),
      },
    ];
  });
}

/** Who receives the pot this month, if the circle is still running. */
export function currentRecipient(state: DemoState, circle: Circle): Member | null {
  const id = circle.payoutOrder[circle.currentMonth - circle.startMonth];
  return state.members.find((m) => m.id === id) ?? null;
}

/** True once every member has received the pot. */
export function isComplete(circle: Circle): boolean {
  return circle.currentMonth - circle.startMonth >= circleLength(circle);
}
