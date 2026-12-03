// Tests for the bank dashboard figures (lib/bank.ts), following the demo script.
import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptOffer, applySuggestedOrder } from "./actions.ts";
import { bankSummary, circleHealth } from "./bank.ts";
import { CIRCLE_A_ID, CIRCLE_B_ID, FAISAL_ID, createSeed } from "./seed.ts";
import { advanceMonth } from "./simulate.ts";
import type { DemoState } from "./types.ts";

const forward = (s: DemoState, n: number) => {
  for (let i = 0; i < n; i++) s = advanceMonth(s);
  return s;
};
const healthA = (s: DemoState) => circleHealth(s, s.circles.find((c) => c.id === CIRCLE_A_ID)!);

test("seed: both circles on track, OMR 1,100 held this month, Month 1 collected", () => {
  const b = bankSummary(createSeed());
  assert.equal(b.activeCircles, 2);
  assert.equal(b.circlesAtRisk, 0);
  assert.equal(b.heldThisMonth, 300 + 800);
  assert.equal(b.collectedToDate, 300 + 800);
  assert.equal(b.advanceRevenue, 0);
});

test("seed: thin-file members in circles are on the credit-building path", () => {
  const ids = bankSummary(createSeed()).thinFile.map((t) => t.member.id).sort();
  assert.deepEqual(ids, ["priya", "sara"]); // Hamed is thin-file but not in a circle
});

test("after Faisal pays late, Circle A is at risk with the reason shown", () => {
  const s = forward(createSeed(), 1);
  const h = healthA(s);
  assert.equal(h.atRisk, true);
  assert.match(h.reasons.join(" "), /Faisal Al Harthy \(risk 60, red\) receives in Month 5/);
  assert.equal(bankSummary(s).circlesAtRisk, 1);
});

test("Month 5: open bridge offer is a reason; accept + apply brings the circle back on track", () => {
  let s = forward(createSeed(), 3);
  assert.match(healthA(s).reasons.join(" "), /OMR 30\.000 short before the 27th/);
  s = acceptOffer(s, FAISAL_ID, CIRCLE_A_ID, 4);
  s = applySuggestedOrder(s, CIRCLE_A_ID);
  const b = bankSummary(s);
  assert.equal(b.circlesAtRisk, 0);
  assert.equal(b.advanceRevenue, 0.6);
  assert.equal(b.advancedToDate, 30);
  assert.equal(b.outstanding, 30.6);
});

test("repaid advance leaves revenue, clears outstanding and counts on the record", () => {
  let s = forward(createSeed(), 3);
  s = acceptOffer(s, FAISAL_ID, CIRCLE_A_ID, 4);
  s = advanceMonth(s);
  const b = bankSummary(s);
  assert.equal(b.advanceRevenue, 0.6);
  assert.equal(b.outstanding, 0);
});

test("Circle B stays on track through the demo", () => {
  const s = forward(createSeed(), 4);
  assert.equal(circleHealth(s, s.circles.find((c) => c.id === CIRCLE_B_ID)!).atRisk, false);
});
