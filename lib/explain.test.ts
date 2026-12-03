// Tests for the AI layer's guard rails (lib/explain.ts). No network calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkReply, factSheet, parseInput, templateResult } from "./explain.ts";
import { CIRCLE_A_ID, FAISAL_ID, createSeed } from "./seed.ts";

const seed = createSeed();
const input = {
  member: seed.members.find((m) => m.id === FAISAL_ID)!,
  circle: seed.circles.find((c) => c.id === CIRCLE_A_ID)!,
  offer: null,
};
const facts = factSheet(input);

test("fact sheet carries the score, every factor and the amounts", () => {
  assert.match(facts, /Risk score: 55 out of 100, band amber/);
  assert.match(facts, /Payment history: 10 on time, 6 late, 0 missed \(\+30 points\)/);
  assert.match(facts, /OMR 50\.000 a month, due on the 27th/);
});

test("template result matches lib/nudge and says why it was used", () => {
  const r = templateResult(input, "No API key set");
  assert.equal(r.source, "template");
  assert.match(r.explanation, /^Faisal's risk score is 55 out of 100/);
  assert.equal(r.note, "No API key set");
});

test("a reply built only from the facts passes", () => {
  const reply = {
    explanation: "Faisal's risk score is 55 out of 100, in the amber band. Most of it comes from 6 late payments (+30 points) and a credit score of 560 (+15 points).",
    nudge: "Hi Faisal, your OMR 50.000 for Muscat Office Circle is due on the 27th. Your salary lands on the 28th, so setting it aside early keeps you on track.",
  };
  assert.equal(checkReply(reply, facts), null);
});

test("an invented number is rejected", () => {
  const reply = {
    explanation: "Faisal's risk score is 55 out of 100. He is late 40% of the time.",
    nudge: "Hi Faisal, your OMR 50.000 is due on the 27th.",
  };
  assert.match(checkReply(reply, facts)!, /number not in the facts \(40\)/);
});

test("a rounded amount is rejected", () => {
  const reply = {
    explanation: "Faisal's risk score is 55 out of 100. Late payments add the most.",
    nudge: "Hi Faisal, your OMR 50 is due on the 27th.",
  };
  // The facts only say "OMR 50.000", so a rounded "OMR 50" counts as a new number.
  assert.match(checkReply(reply, facts)!, /number not in the facts \(50\)/);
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
