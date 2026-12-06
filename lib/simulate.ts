// Fast-forward: run the simulated calendar to the next draw day.
// Pure and deterministic: the same state always gives the same next state.
//
// Payments come straight from each member's linked bank account (simulated).
// Each day, in order:
//   - bridge cover due on that payday is repaid from the account, with its fee
//   - on draw day, in every active circle:
//       collect: everyone pays in full, unless the demo switch made you short;
//                then the bridge fund covers the gap (the pot stays whole),
//                repaid on your payday.
//                Short counts as one late payment; the repayment as one on time.
//       draw:    a seeded randomizer picks one member who has not won yet;
//                they receive the pot and everyone else is notified
//       finish:  after the last draw, deposits are refunded

import { formatOMR, monthLabel, ordinalDay, roundOMR } from "./format.ts";
import { YOU_ID, fillCircle } from "./matching.ts";
import { hash, rng, scramble } from "./random.ts";
import { DAYS_IN_MONTH, DRAW_DAY, bridgeFee, demoShortfall, depositFor, potValue } from "./rules.ts";
import type { BridgeAdvance, Circle, Clock, Contribution, DemoEvent, DemoState, Member, Notification } from "./types.ts";

/** The next draw day strictly after the clock. */
export function nextDrawDate(clock: Clock): Clock {
  return clock.day < DRAW_DAY ? { month: clock.month, day: DRAW_DAY } : { month: clock.month + 1, day: DRAW_DAY };
}

/** Whole days from the clock to a later date on the 30-day calendar. */
export function daysBetween(from: Clock, to: Clock): number {
  return (to.month - from.month) * DAYS_IN_MONTH + (to.day - from.day);
}

/** Which draw (0-based) a circle holds in a month, or null if none. */
export function drawIndex(circle: Circle, month: number): number | null {
  if (circle.status !== "active" || circle.startMonth === null) return null;
  const i = month - circle.startMonth;
  return i >= 0 && i < circle.months ? i : null;
}

/** The next draw a circle will hold: its number and date. */
export function nextDraw(circle: Circle): { index: number; date: Clock } | null {
  if (circle.status !== "active" || circle.startMonth === null) return null;
  const index = circle.winners.length;
  if (index >= circle.months) return null;
  return { index, date: { month: circle.startMonth + index, day: DRAW_DAY } };
}

/** A short code anyone can use to re-run a draw: the randomizer's seed, scrambled (see lib/random.ts). */
export function drawCode(circleId: string, index: number): string {
  return scramble(hash(`${circleId}:draw:${index}`)).toString(16).toUpperCase().padStart(8, "0");
}

/** Pick the winner of draw `index`: uniform among members who have not won yet. */
export function pickWinner(circle: Circle, index: number): string {
  const candidates = circle.memberIds.filter((id) => !circle.winners.includes(id));
  const next = rng(`${circle.id}:draw:${index}`);
  return candidates[Math.floor(next() * candidates.length)];
}

export function advanceToNextDraw(state: DemoState): DemoState {
  // Matching finishes first: anyone still waiting is matched now.
  let start = state;
  for (const c of state.circles) if (c.status === "forming") start = fillCircle(start, c.id);

  const target = nextDrawDate(start.clock);
  const members = new Map(start.members.map((m) => [m.id, structuredClone(m)]));
  let circles: Circle[] = start.circles.map((c) => ({ ...c, winners: [...c.winners] }));
  const contributions: Contribution[] = [...start.contributions];
  let advances: BridgeAdvance[] = start.advances.map((a) => ({ ...a }));
  let deposits = start.deposits.map((d) => ({ ...d }));
  const notifications: Notification[] = [...start.notifications];
  const events: DemoEvent[] = [...start.events];
  let shortNextDraw = start.demo.shortNextDraw;

  const notify = (n: Omit<Notification, "id" | "read">) =>
    notifications.push({ ...n, id: notifications.length + 1, read: false });

  let { month, day } = start.clock;
  while (month < target.month || (month === target.month && day < target.day)) {
    day += 1;
    if (day > DAYS_IN_MONTH) {
      day = 1;
      month += 1;
    }

    // Bridge cover repaid on payday
    advances = advances.map((a) => {
      if (a.status !== "active" || a.repayMonth !== month || a.repayOn !== day) return a;
      const m = members.get(a.memberId)!;
      const owed = roundOMR(a.amount + a.fee);
      m.history.onTime += 1;
      events.push({ month, day, circleId: a.circleId, tone: "good", text: `Bridge cover of ${formatOMR(a.amount)} repaid on payday with the ${formatOMR(a.fee)} fee.` });
      if (m.isYou) {
        notify({ month, day, circleId: a.circleId, tone: "good", title: "Paid back", text: `${formatOMR(owed)} came out of your bank account on payday, including the ${formatOMR(a.fee)} fee. This counts as paid on time.` });
      }
      return { ...a, status: "repaid" };
    });

    if (day !== DRAW_DAY) continue;

    // Presenter switch: an unexpected expense leaves your bank account short on draw day.
    const me = members.get(YOU_ID);
    const youShort =
      shortNextDraw && !!me && circles.some((c) => drawIndex(c, month) !== null && c.memberIds.includes(YOU_ID));
    if (youShort) {
      events.push({ month, day, tone: "info", text: `Demo: an unexpected expense leaves ${me!.name ?? "you"} short on draw day.` });
      shortNextDraw = false;
    }

    circles = circles.map((circle) => {
      const index = drawIndex(circle, month);
      if (index === null || circle.winners.length !== index) return circle;
      const pot = potValue(circle.contribution, circle.months);
      const alias = (id: string) => circle.aliases[id] ?? "A member";

      // Collect
      let bridged = 0;
      for (const id of circle.memberIds) {
        const m = members.get(id) as Member;
        const gap = youShort && m.isYou ? demoShortfall(circle.contribution) : 0;
        if (gap === 0) {
          m.history.onTime += 1;
          contributions.push({ circleId: circle.id, memberId: id, month, status: "paid" });
          continue;
        }
        bridged += 1;
        m.history.late += 1; // short on draw day counts as late; repaying on payday counts as on time
        const repayMonth = m.paydayDay > day ? month : month + 1;
        const advance: BridgeAdvance = {
          memberId: id,
          circleId: circle.id,
          month,
          amount: gap,
          fee: bridgeFee(gap),
          repayOn: Math.min(m.paydayDay, DAYS_IN_MONTH),
          repayMonth,
          status: "active",
        };
        advances.push(advance);
        contributions.push({ circleId: circle.id, memberId: id, month, status: "bridged" });
        events.push({ month, day, circleId: circle.id, tone: "warn", text: `${alias(id)} was ${formatOMR(gap)} short. The bridge fund covered it, so the pot stays whole.` });
        if (m.isYou) {
          notify({
            month, day, circleId: circle.id, tone: "warn",
            title: "We covered you",
            text: `You were ${formatOMR(gap)} short, so we paid it for you. ${formatOMR(gap + advance.fee)} comes out of your bank account on the ${ordinalDay(advance.repayOn)} of ${monthLabel(repayMonth)}. This counts as 1 late payment.`,
          });
        }
      }

      // Draw
      const winnerId = pickWinner(circle, index);
      const winners = [...circle.winners, winnerId];
      const left = circle.months - winners.length;
      const others = circle.memberIds.length - 1;
      events.push({
        month, day, circleId: circle.id, tone: "info",
        text: `Draw ${index + 1} of ${circle.months}: ${alias(winnerId)} received the ${formatOMR(pot)} pot${bridged ? " (pot kept whole by the bridge fund)" : ""}. ${others} other members notified.`,
      });
      if (circle.memberIds.includes(YOU_ID)) {
        const youWon = winnerId === YOU_ID;
        const stillIn = !circle.winners.includes(YOU_ID) && !youWon;
        notify({
          month, day, circleId: circle.id, tone: youWon ? "good" : "info",
          title: youWon ? "You got paid" : `${alias(winnerId)} got paid`,
          text: youWon
            ? `You got paid ${formatOMR(pot)} for ${monthLabel(month)}. It was sent to your bank account. Keep paying ${formatOMR(circle.contribution)} each month until the end.`
            : `${alias(winnerId)} got paid ${formatOMR(pot)} for ${monthLabel(month)}.${left > 0 ? ` ${stillIn ? "You could be next" : "Next payout"}: the ${ordinalDay(DRAW_DAY)} of ${monthLabel(month + 1)}.` : ""}`,
        });
      }

      // Finish: refund deposits
      if (left === 0) {
        deposits = deposits.map((d) => {
          if (d.circleId !== circle.id || d.status !== "held") return d;
          return { ...d, status: "refunded" };
        });
        events.push({ month, day, circleId: circle.id, tone: "good", text: `Circle complete. Every member received the pot once and deposits were refunded.` });
        if (circle.memberIds.includes(YOU_ID)) {
          notify({ month, day, circleId: circle.id, tone: "good", title: "Circle finished", text: `Everyone got paid. Your ${formatOMR(depositFor(circle.contribution))} deposit is back in your bank account.` });
        }
        return { ...circle, winners, status: "complete" as const };
      }
      return { ...circle, winners };
    });
  }

  return {
    ...start,
    clock: target,
    members: start.members.map((m) => members.get(m.id) as Member),
    circles,
    contributions,
    advances,
    deposits,
    notifications,
    events,
    demo: { shortNextDraw },
  };
}

/** Events from the last 30 days, newest first. */
export function latestEvents(state: DemoState, circleId?: string): DemoEvent[] {
  const now = state.clock.month * DAYS_IN_MONTH + state.clock.day;
  return state.events
    .filter((e) => (!circleId || e.circleId === circleId) && now - (e.month * DAYS_IN_MONTH + e.day) <= DAYS_IN_MONTH)
    .reverse();
}

/** True when there is nothing left for Fast-forward to do. */
export function nothingToRun(state: DemoState): boolean {
  return !state.circles.some((c) => c.status !== "complete");
}
