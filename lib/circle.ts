// Read-only helpers for showing a circle's timeline. Pure functions.

import { checkEligibility, circleLength, riskInCircle, suggestOrder } from "./rules.ts";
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

// --- Building a new circle (Screen 1) -----------------------------------------

export type CircleDraft = {
  name: string;
  contribution: number;
  dueDay: number;
  memberIds: string[];
};

export type DraftProblem = { field: "name" | "contribution" | "dueDay" | "members"; text: string };

/** What stops a draft from becoming a circle, in plain language. Empty = ready. */
export function draftProblems(draft: CircleDraft, members: Member[]): DraftProblem[] {
  const problems: DraftProblem[] = [];
  if (!draft.name.trim()) problems.push({ field: "name", text: "Give the circle a name" });
  if (!(draft.contribution > 0)) problems.push({ field: "contribution", text: "Enter a monthly contribution above OMR 0.000" });
  if (!Number.isInteger(draft.dueDay) || draft.dueDay < 1 || draft.dueDay > 28) {
    problems.push({ field: "dueDay", text: "Pick a due day from the 1st to the 28th" });
  }
  if (draft.memberIds.length < 2) {
    problems.push({ field: "members", text: "Choose at least 2 members" });
  } else {
    const probe = { ...emptyCircle(), contribution: draft.contribution, dueDay: draft.dueDay, memberIds: draft.memberIds };
    const blocked = members.filter((m) => draft.memberIds.includes(m.id) && !checkEligibility(m, probe).allowed);
    if (blocked.length > 0) {
      problems.push({ field: "members", text: `Remove blocked members: ${blocked.map((m) => m.name).join(", ")}` });
    }
  }
  return problems;
}

function emptyCircle(): Circle {
  return { id: "draft", name: "", contribution: 0, memberIds: [], payoutOrder: [], dueDay: 27, startMonth: 0, currentMonth: 0 };
}

/**
 * Turn a valid draft into a circle that starts at the current simulated month.
 * The payout order is the suggested one: safer members receive first.
 */
export function buildCircle(draft: CircleDraft, members: Member[], id: string, month: number): Circle {
  const base: Circle = {
    id,
    name: draft.name.trim(),
    contribution: draft.contribution,
    memberIds: [...draft.memberIds],
    payoutOrder: [...draft.memberIds],
    dueDay: draft.dueDay,
    startMonth: month,
    currentMonth: month,
  };
  return { ...base, payoutOrder: suggestOrder(base, members).order };
}

/** The next free id for a new circle: circle-3, circle-4, … (deterministic). */
export function nextCircleId(circles: Circle[]): string {
  const taken = new Set(circles.map((c) => c.id));
  let n = circles.length + 1;
  while (taken.has(`circle-${n}`)) n++;
  return `circle-${n}`;
}

/** Where a circle is in its own run: "Payout 2 of 6", or "Complete". */
export function circleProgress(circle: Circle): string {
  if (isComplete(circle)) return "Complete";
  return `Payout ${circle.currentMonth - circle.startMonth + 1} of ${circleLength(circle)}`;
}
