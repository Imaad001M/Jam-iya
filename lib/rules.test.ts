// Unit tests for lib/rules.ts. Run with: npm test
// Uses Node's built-in test runner (no extra libraries).

import { test } from "node:test";
import assert from "node:assert/strict";

import { formatOMR } from "./format.ts";
import {
  AFFORDABILITY_CAP,
  BRIDGE_FEE_RATE,
  DEPOSIT_MONTHS,
  bridgeFee,
  checkEligibility,
  depositFor,
  firstBlock,
  minIncomeFor,
  potValue,
  riskBand,
  riskScore,
  demoShortfall,
} from "./rules.ts";
import type { Member } from "./types.ts";

function member(overrides: Partial<Member> = {}): Member {
  return {
    id: "m",
    isYou: false,
    name: null,
    monthlyIncome: 1500,
    paydayDay: 25,
    creditScore: 750,
    history: { onTime: 0, late: 0, missed: 0 },
    ...overrides,
  };
}

// Formatting and basics -------------------------------------------------------

test("currency uses 3 decimals", () => {
  assert.equal(formatOMR(50), "OMR 50");
  assert.equal(formatOMR(1200.5), "OMR 1,200.5");
});

test("pot = contribution x months, deposit = 1.5 months", () => {
  assert.equal(potValue(50, 6), 300);
  assert.equal(DEPOSIT_MONTHS, 1.5);
  assert.equal(depositFor(50), 75);
  assert.equal(depositFor(10), 15);
});

// Entry check -----------------------------------------------------------------

test("40% cap: OMR 100 a month needs a salary of at least OMR 250", () => {
  assert.equal(AFFORDABILITY_CAP, 0.4);
  assert.equal(minIncomeFor(100), 250);
  assert.equal(checkEligibility(member({ monthlyIncome: 250 }), 100).allowed, true);
  const blocked = checkEligibility(member({ monthlyIncome: 249 }), 100);
  assert.equal(blocked.allowed, false);
  assert.match(firstBlock(blocked)!, /Over your limit of OMR 99\.6 a month \(40% of your salary\)/);
});

test("40% cap is on the monthly amount, not the payout", () => {
  // OMR 200 a month for 12 months pays out OMR 2,400, far above 40% of OMR 900; still allowed.
  const p = member({ monthlyIncome: 900 });
  assert.equal(potValue(200, 12), 2400);
  assert.equal(checkEligibility(p, 200).allowed, true);
});

test("credit below 500 is blocked, with the score in the reason", () => {
  const e = checkEligibility(member({ creditScore: 480 }), 10);
  assert.equal(e.allowed, false);
  assert.match(firstBlock(e)!, /Credit score 480 is below 500/);
});

test("thin-file is not blocked: assessed on salary", () => {
  const e = checkEligibility(member({ creditScore: null }), 10);
  assert.equal(e.allowed, true);
  assert.ok(e.reasons.some((r) => r.kind === "note" && /No credit score yet, so we checked your salary instead/.test(r.text)));
});

test("only credit score and salary decide", () => {
  const e = checkEligibility(member({ monthlyIncome: 500 }), 200);
  assert.equal(e.allowed, true);
  assert.deepEqual(e.reasons.map((r) => r.kind), ["pass", "pass"]);
});

test("Faisal can pick OMR 200: within his OMR 360 limit", async () => {
  const { DEMO_PROFILES } = await import("./seed.ts");
  const faisal = member(DEMO_PROFILES.find((p) => p.key === "faisal")!.profile);
  assert.equal(checkEligibility(faisal, 200).allowed, true);
});

// Risk score ------------------------------------------------------------------

test("risk bands: 0-29 green, 30-59 amber, 60-100 red", () => {
  assert.equal(riskBand(0), "green");
  assert.equal(riskBand(29), "green");
  assert.equal(riskBand(30), "amber");
  assert.equal(riskBand(59), "amber");
  assert.equal(riskBand(60), "red");
  assert.equal(riskBand(100), "red");
});

test("a clean member scores 0 with every factor listed", () => {
  const r = riskScore(member(), 50, false);
  assert.equal(r.score, 0);
  assert.deepEqual(
    r.factors.map((f) => f.key),
    ["credit", "affordability", "history", "timing", "received"],
  );
});

test("risk points add up as the rules say", () => {
  // fair credit 15 + affordability 100/600 > 15% 20 + 2 late 10 + payday after draw 10
  const r = riskScore(member({ creditScore: 600, monthlyIncome: 600, history: { onTime: 3, late: 2, missed: 0 }, paydayDay: 30 }), 100, false);
  assert.equal(r.score, 55);
  assert.equal(r.band, "amber");
});

test("thin-file adds 20; history caps at 40", () => {
  assert.equal(riskScore(member({ creditScore: null }), 50, false).score, 20);
  assert.equal(riskScore(member({ history: { onTime: 0, late: 1, missed: 3 } }), 50, false).score, 40);
});

test("having received the pot adds 10 only when other factors are above 30", () => {
  const risky = member({ creditScore: 600, history: { onTime: 0, late: 4, missed: 0 } }); // 15 + 20 = 35
  assert.equal(riskScore(risky, 50, false).score, 35);
  assert.equal(riskScore(risky, 50, true).score, 45);
  assert.equal(riskScore(member({ creditScore: 600 }), 50, true).score, 15);
});

// Bridge ----------------------------------------------------------------------

test("shortfall and the 2% fee", () => {
  assert.equal(BRIDGE_FEE_RATE, 0.02);
  assert.equal(demoShortfall(50), 30);
  assert.equal(bridgeFee(30), 0.6);
});

test("Salim (OMR 400 salary) is blocked only by the 40% limit, at OMR 200 a month", async () => {
  const { DEMO_PROFILES } = await import("./seed.ts");
  const salim = member(DEMO_PROFILES.find((p) => p.key === "salim")!.profile);
  assert.equal(checkEligibility(salim, 100).allowed, true);
  const e = checkEligibility(salim, 200);
  assert.equal(e.allowed, false);
  assert.deepEqual(e.reasons.filter((r) => r.kind === "block").map((r) => r.text), [
    "Over your limit of OMR 160 a month (40% of your salary)",
  ]);
});

test("Khalid (no score, paid on the 29th) starts at risk 50 at OMR 100 a month", async () => {
  const { DEMO_PROFILES } = await import("./seed.ts");
  const khalid = member(DEMO_PROFILES.find((p) => p.key === "khalid")!.profile);
  assert.equal(checkEligibility(khalid, 100).allowed, true);
  const risk = riskScore(khalid, 100, false);
  assert.equal(risk.score, 50);
  assert.equal(risk.band, "amber");
});

test("the reminder shows only when there is something to do", async () => {
  const { reminderNeeded } = await import("./nudge.ts");
  const cover = { memberId: "m", circleId: "c", month: 1, amount: 30, fee: 0.6, repayOn: 25, repayMonth: 1, status: "active" as const };
  assert.equal(reminderNeeded(member({ paydayDay: 25 }), null), false); // paid before the 28th
  assert.equal(reminderNeeded(member({ paydayDay: 30 }), null), true); // paid after the 28th: keep it aside
  assert.equal(reminderNeeded(member({ paydayDay: 25 }), cover), true); // covered money about to come out
  assert.equal(reminderNeeded(member({ paydayDay: 25 }), { ...cover, status: "repaid" }), false);
});

test("the 40% cap counts what you already pay in other circles", () => {
  const p = member({ monthlyIncome: 900 }); // limit OMR 360
  assert.equal(checkEligibility(p, 200, 0).allowed, true);
  const e = checkEligibility(p, 200, 200);
  assert.equal(e.allowed, false);
  assert.equal(firstBlock(e), "You already pay OMR 200 a month. Your limit is OMR 360 a month (40% of your salary)");
  assert.equal(checkEligibility(p, 100, 200).allowed, true); // 300 of 360
  assert.equal(checkEligibility(p, 10, 360).allowed, false);
});

test("best fit: the largest amount that keeps everything you pay at 10% of salary or less", async () => {
  const { suggestAmount } = await import("./rules.ts");
  const { DEMO_PROFILES } = await import("./seed.ts");
  const p = (key: string) => DEMO_PROFILES.find((d) => d.key === key)!.profile;
  const faisal = suggestAmount(p("faisal"))!; // salary 900: 10% is 90
  assert.equal(faisal.amount, 50);
  assert.deepEqual(faisal.reasons, [
    "OMR 50 is 5.6% of your salary.",
    "We suggest keeping it to 10% or less, so your risk score stays lower.",
    "It leaves you OMR 310 under your limit.",
  ]);
  assert.equal(suggestAmount(p("salim"))!.amount, 30); // salary 400: 10% is 40
  assert.equal(suggestAmount(p("maryam"))!.amount, 100); // salary 1,400: 10% is 140
  assert.equal(suggestAmount(p("fatma")), null, "score too low: nothing to suggest");
  // What you already pay counts: Faisal paying OMR 50 elsewhere has OMR 40 left under 10%.
  const again = suggestAmount(p("faisal"), 50)!;
  assert.equal(again.amount, 30);
  assert.match(again.reasons[0], /With the OMR 50 you already pay, you would pay OMR 80 a month, 8.9% of your salary/);
  // A small salary: even OMR 10 is over 10%, so the smallest amount.
  const small = suggestAmount({ monthlyIncome: 80, creditScore: 700 })!;
  assert.equal(small.amount, 10);
  assert.match(small.reasons[1], /smallest amount/);
});
