// Tests for Fast-forward (lib/simulate.ts): the scripted demo run end to end.
import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptBridge, riskInCircle, suggestOrder } from "./rules.ts";
import { CIRCLE_A_ID, FAISAL_ID, createSeed } from "./seed.ts";
import { advanceMonth, allComplete, demoMonth } from "./simulate.ts";
import type { DemoState } from "./types.ts";

const circleA = (s: DemoState) => s.circles.find((c) => c.id === CIRCLE_A_ID)!;
const member = (s: DemoState, id: string) => s.members.find((m) => m.id === id)!;
const status = (s: DemoState, id: string, month: number) =>
  s.contributions.find((c) => c.circleId === CIRCLE_A_ID && c.memberId === id && c.month === month)?.status;

function forward(s: DemoState, times: number) {
  for (let i = 0; i < times; i++) s = advanceMonth(s);
  return s;
}

test("the demo opens in Month 2", () => {
  assert.equal(demoMonth(createSeed()), 1);
});

test("click 1: Faisal pays late in Month 2 and turns red; everyone else pays; Salim gets the pot", () => {
  const before = createSeed();
  const s = advanceMonth(before);
  assert.equal(demoMonth(s), 2);
  assert.equal(status(s, FAISAL_ID, 1), "late");
  for (const id of ["aisha", "salim", "priya", "maryam", "joseph"]) assert.equal(status(s, id, 1), "paid", id);
  const risk = riskInCircle(member(s, FAISAL_ID), circleA(s));
  assert.equal(risk.score, 60);
  assert.equal(risk.band, "red");
  assert.ok(s.events.some((e) => e.text.includes("Faisal Al Harthy paid Muscat Office Circle late")));
  assert.ok(s.events.some((e) => e.text.includes("Salim Al Rawahi received the OMR 300.000 pot")));
  // Input untouched
  assert.equal(before.members.find((m) => m.id === FAISAL_ID)!.history.late, 6);
});

test("clicks 2 and 3 run clean, then Month 5 brings Faisal's bridge offer", () => {
  const s = forward(createSeed(), 3);
  assert.equal(demoMonth(s), 4);
  assert.equal(status(s, FAISAL_ID, 2), "paid");
  assert.equal(status(s, FAISAL_ID, 3), "paid");
  const offers = s.advances.filter((a) => a.status === "offered");
  assert.equal(offers.length, 1);
  assert.deepEqual(
    { member: offers[0].memberId, month: offers[0].month, amount: offers[0].amount, fee: offers[0].fee, repayOn: offers[0].repayOn },
    { member: FAISAL_ID, month: 4, amount: 30, fee: 0.6, repayOn: 28 },
  );
  // The suggested order now only moves the two unpaid seats: Faisal after Joseph.
  const { order, locked } = suggestOrder(circleA(s), s.members);
  assert.equal(locked, 4);
  assert.deepEqual(order.slice(4), ["joseph", FAISAL_ID]);
});

test("accepting the bridge keeps the pot whole and the repayment lands on payday", () => {
  let s = forward(createSeed(), 3);
  const offer = s.advances.find((a) => a.status === "offered")!;
  const accepted = acceptBridge(offer, s.contributions);
  s = { ...s, contributions: accepted.contributions, advances: s.advances.map((a) => (a === offer ? accepted.advance : a)) };

  const onTimeBefore = member(s, FAISAL_ID).history.onTime;
  const next = advanceMonth(s);
  assert.equal(status(next, FAISAL_ID, 4), "bridged");
  assert.equal(next.advances.find((a) => a.memberId === FAISAL_ID)!.status, "repaid");
  assert.equal(member(next, FAISAL_ID).history.onTime, onTimeBefore + 1);
  // Faisal received the full pot as this month's recipient (order not changed here).
  assert.ok(next.events.some((e) => e.text.includes("Faisal Al Harthy received the OMR 300.000 pot")));
});

test("an offer left unanswered lapses and the member pays late", () => {
  const s = forward(createSeed(), 4);
  assert.equal(s.advances.find((a) => a.memberId === FAISAL_ID)!.status, "declined");
  assert.equal(status(s, FAISAL_ID, 4), "late");
});

test("fast-forward is deterministic", () => {
  assert.deepEqual(forward(createSeed(), 5), forward(createSeed(), 5));
});

test("circles finish: Circle A after 6 months, all circles after 8", () => {
  const s6 = forward(createSeed(), 5); // Month 1 + 5 clicks = 6 months
  assert.equal(s6.contributions.filter((c) => c.circleId === CIRCLE_A_ID && c.month === 6).length, 0);
  assert.equal(allComplete(s6), false);
  const s8 = forward(createSeed(), 7);
  assert.equal(allComplete(s8), true);
});
