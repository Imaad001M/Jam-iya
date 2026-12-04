// Tests for the bank's view (lib/bank.ts).
import { test } from "node:test";
import assert from "node:assert/strict";

import { bankSummary } from "./bank.ts";
import { joinCircle, signUp } from "./matching.ts";
import { DEMO_PROFILES, createSeed } from "./seed.ts";
import { advanceToNextDraw } from "./simulate.ts";

const faisal = DEMO_PROFILES.find((p) => p.key === "faisal")!.profile;

test("an empty demo has no figures", () => {
  const b = bankSummary(createSeed());
  assert.equal(b.activeCircles, 0);
  assert.equal(b.depositsHeld, 0);
  assert.equal(b.advanceRevenue, 0);
});

test("a forming circle shows its open seats", () => {
  const s = joinCircle(signUp(createSeed(), faisal), 10, 6).state;
  const b = bankSummary(s);
  assert.equal(b.formingCircles, 1);
  assert.equal(b.waitingSeats, 5);
});

test("deposits, collections, bridge revenue and at-risk follow the run", () => {
  let s = advanceToNextDraw(joinCircle(signUp(createSeed(), faisal), 10, 6).state);
  let b = bankSummary(s);
  assert.equal(b.activeCircles, 1);
  assert.equal(b.depositsHeld, 90); // 6 x OMR 15
  assert.equal(b.collected, 60);
  assert.equal(b.paidOut, 60);
  assert.equal(b.circlesAtRisk, 0);

  s = advanceToNextDraw({ ...s, demo: { shortNextDraw: true } });
  b = bankSummary(s);
  assert.equal(b.circlesAtRisk, 1);
  assert.ok(b.advanceRevenue > 0);
  assert.match(b.health[0].reasons[0], /bridge cover to repay/);

  s = advanceToNextDraw(s);
  b = bankSummary(s);
  assert.equal(b.outstanding, 0);
  assert.equal(b.circlesAtRisk, 0);
  assert.ok(b.advanceRevenue > 0, "revenue stays after repayment");
});
