// The optional AI layer for the circle view, kept pure so it can be tested.
// The route (app/api/explain/route.ts) sends these facts to the model and
// accepts its reply only if it passes `checkReply`; otherwise the templates in
// lib/nudge.ts are used. The template is always the source of truth.

import { MAX_QUESTION_CHARS, templateAnswer, type AskInput, type AskResult } from "./answers.ts";
import { circleTitle, dateLabel, formatOMR, ordinalDay } from "./format.ts";
import { nudgeMessage, riskExplanation, safeFirstName } from "./nudge.ts";
import { AMOUNT_OPTIONS, DRAW_DAY, PERIOD_OPTIONS, depositFor, potValue, riskInCircle } from "./rules.ts";
import type { BridgeAdvance, Circle, Member } from "./types.ts";

export const AI_TIMEOUT_MS = 4000;
export const NUDGE_MAX_WORDS = 60;

export type ExplainInput = { member: Member; circle: Circle; advance: BridgeAdvance | null };

export type ExplainResult = {
  explanation: string;
  nudge: string;
  source: "ai" | "template";
  note: string; // plain-language: where the text came from
};

/** The templates: instant, deterministic, always available. */
export function templateResult({ member, circle, advance }: ExplainInput, note: string): ExplainResult {
  const risk = riskInCircle(member, circle);
  return {
    explanation: riskExplanation(member, risk),
    nudge: nudgeMessage(member, circle, advance).text,
    source: "template",
    note,
  };
}

/** Every fact the model may use, one per line. Nothing else goes in the prompt. */
export function factSheet({ member, circle, advance }: ExplainInput): string {
  const risk = riskInCircle(member, circle);
  const nudge = nudgeMessage(member, circle, advance);
  const first = safeFirstName(member.name);
  const lines = [
    `Member first name: ${first}`,
    `Risk score: ${risk.score} out of 100, band ${risk.band} (0 to 29 green, 30 to 59 amber, 60 to 100 red)`,
    ...risk.factors.map((f) => `Risk factor, ${f.label}: ${f.detail} (+${f.points} points)`),
    `Circle: ${circleTitle(circle)}, collected and drawn on the ${ordinalDay(DRAW_DAY)} of each month`,
    `Each month a randomizer picks one member who has not won yet to receive the pot`,
    `Deposit held by the bank: ${formatOMR(depositFor(circle.contribution))}, refunded when the circle ends`,
    `Salary lands on the ${ordinalDay(member.paydayDay)} of each month`,
    `The nudge is ${nudge.when.charAt(0).toLowerCase()}${nudge.when.slice(1)}`,
    advance
      ? `Bridge cover: ${advance.status}, ${formatOMR(advance.amount)} with a ${formatOMR(advance.fee)} fee, repaid automatically on payday, the ${ordinalDay(advance.repayOn)}`
      : "Bridge cover: none",
    `Reference nudge (same facts, plain wording): ${nudge.text}`,
  ];
  return lines.join("\n");
}

export const SYSTEM_PROMPT = `You write short texts for a bank's savings-circle app. This is a simulated demo with invented members.

Use only the facts you are given. Never add a number, amount, date, percentage or name that is not in the facts, and never round or convert amounts: copy them exactly as written (for example "OMR 50" or "OMR 30.6").

Write two things:
1. explanation: exactly one short sentence telling the member their risk score and whether it is low, medium or high. Do not list the reasons: the app shows them separately.
2. nudge: one short, friendly sentence to the member, addressed by first name, at most 30 words. It must match the situation in the facts (money we covered being paid back, or a reminder before the 28th). No emoji, no exclamation marks, no pressure.

The readers may have basic English. Use short sentences and everyday words: say "payout", not "pot"; "we covered you", not "bridge cover". No jargon.`;

/** Numbers in a text, normalised: "OMR 1,100.5" -> "1100.5", "28th" -> "28". */
function numbers(text: string): string[] {
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, ""));
}

function sentences(text: string): number {
  return text
    .trim()
    .split(/(?<=[.?!])\s+(?=[A-Z])/)
    .filter(Boolean).length;
}

/**
 * Accept the model's reply only if it is well formed and every number in it
 * appears in the facts. Returns the problem in plain language, or null.
 */
export function checkReply(reply: unknown, facts: string): string | null {
  if (!reply || typeof reply !== "object") return "the reply was not in the expected format";
  const { explanation, nudge } = reply as Record<string, unknown>;
  if (typeof explanation !== "string" || typeof nudge !== "string" || !explanation.trim() || !nudge.trim()) {
    return "the reply was missing a text";
  }
  if (sentences(explanation) !== 1) return "the explanation was not one sentence";
  if (sentences(nudge) !== 1) return "the nudge was not one sentence";
  if (nudge.trim().split(/\s+/).length > NUDGE_MAX_WORDS) return "the nudge was too long";
  const known = new Set(numbers(facts));
  const unknown = numbers(`${explanation} ${nudge}`).filter((n) => !known.has(n));
  if (unknown.length > 0) return `the reply used a number not in the facts (${unknown[0]})`;
  return null;
}

/** Light shape check on the request body; the route answers 400 otherwise. */
// Limits on what the route accepts. Anything outside them is a bad request,
// never text for the model.
export const MAX_BODY_CHARS = 20_000;
export const MAX_NAME_CHARS = 60;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const isNum = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 40;

/**
 * Checks every field the route uses, with its type and range, and rebuilds
 * clean objects (unknown fields are dropped). Returns null for anything off.
 */
export function parseInput(body: unknown): ExplainInput | null {
  if (!isObj(body)) return null;
  const { member: m, circle: c, advance: a } = body;
  if (!isObj(m) || !isObj(c)) return null;

  const h = m.history;
  if (
    !isId(m.id) ||
    !(m.name === null || (typeof m.name === "string" && m.name.length <= MAX_NAME_CHARS)) ||
    !isNum(m.monthlyIncome, 1, 100_000) ||
    !isInt(m.paydayDay, 1, 30) ||
    !(m.creditScore === null || isInt(m.creditScore, 300, 900)) ||
    !isObj(h) ||
    !isInt(h.onTime, 0, 1000) ||
    !isInt(h.late, 0, 1000) ||
    !isInt(h.missed, 0, 1000)
  ) {
    return null;
  }
  const member: Member = {
    id: m.id,
    isYou: m.isYou === true,
    name: m.name as string | null,
    monthlyIncome: m.monthlyIncome,
    paydayDay: m.paydayDay,
    creditScore: m.creditScore as number | null,
    history: { onTime: h.onTime, late: h.late, missed: h.missed },
  };

  const months = c.months;
  if (
    !isId(c.id) ||
    typeof c.contribution !== "number" ||
    !AMOUNT_OPTIONS.includes(c.contribution) ||
    typeof months !== "number" ||
    !PERIOD_OPTIONS.includes(months) ||
    !Array.isArray(c.memberIds) ||
    c.memberIds.length > months ||
    !c.memberIds.every(isId) ||
    !Array.isArray(c.winners) ||
    c.winners.length > months ||
    !c.winners.every(isId) ||
    !(c.status === "forming" || c.status === "active" || c.status === "complete") ||
    !isInt(c.createdMonth, 0, 1000) ||
    !(c.startMonth === null || isInt(c.startMonth, 0, 1000)) ||
    !isObj(c.aliases) ||
    !Object.values(c.aliases).every((v) => typeof v === "string" && v.length <= 40)
  ) {
    return null;
  }
  const circle: Circle = {
    id: c.id,
    contribution: c.contribution,
    months,
    memberIds: c.memberIds,
    aliases: c.aliases as Record<string, string>,
    status: c.status,
    createdMonth: c.createdMonth,
    startMonth: c.startMonth as number | null,
    winners: c.winners,
  };

  let advance: BridgeAdvance | null = null;
  if (a !== null && a !== undefined) {
    if (
      !isObj(a) ||
      !isId(a.memberId) ||
      !isId(a.circleId) ||
      !isInt(a.month, 0, 1000) ||
      !isNum(a.amount, 0, c.contribution) ||
      !isNum(a.fee, 0, c.contribution) ||
      !isInt(a.repayOn, 1, 30) ||
      !isInt(a.repayMonth, 0, 1000) ||
      !(a.status === "active" || a.status === "repaid")
    ) {
      return null;
    }
    advance = {
      memberId: a.memberId,
      circleId: a.circleId,
      month: a.month,
      amount: a.amount,
      fee: a.fee,
      repayOn: a.repayOn,
      repayMonth: a.repayMonth,
      status: a.status,
    };
  }
  return { member, circle, advance };
}


// --- Ask a question -------------------------------------------------------------
// Same route, same guard rails: the question is answered from the facts plus the
// ready answer, and any reply with a number not in them falls back to the ready
// answer (lib/answers.ts).

export const ANSWER_MAX_WORDS = 60;

/** The ask request: the explain input plus today's date and the question. */
export function parseAsk(body: unknown): AskInput | null {
  const base = parseInput(body);
  if (!base || !isObj(body)) return null;
  const { clock: k, question: q } = body;
  if (!isObj(k) || !isInt(k.month, 0, 1000) || !isInt(k.day, 1, 30)) return null;
  if (typeof q !== "string" || !q.trim() || q.length > MAX_QUESTION_CHARS) return null;
  return { ...base, clock: { month: k.month, day: k.day }, question: q.trim() };
}

export function askTemplate(input: AskInput, note: string): AskResult {
  return { answer: templateAnswer(input), source: "template", note };
}

/** The facts for a question: the explain facts, today, the payout, and the ready answer. */
export function askFacts(input: AskInput): string {
  const { circle, clock } = input;
  const won = circle.winners.includes(input.member.id);
  return [
    factSheet(input),
    `Today: the ${dateLabel(clock)}`,
    `Payout each person gets once: ${formatOMR(potValue(circle.contribution, circle.months))}`,
    `Circle status: ${circle.status}, ${circle.winners.length} of ${circle.months} people paid so far`,
    `The member ${won ? "has already got their payout" : "has not got their payout yet"}`,
    `Reference answer (correct, same facts): ${templateAnswer(input)}`,
  ].join("\n");
}

export const ASK_PROMPT = `You answer a member's question about their savings circle in a bank's app. This is a simulated demo with invented members.

Use only the facts you are given. Never add a number, amount, date, percentage or name that is not in the facts, and never round or convert amounts: copy them exactly as written.

Answer in one or two short sentences, at most 40 words, speaking to the member as "you". Start from the reference answer; you may reword it to fit the question better. If the facts do not answer the question, say you can only help with their circle: their payout, what they pay, their deposit, their risk score, or what happens if they are short. Never give financial advice.

The readers may have basic English. Use short sentences and everyday words: say "payout", not "pot"; "we covered you", not "bridge cover". No jargon, no emoji, no exclamation marks.`;

/** Accept the model's answer only if it is short and every number is in the facts. */
export function checkAnswer(reply: unknown, facts: string): string | null {
  if (!reply || typeof reply !== "object") return "the reply was not in the expected format";
  const { answer } = reply as Record<string, unknown>;
  if (typeof answer !== "string" || !answer.trim()) return "the reply was missing a text";
  if (sentences(answer) > 2) return "the answer was more than two sentences";
  if (answer.trim().split(/\s+/).length > ANSWER_MAX_WORDS) return "the answer was too long";
  const known = new Set(numbers(facts));
  const unknown = numbers(answer).filter((n) => !known.has(n));
  if (unknown.length > 0) return `the reply used a number not in the facts (${unknown[0]})`;
  return null;
}
