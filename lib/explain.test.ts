// Tests for the AI layer's guard rails (lib/explain.ts). No network calls.
import { test } from "node:test";
import assert from "node:assert/strict";

import { checkReply, factSheet, parseInput, templateResult } from "./explain.ts";
import { YOU_ID, fillCircle, joinCircle, signUp } from "./matching.ts";
import { DEMO_PROFILES, createSeed } from "./seed.ts";

const faisal = DEMO_PROFILES.find((p) => p.key === "faisal")!.profile;
const j = joinCircle(signUp(createSeed(), faisal), 10, 6);
const state = fillCircle(j.state, j.circleId!);
const input = {
  member: state.members.find((m) => m.id === YOU_ID)!,
  circle: state.circles[0],
  advance: null,
};
const facts = factSheet(input);

test("fact sheet carries the score, factors, deposit and draw day", () => {
  assert.match(facts, /Risk score: 25 out of 100, band green/);
  assert.match(facts, /Payday timing: Salary lands on the 30th, after the 28th draw day \(\+10 points\)/);
  assert.match(facts, /OMR 10\.000 a month for 6 months, collected and drawn on the 28th/);
  assert.match(facts, /Deposit held by the bank: OMR 15\.000/);
});

test("template result says 'Your' and why it was used", () => {
  const r = templateResult(input, "No API key set");
  assert.equal(r.source, "template");
  assert.match(r.explanation, /^Your risk score is 25 out of 100/);
  assert.equal(r.note, "No API key set");
});

test("a reply built only from the facts passes", () => {
  const reply = {
    explanation: "Your risk score is 25 out of 100, in the green band. It comes from a credit score of 560 (+15 points) and salary landing on the 30th (+10 points).",
    nudge: "Hi Faisal, OMR 10.000 is collected on the 28th, before your salary lands on the 30th. Keeping it in your wallet avoids bridge cover.",
  };
  assert.equal(checkReply(reply, facts), null);
});

test("an invented number is rejected", () => {
  const reply = {
    explanation: "Your risk score is 25 out of 100. You are late 40% of the time.",
    nudge: "Hi Faisal, OMR 10.000 is collected on the 28th.",
  };
  assert.match(checkReply(reply, facts)!, /number not in the facts \(40\)/);
});

test("a rounded amount is rejected", () => {
  const reply = {
    explanation: "Your risk score is 25 out of 100. Payday timing adds the most.",
    nudge: "Hi Faisal, OMR 10.0 is collected on the 28th.",
  };
  assert.match(checkReply(reply, facts)!, /number not in the facts \(10\.0\)/);
});

test("wrong sentence count or shape falls back", () => {
  assert.match(checkReply({ explanation: "One sentence only.", nudge: "Hi." }, facts)!, /two sentences/);
  assert.match(checkReply({ explanation: 3 }, facts)!, /missing a text/);
  assert.match(checkReply(null, facts)!, /format/);
});

test("parseInput rejects a malformed body", () => {
  assert.equal(parseInput({ member: { name: 1 } }), null);
  assert.ok(parseInput(input));
});
