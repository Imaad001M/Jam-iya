// Fast-forward: settle the current month and move the simulated clock on.
// Pure and deterministic: the same state always gives the same next state.
//
// Settling month m, for each member, in day-of-month order:
//   - salary lands on payday (full verified salary, simulated)
//   - each circle collects on its due day:
//       bridged  -> the bank's advance covers the shortfall; pot stays whole
//       scripted late, or short with salary still to come -> paid late
//       enough in the wallet -> paid on time
//       short with no salary coming -> missed
//   - an accepted bridge is repaid on payday, with its fee
// Then each running circle pays its pot to this month's recipient.
// Entering month m + 1: scripted wallet shortfalls apply and bridge offers
// are made to anyone short before their due date.

import { formatOMR, ordinalDay, roundOMR } from "./format.ts";
import { circleLength, maybeOfferBridge, riskInCircle } from "./rules.ts";
import type { BridgeAdvance, Circle, Contribution, ContributionStatus, DemoEvent, DemoState, Member } from "./types.ts";

/** The shared simulated clock: the month every running circle is in. */
export function demoMonth(state: DemoState): number {
  return state.circles.reduce((max, c) => Math.max(max, c.currentMonth), 0);
}

/** Is this circle collecting and paying out in month m? */
export function isRunning(circle: Circle, month: number): boolean {
  return month >= circle.startMonth && month < circle.startMonth + circleLength(circle);
}

/** True once no circle has a month left to run. */
export function allComplete(state: DemoState): boolean {
  const m = demoMonth(state);
  return state.circles.every((c) => !isRunning(c, m));
}

type DayEvent =
  | { day: number; order: number; kind: "salary" }
  | { day: number; order: number; kind: "collect"; circle: Circle }
  | { day: number; order: number; kind: "repay"; advance: BridgeAdvance };

export function advanceMonth(state: DemoState): DemoState {
  const month = demoMonth(state);
  const next = month + 1;

  const members = new Map(state.members.map((m) => [m.id, structuredClone(m)]));
  const contributions: Contribution[] = state.contributions.map((c) => ({ ...c }));
  let advances: BridgeAdvance[] = state.advances.map((a) => ({ ...a }));
  const events: DemoEvent[] = [];

  const running = state.circles.filter((c) => isRunning(c, month));
  const scenarioNow = state.scenario.filter((e) => e.month === month);

  // Offers nobody accepted lapse when the month is settled.
  advances = advances.map((a) => (a.month === month && a.status === "offered" ? { ...a, status: "declined" } : a));

  const findContribution = (circleId: string, memberId: string) =>
    contributions.find((c) => c.circleId === circleId && c.memberId === memberId && c.month === month);

  const record = (circleId: string, memberId: string, status: ContributionStatus) => {
    const existing = findContribution(circleId, memberId);
    if (existing) existing.status = status;
    else contributions.push({ circleId, memberId, month, status });
  };

  // --- Settle each member's month, day by day ---------------------------------
  for (const member of members.values()) {
    const dayEvents: DayEvent[] = [{ day: member.paydayDay, order: 0, kind: "salary" }];
    for (const circle of running) {
      if (circle.memberIds.includes(member.id)) {
        dayEvents.push({ day: circle.dueDay, order: 1, kind: "collect", circle });
      }
    }
    for (const a of advances) {
      if (a.memberId === member.id && a.month === month && a.status === "accepted") {
        dayEvents.push({ day: a.repayOn, order: 2, kind: "repay", advance: a });
      }
    }
    // Same day: salary first, then collections, then repayments.
    dayEvents.sort((a, b) => a.day - b.day || a.order - b.order);

    for (const ev of dayEvents) {
      if (ev.kind === "salary") {
        member.walletBalance = roundOMR(member.walletBalance + member.monthlyIncome);
        continue;
      }

      if (ev.kind === "repay") {
        const owed = roundOMR(ev.advance.amount + ev.advance.fee);
        member.walletBalance = roundOMR(member.walletBalance - owed);
        member.history.onTime += 1; // a repaid advance counts as an on-time payment
        advances = advances.map((a) => (a === ev.advance ? { ...a, status: "repaid" } : a));
        events.push({
          month,
          circleId: ev.advance.circleId,
          tone: "good",
          text: `${member.name} repaid the bridge advance on payday: ${formatOMR(owed)} including the ${formatOMR(ev.advance.fee)} fee.`,
        });
        continue;
      }

      // Collection on the circle's due day
      const circle = ev.circle;
      const amount = circle.contribution;
      const already = findContribution(circle.id, member.id)?.status;
      const scriptedLate = scenarioNow.some(
        (e) => e.kind === "late" && e.circleId === circle.id && e.memberId === member.id,
      );
      const salaryStillComing = member.paydayDay > circle.dueDay;

      if (already === "bridged") {
        const advance = advances.find(
          (a) => a.circleId === circle.id && a.memberId === member.id && a.month === month && a.status === "accepted",
        );
        // The advance tops the wallet up to the contribution; the pot stays whole.
        member.walletBalance = roundOMR(member.walletBalance + (advance?.amount ?? 0) - amount);
        events.push({
          month,
          circleId: circle.id,
          tone: "good",
          text: `${member.name}'s contribution to ${circle.name} was covered by a bridge advance. The pot stays whole.`,
        });
      } else if (scriptedLate || (member.walletBalance < amount && salaryStillComing)) {
        record(circle.id, member.id, "late");
        member.history.late += 1;
        member.walletBalance = roundOMR(member.walletBalance - amount); // settled once salary lands
        const risk = riskInCircle(member, circle);
        events.push({
          month,
          circleId: circle.id,
          tone: "warn",
          text: `${member.name} paid ${circle.name} late, after the ${ordinalDay(circle.dueDay)}. Risk is now ${risk.score} (${risk.band}).`,
        });
      } else if (member.walletBalance >= amount) {
        record(circle.id, member.id, "paid");
        member.history.onTime += 1;
        member.walletBalance = roundOMR(member.walletBalance - amount);
      } else {
        record(circle.id, member.id, "missed");
        member.history.missed += 1;
        events.push({ month, circleId: circle.id, tone: "warn", text: `${member.name} missed the ${circle.name} contribution.` });
      }
    }
  }

  // --- Pay out each running circle's pot ----------------------------------------
  for (const circle of running) {
    const recipientId = circle.payoutOrder[month - circle.startMonth];
    const recipient = recipientId ? members.get(recipientId) : undefined;
    const collected = contributions.filter(
      (c) => c.circleId === circle.id && c.month === month && c.status !== "missed" && c.status !== "pending",
    ).length;
    const pot = roundOMR(collected * circle.contribution);
    if (recipient) {
      recipient.walletBalance = roundOMR(recipient.walletBalance + pot);
      const missed = circle.memberIds.length - collected;
      events.push({
        month,
        circleId: circle.id,
        tone: missed > 0 ? "warn" : "info",
        text:
          missed > 0
            ? `${recipient.name} received ${formatOMR(pot)} from ${circle.name}, short by ${missed} missed ${missed === 1 ? "contribution" : "contributions"}.`
            : `${recipient.name} received the ${formatOMR(pot)} pot from ${circle.name}.`,
      });
    }
  }

  // --- Enter the next month -------------------------------------------------------
  const circles = state.circles.map((c) => ({ ...c, currentMonth: next }));

  // Scripted shortfalls: money spent elsewhere before the due date.
  for (const e of state.scenario) {
    if (e.month === next && e.kind === "short") {
      const m = members.get(e.memberId);
      if (m) m.walletBalance = e.walletBalance;
    }
  }

  // Bridge offers for anyone short before their due date this month.
  for (const circle of circles) {
    if (!isRunning(circle, next)) continue;
    for (const id of circle.memberIds) {
      const m = members.get(id);
      if (!m) continue;
      const exists = advances.some((a) => a.circleId === circle.id && a.memberId === id && a.month === next);
      const offer = exists ? null : maybeOfferBridge(m, circle, next);
      if (offer) {
        advances.push(offer);
        events.push({
          month: next,
          circleId: circle.id,
          tone: "warn",
          text: `${m.name} is ${formatOMR(offer.amount)} short for ${circle.name} before the ${ordinalDay(circle.dueDay)}. Bridge advance offered.`,
        });
      }
    }
  }

  return {
    ...state,
    members: state.members.map((m) => members.get(m.id) as Member),
    circles,
    contributions,
    advances,
    events: [...state.events, ...events],
  };
}

/** Events from the month just settled and the month just entered, newest last. */
export function latestEvents(state: DemoState): DemoEvent[] {
  const m = demoMonth(state);
  return state.events.filter((e) => e.month >= m - 1);
}

