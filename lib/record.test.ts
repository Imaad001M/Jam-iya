// Tests for the payment record (lib/record.ts) and the ready answers (lib/answers.ts).
import { test } from "node:test";
import assert from "node:assert/strict";

import { SUGGESTED_QUESTIONS, templateAnswer, topicOf } from "./answers.ts";
import { checkAnswer, askFacts, parseAsk } from "./explain.ts";
import { YOU_ID, joinCircle, signUp } from "./matching.ts";
import { paymentRecord, recordLines } from "./record.ts";
import { DEMO_PROFILES, createSeed } from "./seed.ts";
import { advanceToNextDraw } from "./simulate.ts";
import type { DemoState } from "./types.ts";

const faisal = DEMO_PROFILES.find((p) => p.key === "faisal")!.profile;
const start = (): DemoState => joinCircle(signUp(createSeed(), faisal), 50, 6).state;

// Faisal's demo: one payout day paid, then short (we cover him), then paid back.
const first = advanceToNextDraw(start());
const short = advanceToNextDraw({ ...first, demo: { shortNextDraw: true } });
const repaid = advanceToNextDraw(short);

test("the record starts empty", () => {
  const r = paymentRecord(start(), YOU_ID);
  assert.equal(r.payments, 0);
  assert.deepEqual(recordLines(r, true), ["Your record starts on your first payout day."]);
});

test("the record counts paid, covered and paid back", () => {
  assert.deepEqual(paymentRecord(short, YOU_ID), { payments: 2, paidInFull: 1, covered: 1, paidBack: 0, owed: 1, finished: 0 });
  const r = paymentRecord(repaid, YOU_ID);
  assert.equal(r.paidBack, 1);
  assert.equal(r.owed, 0);
  const lines = recordLines(r, true);
  assert.equal(lines[0], `You paid in full ${r.paidInFull} of ${r.payments} times.`);
  assert.ok(lines.includes("We covered you 1 time. You paid it all back."));
});

test("no credit score: the record says it can help get one", () => {
  const lines = recordLines(paymentRecord(first, YOU_ID), false);
  assert.match(lines.at(-1)!, /no credit score yet/);
});

const ask = (state: DemoState, question: string) => {
  const circle = state.circles[0];
  const member = state.members.find((m) => m.id === YOU_ID)!;
  const advance = state.advances.filter((a) => a.memberId === YOU_ID).at(-1) ?? null;
  return { member, circle, advance, clock: state.clock, question };
};

test("questions find their topic", () => {
  assert.deepEqual(SUGGESTED_QUESTIONS.map(topicOf), ["payout", "short", "deposit", "risk"]);
  assert.equal(topicOf("How much do I pay?"), "pay");
  assert.equal(topicOf("Is it fair?"), "draw");
  assert.equal(topicOf("What is the weather?"), "other");
});

test("ready answers use the circle's own numbers", () => {
  assert.match(templateAnswer(ask(short, "What if I am short?")), /^We covered OMR 30 for you\. OMR 30\.6 comes out/);
  assert.match(templateAnswer(ask(first, "What if I am short?")), /we pay the rest .* the 30th, with a 2% fee/);
  assert.match(templateAnswer(ask(first, "When do I get my deposit back?")), /deposit of OMR 75/);
  assert.match(templateAnswer(ask(first, "How much do I pay?")), /OMR 50 .* salary comes on the 30th, after that/);
  assert.match(templateAnswer(ask(first, "Tell me a joke")), /I can answer questions about your circle/);
});

test("an AI answer must keep to the facts", () => {
  const input = ask(first, "When do I get my deposit back?");
  const facts = askFacts(input);
  assert.equal(checkAnswer({ answer: "You get your OMR 75 deposit back when the circle ends." }, facts), null);
  assert.match(checkAnswer({ answer: "You get OMR 80 back." }, facts)!, /number not in the facts \(80\)/);
  assert.match(checkAnswer({ answer: "One. Two. Three." }, facts)!, /more than two sentences/);
});

test("parseAsk needs a short question and a valid date", () => {
  const input = ask(first, "When do I get paid?");
  assert.ok(parseAsk(input));
  assert.equal(parseAsk({ ...input, question: "" }), null);
  assert.equal(parseAsk({ ...input, question: "x".repeat(201) }), null);
  assert.equal(parseAsk({ ...input, clock: { month: 0, day: 99 } }), null);
});
