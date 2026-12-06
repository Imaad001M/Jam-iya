// Ask a question: ready answers about one member's circle, built from the same
// facts as the rest of the page. Always available and instant; the optional AI
// layer (app/api/explain/route.ts) may reword them, checked against the facts.

import { dateLabel, formatOMR, ordinalDay } from "./format.ts";
import { riskExplanation } from "./nudge.ts";
import { BRIDGE_FEE_RATE, DRAW_DAY, depositFor, potValue, riskInCircle } from "./rules.ts";
import { nextDraw } from "./simulate.ts";
import type { BridgeAdvance, Circle, Clock, Member } from "./types.ts";

export const MAX_QUESTION_CHARS = 200;

export type AskInput = {
  member: Member;
  circle: Circle;
  advance: BridgeAdvance | null; // the member's latest cover in this circle, if any
  clock: Clock; // today, for the AI facts
  question: string;
};

export type Topic = "short" | "deposit" | "risk" | "fee" | "names" | "draw" | "payout" | "pay" | "other";

export type AskResult = { answer: string; source: "ai" | "template"; note: string };

/** Questions to tap, so nobody has to type. */
export const SUGGESTED_QUESTIONS = [
  "When do I get paid?",
  "What if I am short on payout day?",
  "When do I get my deposit back?",
  "Why is my risk score this number?",
];

// First match wins, so the order matters: "short of my payout" is about being short.
// Each topic has English words and Arabic ones (Arabic has no \b word edges in
// JavaScript, so its words are matched as parts of words).
const TOPICS: [Topic, RegExp, RegExp][] = [
  ["short", /\b(short|cover|covered|can'?t pay|cannot pay|not enough|miss|late|bridge)\b/, /(ناقص|نقص|ينقص|غطي|تغطي|لا أستطيع|ما أقدر|متأخر|تأخر)/],
  ["deposit", /\b(deposit|refund|guarantee)/, /(تأمين|التأمين|وديعة|عربون|استرداد|أسترد)/],
  ["risk", /\b(risk|score)\b/, /(مخاطر|خطر|درجة|تقييم)/],
  ["fee", /\b(fee|fees|cost|charge|interest)\b/, /(رسوم|رسم|تكلفة|فائدة|عمولة)/],
  ["names", /\b(name|names|nickname|anonymous|others|members)\b/, /(اسم|أسماء|لقب|ألقاب|مجهول|الأعضاء|الآخرين)/],
  ["draw", /\b(random|chosen|choose|pick|picked|fair|draw|code|order)\b/, /(عشوائي|قرعة|سحب|يختار|اختيار|عادل|عدل|رمز|ترتيب)/],
  ["payout", /\b(payout|get paid|my turn|receive|win|won|get the money|when do i get)\b/, /(أستلم|استلم|دفعتي|دوري|أحصل|أقبض)/],
  ["pay", /\b(pay|paid|collect|take|how much|salary|amount|monthly)\b/, /(أدفع|ادفع|دفع|كم|راتب|المبلغ|شهري|يخصم|خصم)/],
];

export function topicOf(question: string): Topic {
  const q = question.toLowerCase();
  return TOPICS.find(([, en, ar]) => en.test(q) || ar.test(q))?.[0] ?? "other";
}

/** The ready answer: one to three short sentences, only facts from the circle. */
export function templateAnswer({ member, circle, advance, question }: AskInput): string {
  const pot = formatOMR(potValue(circle.contribution, circle.months));
  const amount = formatOMR(circle.contribution);
  const deposit = formatOMR(depositFor(circle.contribution));
  const won = circle.winners.indexOf(member.id);
  const forming = circle.status === "forming";
  const done = circle.status === "complete";
  const lastPayout = circle.startMonth === null ? null : { month: circle.startMonth + circle.months - 1, day: DRAW_DAY };

  switch (topicOf(question)) {
    case "short":
      if (advance?.status === "active") {
        const repay = dateLabel({ month: advance.repayMonth, day: advance.repayOn });
        return `We covered ${formatOMR(advance.amount)} for you. ${formatOMR(advance.amount + advance.fee)} comes out of your bank account on the ${repay}, including the ${formatOMR(advance.fee)} fee.`;
      }
      return `If you are short on the ${ordinalDay(DRAW_DAY)}, we pay the rest so the group still gets paid. We take it back on your payday, the ${ordinalDay(member.paydayDay)}, with a ${Math.round(BRIDGE_FEE_RATE * 100)}% fee. It counts as 1 late payment.`;

    case "deposit":
      if (done) return `You got your deposit of ${deposit} back when the circle ended.`;
      if (forming || !lastPayout) return `Your deposit of ${deposit} is taken when the circle starts. You get it back when the circle ends.`;
      return `The bank holds your deposit of ${deposit}. You get it back after the last payout, on the ${dateLabel(lastPayout)}.`;

    case "risk": {
      const risk = riskInCircle(member, circle);
      const top = risk.factors
        .filter((f) => f.points > 0)
        .sort((a, b) => b.points - a.points)
        .slice(0, 2)
        .map((f) => `${f.label.toLowerCase()} +${f.points}`);
      const start = riskExplanation(member, risk);
      return top.length === 0 ? `${start} Nothing adds to it.` : `${start} The biggest reasons: ${top.join(", ")}.`;
    }

    case "fee":
      return `There is no fee to join. The only fee is ${Math.round(BRIDGE_FEE_RATE * 100)}% of any amount we cover for you.`;

    case "names":
      return `Members only see nicknames, never names. Yours is ${circle.aliases[member.id] ?? "shown at the top of this page"}.`;

    case "draw":
      return "On each payout day, a computer picks one person who has not been paid yet, at random. Each payout has a code, so anyone can run it again and get the same result.";

    case "payout": {
      if (won >= 0 && circle.startMonth !== null) {
        return `You got your payout of ${pot} on the ${dateLabel({ month: circle.startMonth + won, day: DRAW_DAY })}.`;
      }
      if (forming) return "Your circle is still finding people. Payouts start once it is full.";
      const next = nextDraw(circle);
      if (!next) return `Everyone in this circle got ${pot}.`;
      const waiting = circle.months - circle.winners.length;
      return `The next payout is on the ${dateLabel(next.date)}. One of the ${waiting} people still waiting, you included, gets ${pot}, picked at random.`;
    }

    case "pay":
      if (done) return "Your circle is finished, so nothing more is taken.";
      return member.paydayDay > DRAW_DAY
        ? `We take ${amount} from your bank account on the ${ordinalDay(DRAW_DAY)} of each month. Your salary comes on the ${ordinalDay(member.paydayDay)}, after that, so please keep the money aside.`
        : `We take ${amount} from your bank account on the ${ordinalDay(DRAW_DAY)} of each month. Your salary comes on the ${ordinalDay(member.paydayDay)}, before that.`;

    default:
      return "I can answer questions about your circle: your payout, what you pay, your deposit, your risk score, or what happens if you are short.";
  }
}
