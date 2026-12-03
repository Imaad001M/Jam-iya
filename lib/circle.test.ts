// Tests for the timeline helpers in lib/circle.ts. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { contributionStatus, currentRecipient, isComplete, timelineRows } from "./circle.ts";
import { CIRCLE_A_ID, FAISAL_ID, createSeed } from "./seed.ts";

const state = createSeed();
const circleA = state.circles.find((c) => c.id === CIRCLE_A_ID)!;

test("seed opens in Month 2 with Month 1 paid by everyone", () => {
  assert.equal(circleA.currentMonth, 1);
  for (const id of circleA.memberIds) {
    assert.equal(contributionStatus(state, circleA, id, 0), "paid", id);
  }
});

test("this month is due, later months are not due yet", () => {
  assert.equal(contributionStatus(state, circleA, FAISAL_ID, 1), "pending");
  assert.equal(contributionStatus(state, circleA, FAISAL_ID, 2), "upcoming");
});

test("rows follow payout order with payout state", () => {
  const rows = timelineRows(state, circleA);
  assert.deepEqual(rows.map((r) => r.member.id), circleA.payoutOrder);
  assert.equal(rows[0].payout, "received");
  assert.equal(rows[1].payout, "current");
  assert.equal(rows[2].payout, "upcoming");
  assert.equal(rows[0].cells.length, 6);
});

test("Salim receives in Month 2 and the circle is not complete", () => {
  assert.equal(currentRecipient(state, circleA)?.id, "salim");
  assert.equal(isComplete(circleA), false);
  assert.equal(isComplete({ ...circleA, currentMonth: 6 }), true);
  assert.equal(currentRecipient(state, { ...circleA, currentMonth: 6 }), null);
});
