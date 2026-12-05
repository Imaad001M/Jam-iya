// The optional AI layer for the circle view, kept pure so it can be tested.
// The route (app/api/explain/route.ts) sends these facts to the model and
// accepts its reply only if it passes `checkReply`; otherwise the templates in
// lib/nudge.ts are used. The template is always the source of truth.

import { circleTitle, formatOMR, ordinalDay } from "./format.ts";
import { nudgeMessage, riskExplanation } from "./nudge.ts";
import { DRAW_DAY, depositFor, riskInCircle } from "./rules.ts";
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
  const first = (member.name ?? "there").split(" ")[0];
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
1. explanation: exactly one short sentence explaining the member's risk score to the member. Name the score, then the factors that add the most points.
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
export function parseInput(body: unknown): ExplainInput | null {
  if (!body || typeof body !== "object") return null;
  const { member, circle, advance } = body as Record<string, unknown>;
  const m = member as Member | undefined;
  const c = circle as Circle | undefined;
  if (
    !m ||
    typeof m.monthlyIncome !== "number" ||
    typeof m.paydayDay !== "number" ||
    !m.history ||
    !c ||
    typeof c.contribution !== "number" ||
    typeof c.months !== "number" ||
    !Array.isArray(c.winners)
  ) {
    return null;
  }
  const a = advance && typeof advance === "object" ? (advance as BridgeAdvance) : null;
  return { member: m, circle: c, advance: a };
}
