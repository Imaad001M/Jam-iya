// Tests for joining and matching (lib/matching.ts).
import { test } from "node:test";
import assert from "node:assert/strict";

import { YOU_ID, addApplicant, fillCircle, joinCircle, makeApplicant, signUp } from "./matching.ts";
import { AMOUNT_OPTIONS, PERIOD_OPTIONS, checkEligibility, depositFor } from "./rules.ts";
import { DEMO_PROFILES, createSeed } from "./seed.ts";

const maryam = DEMO_PROFILES.find((p) => p.key === "maryam")!.profile;
const fatma = DEMO_PROFILES.find((p) => p.key === "fatma")!.profile;

test("joining needs a sign-up", () => {
  const r = joinCircle(createSeed(), 50, 6);
  assert.equal(r.circleId, null);
});

test("an ineligible user cannot join", () => {
  const s = signUp(createSeed(), fatma); // score 480
  assert.equal(joinCircle(s, 10, 3).circleId, null);
});

test("joining creates a forming circle with you in it and an alias", () => {
  const s = signUp(createSeed(), maryam);
  const { state, circleId } = joinCircle(s, 50, 6);
  const c = state.circles.find((x) => x.id === circleId)!;
  assert.equal(c.status, "forming");
  assert.deepEqual(c.memberIds, [YOU_ID]);
  assert.ok(c.aliases[YOU_ID]);
});

test("every matched applicant passes the entry check, for every option", () => {
  const rich = { name: "Test", monthlyIncome: 7000, paydayDay: 25, creditScore: 800 };
  for (const amount of AMOUNT_OPTIONS) {
    for (const months of PERIOD_OPTIONS) {
      const { state, circleId } = joinCircle(signUp(createSeed(), rich), amount, months);
      const c = state.circles.find((x) => x.id === circleId)!;
      for (let i = 1; i < months; i++) {
        assert.equal(checkEligibility(makeApplicant(c, i), amount).allowed, true, `${amount} x ${months}, seat ${i}`);
      }
    }
  }
});

test("the circle starts when full: unique aliases, deposits held", () => {
  const s = signUp(createSeed(), maryam);
  const joined = joinCircle(s, 50, 6);
  let state = joined.state;
  for (let i = 0; i < 4; i++) state = addApplicant(state, joined.circleId!);
  assert.equal(state.circles[0].status, "forming");
  state = addApplicant(state, joined.circleId!);
  const c = state.circles[0];
  assert.equal(c.status, "active");
  assert.equal(c.memberIds.length, 6);
  assert.equal(new Set(Object.values(c.aliases)).size, 6);
  assert.equal(state.deposits.length, 6);
  assert.ok(state.deposits.every((d) => d.amount === depositFor(50) && d.status === "held"));
  assert.equal(state.notifications.at(-1)!.title, "Your circle is full");
  // Draw day (28th) is still ahead of the 18th, so the first draw is this month.
  assert.equal(c.startMonth, 0);
});

test("matching is deterministic", () => {
  const run = () => {
    const s = signUp(createSeed(), maryam);
    const j = joinCircle(s, 30, 9);
    return fillCircle(j.state, j.circleId!);
  };
  assert.deepEqual(run(), run());
});

test("you cannot join circles that together go over the 40% cap", async () => {
  const { joinCircle, monthlyCommitment, signUp, YOU_ID } = await import("./matching.ts");
  const { DEMO_PROFILES, createSeed } = await import("./seed.ts");
  const faisal = DEMO_PROFILES.find((p) => p.key === "faisal")!.profile; // OMR 900, limit 360
  const first = joinCircle(signUp(createSeed(), faisal), 200, 12);
  assert.ok(first.circleId);
  assert.equal(monthlyCommitment(first.state, YOU_ID), 200);
  assert.equal(joinCircle(first.state, 200, 12).circleId, null); // 400 > 360
  assert.ok(joinCircle(first.state, 100, 6).circleId); // 300 <= 360
});

test("only the offered amounts and periods can be joined", () => {
  const s = signUp(createSeed(), maryam);
  assert.equal(joinCircle(s, 7, 6).circleId, null); // OMR 7 is not an option
  assert.equal(joinCircle(s, 50, 1000).circleId, null); // 1,000 months is not an option
  assert.equal(joinCircle(s, 50, 0).circleId, null);
  assert.equal(joinCircle(s, Number.NaN, 6).circleId, null);
  assert.ok(joinCircle(s, 50, 6).circleId);
});

test("employer pilot: matched only with colleagues who share your payday", () => {
  const aisha = DEMO_PROFILES.find((p) => p.key === "aisha")!.profile;
  const { state, circleId } = joinCircle(signUp(createSeed(), aisha), 50, 6);
  const full = fillCircle(state, circleId!);
  const circle = full.circles.find((c) => c.id === circleId)!;
  assert.equal(circle.status, "active");
  assert.equal(circle.employer, aisha.employer);
  assert.equal(circle.payday, aisha.paydayDay);
  for (const id of circle.memberIds) {
    const m = full.members.find((x) => x.id === id)!;
    assert.equal(m.employer, aisha.employer, `${id} works at the same employer`);
    assert.equal(m.paydayDay, aisha.paydayDay, `${id} is paid on the same day`);
  }
});

test("without an employer, matching is open as before", () => {
  const faisal = DEMO_PROFILES.find((p) => p.key === "faisal")!.profile;
  const { state, circleId } = joinCircle(signUp(createSeed(), faisal), 50, 6);
  const circle = fillCircle(state, circleId!).circles.find((c) => c.id === circleId)!;
  assert.equal(circle.employer, null);
  assert.equal(circle.payday, null);
});
