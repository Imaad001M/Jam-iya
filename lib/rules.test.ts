// Unit tests for lib/rules.ts. Run with: npm test
// Uses Node's built-in test runner (no extra libraries).

import { test } from "node:test";
import assert from "node:assert/strict";

import { formatOMR } from "./format.ts";
import {
  AFFORDABILITY_CAP,
  BRIDGE_FEE_RATE,
  acceptBridge,
  checkEligibility,
  maybeOfferBridge,
  potValue,
  riskBand,
  riskInCircle,
  riskScore,
  suggestOrder,
} from "./rules.ts";
import { CIRCLE_A_ID, CIRCLE_B_ID, FAISAL_ID, createSeed } from "./seed.ts";
import type { Circle, Member } from "./types.ts";

// Helpers ---------------------------------------------------------------------

function member(overrides: Partial<Member> = {}): Member {
  return {
    id: "m",
    name: "Test Member",
    employer: "Test Co",
    monthlyIncome: 1500,
    paydayDay: 25,
    creditScore: 750,
    walletBalance: 100,
    history: { onTime: 0, late: 0, missed: 0 },
    ...overrides,
  };
}

function circle(overrides: Partial<Circle> = {}): Circle {
  const ids = ["a", "b", "c", "d", "e", "f"];
  return {
    id: "c",
    name: "Test Circle",
    contribution: 100,
    memberIds: ids,
    payoutOrder: ids,
    dueDay: 27,
    startMonth: 0,
    currentMonth: 0,
    ...overrides,
  };
}

const seed = createSeed();
const byId = (id: string) => seed.members.find((m) => m.id === id)!;
const circleA = seed.circles.find((c) => c.id === CIRCLE_A_ID)!;
const circleB = seed.circles.find((c) => c.id === CIRCLE_B_ID)!;

// Formatting --------------------------------------------------------------------

test("money formats as OMR with 3 decimals", () => {
  assert.equal(formatOMR(50), "OMR 50.000");
  assert.equal(formatOMR(1200), "OMR 1,200.000");
  assert.equal(formatOMR(0.6), "OMR 0.600");
});

// Affordability cap -------------------------------------------------------------

test("cap constant is 40%", () => {
  assert.equal(AFFORDABILITY_CAP, 0.4);
});

test("pot OMR 600 is blocked at income OMR 1,200 and the reason shows the numbers", () => {
  // 6 members already in, member is one of them -> pot 600
  const m = member({ id: "a", monthlyIncome: 1200 });
  const result = checkEligibility(m, circle());
  assert.equal(result.allowed, false);
  const block = result.reasons.find((r) => r.kind === "block");
  assert.ok(block);
  assert.match(block.text, /pot OMR 600\.000 is above 40% of income OMR 1,200\.000/);
  assert.match(block.text, /limit OMR 480\.000/);
  assert.match(block.text, /at least OMR 1,500\.000/);
});

test("pot OMR 600 is allowed at exactly OMR 1,500 income (boundary)", () => {
  const m = member({ id: "a", monthlyIncome: 1500 });
  assert.equal(checkEligibility(m, circle()).allowed, true);
});

test("pot one baisa over the cap is blocked", () => {
  const m = member({ id: "a", monthlyIncome: 1499.997 });
  assert.equal(checkEligibility(m, circle()).allowed, false);
});

test("a joining member is counted in the pot", () => {
  // 6 seats + the new member = 7 x 100 = 700, needs income >= 1,750
  const m = member({ id: "new", monthlyIncome: 1600 });
  const result = checkEligibility(m, circle());
  assert.equal(result.allowed, false);
  assert.match(result.reasons.find((r) => r.kind === "block")!.text, /pot OMR 700\.000/);
});

test("seed: low-income Hamed is blocked from Circle B by the cap", () => {
  const result = checkEligibility(byId("hamed"), circleB);
  assert.equal(result.allowed, false);
  assert.ok(result.reasons.some((r) => r.kind === "block" && r.text.includes("40% of income OMR 450.000")));
});

test("seed: every circle member passes their own circle's entry check", () => {
  for (const c of seed.circles) {
    for (const id of c.memberIds) {
      assert.equal(checkEligibility(byId(id), c).allowed, true, `${id} in ${c.name}`);
    }
  }
});

test("seed: pot values are OMR 300 and OMR 800", () => {
  assert.equal(potValue(circleA), 300);
  assert.equal(potValue(circleB), 800);
});

// Credit score and thin-file ------------------------------------------------------

test("credit score below 500 is blocked", () => {
  const result = checkEligibility(member({ id: "a", creditScore: 480, monthlyIncome: 5000 }), circle());
  assert.equal(result.allowed, false);
  assert.ok(result.reasons.some((r) => r.kind === "block" && /credit score below minimum/i.test(r.text)));
});

test("credit score of exactly 500 passes", () => {
  const result = checkEligibility(member({ id: "a", creditScore: 500, monthlyIncome: 5000 }), circle());
  assert.equal(result.allowed, true);
});

test("thin-file is not blocked and says it was assessed on salary", () => {
  const result = checkEligibility(member({ id: "a", creditScore: null, monthlyIncome: 5000 }), circle());
  assert.equal(result.allowed, true);
  assert.ok(result.reasons.some((r) => r.kind === "note" && r.text.startsWith("Thin-file: assessed on verified salary")));
});

// Risk score and bands -------------------------------------------------------------

test("risk bands: 0-29 green, 30-59 amber, 60-100 red", () => {
  assert.equal(riskBand(0), "green");
  assert.equal(riskBand(29), "green");
  assert.equal(riskBand(30), "amber");
  assert.equal(riskBand(59), "amber");
  assert.equal(riskBand(60), "red");
  assert.equal(riskBand(100), "red");
});

test("a safe member scores 0 and every factor still explains itself", () => {
  const risk = riskScore(member(), circle(), 3);
  assert.equal(risk.score, 0);
  assert.equal(risk.band, "green");
  assert.equal(risk.factors.length, 4);
  assert.ok(risk.factors.every((f) => f.detail.length > 0));
});

test("credit points: 700+ adds 0, 500-699 adds 15, below 500 adds 30, thin-file adds 20", () => {
  const pts = (creditScore: number | null) =>
    riskScore(member({ creditScore }), circle(), 3).factors.find((f) => f.key === "credit")!.points;
  assert.equal(pts(700), 0);
  assert.equal(pts(699), 15);
  assert.equal(pts(500), 15);
  assert.equal(pts(499), 30);
  assert.equal(pts(null), 20);
});

test("affordability points: above 10% adds 10, above 15% adds 20", () => {
  const pts = (monthlyIncome: number) =>
    riskScore(member({ monthlyIncome }), circle({ contribution: 100 }), 3).factors.find((f) => f.key === "affordability")!.points;
  assert.equal(pts(1000), 0); // exactly 10%
  assert.equal(pts(900), 10); // 11.1%
  assert.equal(pts(600), 20); // 16.7%
});

test("history: 5 per late, 15 per missed, capped at 40", () => {
  const pts = (late: number, missed: number) =>
    riskScore(member({ history: { onTime: 0, late, missed } }), circle(), 3).factors.find((f) => f.key === "history")!.points;
  assert.equal(pts(2, 0), 10);
  assert.equal(pts(0, 1), 15);
  assert.equal(pts(3, 3), 40);
});

test("payday after the due date adds 10", () => {
  const timing = (paydayDay: number) =>
    riskScore(member({ paydayDay }), circle({ dueDay: 27 }), 3).factors.find((f) => f.key === "timing")!.points;
  assert.equal(timing(28), 10);
  assert.equal(timing(27), 0);
  assert.equal(timing(1), 0);
});

test("early payout adds 10 only when other factors are above 30", () => {
  const risky = member({ creditScore: 560, paydayDay: 28, history: { onTime: 0, late: 2, missed: 0 } }); // 15 + 10 + 10 = 35
  assert.equal(riskScore(risky, circle(), 0).score, 45); // first third of 6 = positions 0 and 1
  assert.equal(riskScore(risky, circle(), 2).score, 35); // not early
  const fine = member({ creditScore: 560, paydayDay: 28 }); // 25, not above 30
  assert.equal(riskScore(fine, circle(), 0).score, 25);
});

test("score is clamped to 100", () => {
  const worst = member({ creditScore: 400, monthlyIncome: 300, paydayDay: 31, history: { onTime: 0, late: 10, missed: 10 } });
  assert.equal(riskScore(worst, circle(), 0).score, 100);
});

test("seed: Faisal starts amber at 55 and one late payment turns him red at 60", () => {
  const faisal = byId(FAISAL_ID);
  const before = riskInCircle(faisal, circleA);
  assert.equal(before.score, 55);
  assert.equal(before.band, "amber");

  const afterLate = { ...faisal, history: { ...faisal.history, late: faisal.history.late + 1 } };
  const after = riskInCircle(afterLate, circleA);
  assert.equal(after.score, 60);
  assert.equal(after.band, "red");
});

test("seed: everyone else in Circle A starts green", () => {
  for (const id of circleA.memberIds.filter((id) => id !== FAISAL_ID)) {
    assert.equal(riskInCircle(byId(id), circleA).band, "green", id);
  }
});

// Suggested order --------------------------------------------------------------------

test("suggested order puts riskier members later and explains each move", () => {
  const { order, moves } = suggestOrder(circleA, seed.members);
  assert.equal(order.at(-1), FAISAL_ID);
  assert.equal(order.length, circleA.payoutOrder.length);
  assert.deepEqual([...order].sort(), [...circleA.payoutOrder].sort());
  const faisalMove = moves.find((m) => m.memberId === FAISAL_ID);
  assert.ok(faisalMove);
  assert.equal(faisalMove.to, 5);
  assert.match(faisalMove.reason, /moves later, from Month 5 to Month 6/);
});

test("suggested order never moves a slot that has already been paid out", () => {
  // Three payouts done: the first three stay put even if they are risky.
  const c = { ...circleA, payoutOrder: [FAISAL_ID, "aisha", "salim", "priya", "maryam", "joseph"], currentMonth: 3 };
  const { order, locked } = suggestOrder(c, seed.members);
  assert.equal(locked, 3);
  assert.deepEqual(order.slice(0, 3), [FAISAL_ID, "aisha", "salim"]);
});

test("an already safe order gives no moves", () => {
  const ids = ["aisha", "salim", "maryam", "priya", "joseph", FAISAL_ID];
  const { moves } = suggestOrder({ ...circleA, payoutOrder: ids }, seed.members);
  assert.equal(moves.length, 0);
});

// Bridge advance ------------------------------------------------------------------------

test("bridge is offered for the shortfall when wallet is short and payday is after the due date", () => {
  const faisal = { ...byId(FAISAL_ID), walletBalance: 20 };
  const offer = maybeOfferBridge(faisal, circleA, 2);
  assert.ok(offer);
  assert.equal(offer.amount, 30);
  assert.equal(offer.fee, 30 * BRIDGE_FEE_RATE);
  assert.equal(offer.repayOn, 28);
  assert.equal(offer.status, "offered");
});

test("no bridge when the wallet covers the contribution", () => {
  assert.equal(maybeOfferBridge({ ...byId(FAISAL_ID), walletBalance: 50 }, circleA, 2), null);
});

test("no bridge when salary lands before the due date", () => {
  assert.equal(maybeOfferBridge({ ...byId("maryam"), walletBalance: 10 }, circleA, 2), null);
});

test("no bridge outside the circle's months or for non-members", () => {
  const faisal = { ...byId(FAISAL_ID), walletBalance: 0 };
  assert.equal(maybeOfferBridge(faisal, circleA, 6), null);
  assert.equal(maybeOfferBridge({ ...byId("khalid"), paydayDay: 30, walletBalance: 0 }, circleA, 1), null);
});

test("accepting a bridge marks the contribution bridged so the pot stays whole", () => {
  const offer = maybeOfferBridge({ ...byId(FAISAL_ID), walletBalance: 20 }, circleA, 2)!;
  const contributions = [{ circleId: CIRCLE_A_ID, memberId: FAISAL_ID, month: 2, status: "pending" as const }];
  const result = acceptBridge(offer, contributions);
  assert.equal(result.advance.status, "accepted");
  assert.equal(result.contributions[0].status, "bridged");
  assert.equal(contributions[0].status, "pending", "input is not mutated");
});

// Store persistence ----------------------------------------------------------------------

test("saved demo state round-trips and bad saves fall back to null", async () => {
  const { parseSaved, STORAGE_VERSION } = await import("./store.ts");
  const state = createSeed();
  assert.deepEqual(parseSaved(JSON.stringify({ version: STORAGE_VERSION, state })), state);
  assert.equal(parseSaved(null), null);
  assert.equal(parseSaved("not json"), null);
  assert.equal(parseSaved(JSON.stringify({ version: STORAGE_VERSION + 1, state })), null);
  assert.equal(parseSaved(JSON.stringify({ version: STORAGE_VERSION, state: { members: [] } })), null);
});
