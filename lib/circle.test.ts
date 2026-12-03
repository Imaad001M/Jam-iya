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

// Building a new circle -------------------------------------------------------------------

import { buildCircle, draftProblems } from "./circle.ts";

test("a valid draft has no problems and builds with the safest member first", () => {
  const draft = { name: " Lunch circle ", contribution: 50, dueDay: 27, memberIds: [FAISAL_ID, "aisha", "priya"] };
  assert.deepEqual(draftProblems(draft, state.members), []);
  const c = buildCircle(draft, state.members, "circle-x", 1);
  assert.equal(c.name, "Lunch circle");
  assert.equal(c.startMonth, 1);
  assert.equal(c.currentMonth, 1);
  assert.equal(c.payoutOrder[0], "aisha");
  assert.equal(c.payoutOrder.at(-1), FAISAL_ID);
});

test("draft problems name the field and the blocked members", () => {
  const problems = draftProblems({ name: "", contribution: 0, dueDay: 31, memberIds: ["hamed"] }, state.members);
  assert.deepEqual(problems.map((p) => p.field), ["name", "contribution", "dueDay", "members"]);

  const blocked = draftProblems({ name: "Big pot", contribution: 100, dueDay: 27, memberIds: ["hamed", "aisha", "khalid"] }, state.members);
  assert.equal(blocked.length, 1);
  assert.match(blocked[0].text, /Remove blocked members: Hamed Al Siyabi/);
});

import { nextCircleId } from "./circle.ts";

test("new circle ids are numbered and never collide", () => {
  assert.equal(nextCircleId(state.circles), "circle-3");
  assert.equal(nextCircleId([...state.circles, { ...state.circles[0], id: "circle-3" }]), "circle-4");
});

import { circleProgress } from "./circle.ts";

test("progress counts payouts from the circle's own start", () => {
  const c = state.circles[0];
  assert.equal(circleProgress(c), "Payout 2 of 6");
  assert.equal(circleProgress({ ...c, startMonth: 1, currentMonth: 1 }), "Payout 1 of 6");
  assert.equal(circleProgress({ ...c, currentMonth: 6 }), "Complete");
});
