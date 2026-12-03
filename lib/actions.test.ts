// Tests for screen actions and message templates.
import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptOffer, applySuggestedOrder, declineOffer } from "./actions.ts";
import { nudgeMessage, riskExplanation } from "./nudge.ts";
import { riskInCircle } from "./rules.ts";
import { CIRCLE_A_ID, FAISAL_ID, createSeed } from "./seed.ts";
import { advanceMonth } from "./simulate.ts";
import type { DemoState } from "./types.ts";

const atMonth5 = (): DemoState => advanceMonth(advanceMonth(advanceMonth(createSeed())));
const circleA = (s: DemoState) => s.circles.find((c) => c.id === CIRCLE_A_ID)!;
const faisal = (s: DemoState) => s.members.find((m) => m.id === FAISAL_ID)!;

test("accepting Faisal's offer bridges his Month 5 contribution and logs it", () => {
  const s = acceptOffer(atMonth5(), FAISAL_ID, CIRCLE_A_ID, 4);
  assert.equal(s.advances.find((a) => a.memberId === FAISAL_ID)!.status, "accepted");
  assert.equal(s.contributions.find((c) => c.memberId === FAISAL_ID && c.month === 4)!.status, "bridged");
  assert.match(s.events.at(-1)!.text, /accepted a bridge advance of OMR 30\.000 \(fee OMR 0\.600\)/);
});

test("accept and decline do nothing without an open offer", () => {
  const seed = createSeed();
  assert.equal(acceptOffer(seed, FAISAL_ID, CIRCLE_A_ID, 1), seed);
  const declined = declineOffer(atMonth5(), FAISAL_ID, CIRCLE_A_ID, 4);
  assert.equal(declined.advances.find((a) => a.memberId === FAISAL_ID)!.status, "declined");
  assert.equal(acceptOffer(declined, FAISAL_ID, CIRCLE_A_ID, 4), declined);
});

test("applying the suggested order moves Faisal after Joseph and logs it", () => {
  const s = applySuggestedOrder(atMonth5(), CIRCLE_A_ID);
  assert.deepEqual(circleA(s).payoutOrder.slice(4), ["joseph", FAISAL_ID]);
  assert.match(s.events.at(-1)!.text, /payout order updated: Joseph D'Souza to Month 5, Faisal Al Harthy to Month 6/);
  // Applying again changes nothing
  assert.equal(applySuggestedOrder(s, CIRCLE_A_ID), s);
});

test("risk explanation names the score, band and biggest factors from the facts", () => {
  const s = atMonth5();
  const text = riskExplanation(faisal(s), riskInCircle(faisal(s), circleA(s)));
  assert.match(text, /^Faisal's risk score is 60 out of 100, which is high \(red\)\./);
  assert.match(text, /payment history of 12 on time, 7 late, 0 missed \(\+35\)/);
});

test("nudge: offer first, then payday-after-due, then payday-before-due", () => {
  const s = atMonth5();
  const offer = s.advances.find((a) => a.status === "offered")!;
  assert.match(nudgeMessage(faisal(s), circleA(s), offer).text, /OMR 30\.000 short/);
  assert.match(nudgeMessage(faisal(s), circleA(s), null).text, /the day before your salary lands on the 28th/);
  const aisha = s.members.find((m) => m.id === "aisha")!;
  const n = nudgeMessage(aisha, circleA(s), null);
  assert.equal(n.sendDay, 25);
  assert.match(n.text, /salary's in/);
});

test("nudge after accepting: the advance covered it, repaid from salary", () => {
  const s = acceptOffer(atMonth5(), FAISAL_ID, CIRCLE_A_ID, 4);
  const accepted = s.advances.find((a) => a.memberId === FAISAL_ID)!;
  const n = nudgeMessage(faisal(s), circleA(s), accepted);
  assert.equal(n.sendDay, 28);
  assert.match(n.text, /covered by the bridge advance/);
  assert.match(n.text, /OMR 30\.600 is repaid/);
});
