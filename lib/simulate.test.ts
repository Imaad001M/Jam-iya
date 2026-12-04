// Tests for Fast-forward (lib/simulate.ts).
import { test } from "node:test";
import assert from "node:assert/strict";

import { YOU_ID, joinCircle, signUp } from "./matching.ts";
import { DEMO_PROFILES, createSeed } from "./seed.ts";
import { advanceToNextDraw, nothingToRun } from "./simulate.ts";
import type { DemoState } from "./types.ts";

const faisal = DEMO_PROFILES.find((p) => p.key === "faisal")!.profile;

function joined(contribution = 10, months = 6): DemoState {
  return joinCircle(signUp(createSeed(), faisal), contribution, months).state;
}

function runAll(state: DemoState, max = 20): DemoState[] {
  const states = [state];
  let s = state;
  for (let i = 0; i < max && !nothingToRun(s); i++) {
    s = advanceToNextDraw(s);
    states.push(s);
  }
  return states;
}

test("fast-forward fills the circle and holds the first draw on the 28th", () => {
  const s = advanceToNextDraw(joined());
  const c = s.circles[0];
  assert.equal(c.status, "active");
  assert.deepEqual(s.clock, { month: 0, day: 28 });
  assert.equal(c.winners.length, 1);
  assert.equal(s.contributions.length, 6);
});

test("every member wins exactly once, then deposits are refunded", () => {
  const states = runAll(joined());
  const end = states.at(-1)!;
  const c = end.circles[0];
  assert.equal(c.status, "complete");
  assert.equal(c.winners.length, 6);
  assert.equal(new Set(c.winners).size, 6);
  assert.ok(end.deposits.every((d) => d.status === "refunded"));
  assert.ok(end.notifications.some((n) => n.title === "Circle complete"));
});

test("short on draw day: the bridge fund covers it and it is repaid on payday", () => {
  let s = advanceToNextDraw(joined()); // draw 1, month 0
  s = { ...s, demo: { shortNextDraw: true } };
  s = advanceToNextDraw(s); // draw 2, month 1: Faisal is short
  const advance = s.advances[0];
  assert.ok(advance, "an advance was created");
  assert.equal(advance.memberId, YOU_ID);
  assert.equal(advance.status, "active");
  assert.equal(advance.repayOn, 30); // Faisal's payday
  assert.ok(s.contributions.some((c) => c.memberId === YOU_ID && c.status === "bridged"));
  assert.equal(s.demo.shortNextDraw, false);
  const me = s.members.find((m) => m.id === YOU_ID)!;
  assert.equal(me.history.late, 1, "short counts as late");
  // The pot stays whole: one contribution per member this month.
  assert.equal(s.contributions.filter((c) => c.month === 1).length, 6);

  s = advanceToNextDraw(s); // through the 30th of Month 2
  assert.equal(s.advances[0].status, "repaid");
  assert.ok(s.notifications.some((n) => n.title === "Bridge cover repaid"));
});

test("fast-forward is deterministic", () => {
  assert.deepEqual(runAll(joined(20, 9)).at(-1), runAll(joined(20, 9)).at(-1));
});
