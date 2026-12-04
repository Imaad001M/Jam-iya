// Fast-forward: run the simulated calendar to the next draw day.
// Pure and deterministic: the same state always gives the same next state.
//
// Each day, in order:
//   - salaries land on paydays (full verified salary, simulated)
//   - bridge cover due on that payday is repaid, with its fee
//   - on draw day, in every active circle:
//       collect: enough in the wallet -> paid; short -> the bridge fund covers
//                the gap (the pot stays whole), repaid on the member's payday.
//                Short counts as one late payment; the repayment as one on time.
//       draw:    a seeded randomizer picks one member who has not won yet;
//                they receive the pot and everyone else is notified
//       finish:  after the last draw, deposits are refunded

import { formatOMR, monthLabel, ordinalDay, roundOMR } from "./format.ts";
import { YOU_ID, fillCircle } from "./matching.ts";
import { hash, rng } from "./random.ts";
import { DAYS_IN_MONTH, DRAW_DAY, bridgeFee, depositFor, potValue, shortfall } from "./rules.ts";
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

/** A short code anyone can use to re-run a draw: the seed of the randomizer. */
export function drawCode(circleId: string, index: number): string {
  return hash(`${circleId}:draw:${index}`).toString(16).toUpperCase().padStart(8, "0");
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

    // Salaries
    for (const m of members.values()) {
      if (Math.min(m.paydayDay, DAYS_IN_MONTH) === day) m.walletBalance = roundOMR(m.walletBalance + m.monthlyIncome);
    }

    // Bridge cover repaid on payday
    advances = advances.map((a) => {
      if (a.status !== "active" || a.repayMonth !== month || a.repayOn !== day) return a;
      const m = members.get(a.memberId)!;
      const owed = roundOMR(a.amount + a.fee);
      m.walletBalance = roundOMR(m.walletBalance - owed);
      m.history.onTime += 1;
      events.push({ month, day, circleId: a.circleId, tone: "good", text: `Bridge cover of ${formatOMR(a.amount)} repaid on payday with the ${formatOMR(a.fee)} fee.` });
      if (m.isYou) {
        notify({ month, day, circleId: a.circleId, tone: "good", title: "Bridge cover repaid", text: `${formatOMR(owed)} was repaid from today's salary, including the ${formatOMR(a.fee)} fee. It counts as an on-time payment on your record.` });
      }
      return { ...a, status: "repaid" };
    });

    if (day !== DRAW_DAY) continue;

    // Presenter switch: an unexpected expense just before draw day.
    const me = members.get(YOU_ID);
    if (shortNextDraw && me) {
      const due = circles
        .filter((c) => drawIndex(c, month) !== null && c.memberIds.includes(YOU_ID))
        .reduce((sum, c) => sum + c.contribution, 0);
      if (due > 0) {
        me.walletBalance = roundOMR(Math.min(me.walletBalance, due * 0.4));
        events.push({ month, day, tone: "info", text: `Demo: an unexpected expense leaves ${me.name ?? "you"} with ${formatOMR(me.walletBalance)} on draw day.` });
      }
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
        const gap = shortfall(m, circle.contribution);
        if (gap === 0) {
          m.walletBalance = roundOMR(m.walletBalance - circle.contribution);
          m.history.onTime += 1;
          contributions.push({ circleId: circle.id, memberId: id, month, status: "paid" });
          continue;
        }
        bridged += 1;
        m.walletBalance = 0;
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
            title: "Covered by the bridge fund",
            text: `You were ${formatOMR(gap)} short on draw day, so the bridge fund covered it and the pot stayed whole. ${formatOMR(gap + advance.fee)} is repaid automatically on your payday, the ${ordinalDay(advance.repayOn)} of ${monthLabel(repayMonth)}. Being short counts as one late payment on your record.`,
          });
        }
      }

      // Draw
      const winnerId = pickWinner(circle, index);
      const winner = members.get(winnerId) as Member;
      winner.walletBalance = roundOMR(winner.walletBalance + pot);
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
          title: youWon ? `You won draw ${index + 1}` : `Draw ${index + 1}: ${alias(winnerId)} won`,
          text: youWon
            ? `The ${formatOMR(pot)} pot is in your wallet. Keep paying ${formatOMR(circle.contribution)} a month until the circle ends so everyone gets their turn.`
            : `${alias(winnerId)} received the ${formatOMR(pot)} pot.${left > 0 ? ` ${stillIn ? "You are in the next draw" : "Next draw"} on the ${ordinalDay(DRAW_DAY)} of ${monthLabel(month + 1)}, ${left} ${left === 1 ? "draw" : "draws"} to go.` : ""}`,
        });
      }

      // Finish: refund deposits
      if (left === 0) {
        deposits = deposits.map((d) => {
          if (d.circleId !== circle.id || d.status !== "held") return d;
          const m = members.get(d.memberId) as Member;
          m.walletBalance = roundOMR(m.walletBalance + d.amount);
          return { ...d, status: "refunded" };
        });
        events.push({ month, day, circleId: circle.id, tone: "good", text: `Circle complete. Every member received the pot once and deposits were refunded.` });
        if (circle.memberIds.includes(YOU_ID)) {
          notify({ month, day, circleId: circle.id, tone: "good", title: "Circle complete", text: `Every member has received the pot. Your ${formatOMR(depositFor(circle.contribution))} deposit is back in your wallet.` });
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
