// Tests for the Arabic version (lib/i18n.ts): every sentence the app builds
// during the demo comes out fully in Arabic, with no English left over.
import { test } from "node:test";
import assert from "node:assert/strict";

import { SUGGESTED_QUESTIONS, templateAnswer } from "./answers.ts";
import { circleTitle, dateLabel } from "./format.ts";
import { arCount, toArabic, translate } from "./i18n.ts";
import { ALIASES, YOU_ID, joinCircle, monthlyCommitment, signUp } from "./matching.ts";
import { nudgeMessage, riskExplanation } from "./nudge.ts";
import { paymentRecord, recordLines } from "./record.ts";
import { AMOUNT_OPTIONS, RISK_RULES, checkEligibility, riskInCircle } from "./rules.ts";
import { BUREAU_RESULTS, DEMO_PROFILES, createSeed } from "./seed.ts";
import { advanceToNextDraw } from "./simulate.ts";
import type { DemoState } from "./types.ts";

/** English left in an Arabic sentence. Product names and draw codes may stay. */
function leftover(ar: string): string | null {
  const rest = ar.replace(/\b(Claude|Anthropic)\b/g, "").replace(/\b[0-9A-F]{8}\b/g, "");
  return /[A-Za-z]/.test(rest) ? rest : null;
}

function assertArabic(en: string) {
  const ar = toArabic(en);
  assert.equal(leftover(ar), null, `not fully translated:\n  en: ${en}\n  ar: ${ar}`);
}

/** Every sentence a member sees, from one person's whole circle. */
function sentencesFrom(state: DemoState): string[] {
  const me = state.members.find((m) => m.id === YOU_ID)!;
  const out: string[] = [];
  for (const n of state.notifications) out.push(n.title, n.text);
  for (const circle of state.circles) {
    out.push(circleTitle(circle));
    const risk = riskInCircle(me, circle);
    out.push(riskExplanation(me, risk));
    for (const f of risk.factors) out.push(f.label, f.detail);
    const advance = state.advances.filter((a) => a.circleId === circle.id).at(-1) ?? null;
    const nudge = nudgeMessage(me, circle, advance?.status === "active" ? advance : null);
    out.push(nudge.when, nudge.text);
    const questions = [...SUGGESTED_QUESTIONS, "How much do I pay?", "Is there a fee?", "Can others see my name?", "Is the draw fair?", "What is the weather?"];
    for (const question of questions) out.push(templateAnswer({ member: me, circle, advance, clock: state.clock, question }));
  }
  out.push(...recordLines(paymentRecord(state, YOU_ID), me.creditScore !== null));
  return out;
}

function runCircle(profileKey: string, amount: number, months: number): DemoState[] {
  const profile = DEMO_PROFILES.find((p) => p.key === profileKey)!.profile;
  let s = joinCircle(signUp(createSeed(), profile), amount, months).state;
  const states = [s];
  for (let i = 0; i < months; i++) {
    s = advanceToNextDraw({ ...s, demo: { shortNextDraw: i === 1 } });
    states.push(s);
  }
  return states;
}

test("Faisal's and Khalid's whole circles read fully in Arabic", () => {
  for (const states of [runCircle("faisal", 50, 6), runCircle("khalid", 100, 3), runCircle("maryam", 200, 12)]) {
    for (const s of states) for (const en of sentencesFrom(s)) assertArabic(en);
  }
});

test("every entry check reason reads in Arabic", () => {
  for (const { profile } of DEMO_PROFILES) {
    const state = joinCircle(signUp(createSeed(), profile), 10, 3).state;
    for (const a of AMOUNT_OPTIONS) {
      for (const paying of [0, monthlyCommitment(state, YOU_ID)]) {
        for (const r of checkEligibility(profile, a, paying).reasons) assertArabic(r.text);
      }
    }
  }
});

test("the bank's at-risk reasons read in Arabic", async () => {
  const { circleHealth } = await import("./bank.ts");
  for (const states of [runCircle("faisal", 50, 6), runCircle("khalid", 100, 3)]) {
    for (const s of states) for (const c of s.circles) for (const r of circleHealth(s, c).reasons) assertArabic(r);
  }
});

test("every best-fit reason reads in Arabic", async () => {
  const { suggestAmount } = await import("./rules.ts");
  for (const { profile } of DEMO_PROFILES) {
    for (const paying of [0, 30]) {
      for (const r of suggestAmount(profile, paying)?.reasons ?? []) assertArabic(r);
    }
  }
  for (const r of suggestAmount({ monthlyIncome: 80, creditScore: 700 })!.reasons) assertArabic(r);
});

test("fixed texts: rules, people, nicknames, bureau results", () => {
  for (const rule of Object.values(RISK_RULES)) assertArabic(rule);
  for (const p of DEMO_PROFILES) {
    assertArabic(p.profile.name!);
    assertArabic(p.shows);
  }
  for (const b of BUREAU_RESULTS) assertArabic(b.label);
  for (const a of ALIASES) assertArabic(a);
});

test("amounts, dates and counts use Arabic forms", () => {
  assert.equal(toArabic("OMR 1,200"), "1,200 ر.ع.");
  assert.equal(toArabic(dateLabel({ month: 2, day: 28 })), "28 من الشهر 3");
  assert.equal(toArabic(circleTitle({ contribution: 50, months: 12 })), "50 ر.ع. شهرياً لمدة 12 شهراً");
  assert.equal(arCount(1, "months"), "شهر واحد");
  assert.equal(arCount(2, "people"), "شخصان");
  assert.equal(arCount(6, "people"), "6 أشخاص");
  assert.equal(arCount(17, "times"), "17 مرة");
});

test("unknown text stays in English, and English mode only fills the slots", () => {
  assert.equal(toArabic("Something new"), "Something new");
  assert.equal(translate("en", "Payout {#a} of {#b}", { a: 2, b: 6 }), "Payout 2 of 6");
  assert.equal(translate("ar", "Payout {#a} of {#b}", { a: 2, b: 6 }), "الدفعة 2 من 6");
});

test("the suggested questions, asked in Arabic, find the same topics", async () => {
  const { topicOf } = await import("./answers.ts");
  for (const q of SUGGESTED_QUESTIONS) assert.equal(topicOf(toArabic(q)), topicOf(q), q);
  assert.equal(topicOf("كم أدفع كل شهر؟"), "pay");
  assert.equal(topicOf("هل توجد رسوم؟"), "fee");
  assert.equal(topicOf("ما الطقس اليوم؟"), "other");
});

test("message previews and the employer pilot read in Arabic", async () => {
  const { smsSize, smsSizeLine } = await import("./messages.ts");
  for (const text of ["Hi", "a".repeat(200), "س".repeat(71)]) assertArabic(smsSizeLine(smsSize(text)));
  const aisha = DEMO_PROFILES.find((p) => p.key === "aisha")!.profile;
  assertArabic(aisha.employer!);
  for (const n of [3, 6, 12]) {
    assertArabic(`We find ${n} colleagues who chose the same. They only see your nickname.`);
    assertArabic(`We find ${n} colleagues.`);
  }
  assertArabic(translate("en", "Employer pilot: only colleagues at {x}, all paid on the {@d}.", { x: aisha.employer!, d: "25th" }));
  assertArabic(translate("en", "Only colleagues at {x}, all paid on the {@d}.", { x: aisha.employer!, d: "25th" }));
  // Aisha's whole circle, every sentence.
  let s = joinCircle(signUp(createSeed(), aisha), 50, 6).state;
  for (let i = 0; i < 6; i++) {
    s = advanceToNextDraw(s);
    for (const en of sentencesFrom(s)) assertArabic(en);
  }
});
