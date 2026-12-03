// Plain-language texts built only from the facts given. These are the
// templates: always available, instant, and the fallback for the LLM layer.

import { formatOMR, monthLabel, ordinalDay } from "./format.ts";
import type { BridgeAdvance, Circle, Member, Risk } from "./types.ts";

const bandWord = { green: "low", amber: "medium", red: "high" } as const;

/** Two sentences explaining a risk score from its factors. */
export function riskExplanation(member: Member, risk: Risk): string {
  const first = member.name.split(" ")[0];
  const drivers = risk.factors
    .filter((f) => f.points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, 2);
  const sentence1 = `${first}'s risk score is ${risk.score} out of 100, which is ${bandWord[risk.band]} (${risk.band}).`;
  if (drivers.length === 0) {
    return `${sentence1} No factor adds risk: credit, affordability, payment history and payday timing are all clear.`;
  }
  const phrase = (f: (typeof drivers)[number]) =>
    f.key === "history" ? `payment history of ${f.detail}` : `${f.detail.charAt(0).toLowerCase()}${f.detail.slice(1)}`;
  const parts = drivers.map((f) => `${phrase(f)} (+${f.points})`);
  return `${sentence1} The biggest factors: ${parts.join(", and ")}.`;
}

export type Nudge = {
  sendDay: number; // day of month the nudge is sent
  when: string; // why that day
  text: string;
};

/**
 * A short, friendly message timed to the member's payday.
 * Salary before the due date: send on payday. After: send two days before
 * the due date, while there is still time to set money aside or take a bridge.
 */
export function nudgeMessage(member: Member, circle: Circle, offer: BridgeAdvance | null): Nudge {
  const first = member.name.split(" ")[0];
  const amount = formatOMR(circle.contribution);
  const due = ordinalDay(circle.dueDay);
  const pay = ordinalDay(member.paydayDay);

  if (offer && offer.status === "offered") {
    return {
      sendDay: Math.max(1, circle.dueDay - 2),
      when: `Sent on the ${ordinalDay(Math.max(1, circle.dueDay - 2))}, two days before the due date`,
      text: `Hi ${first}, your ${amount} for ${circle.name} is due on the ${due}, and your wallet is ${formatOMR(offer.amount)} short. We can cover it now for a ${formatOMR(offer.fee)} fee, repaid automatically on payday, the ${pay}.`,
    };
  }
  if (offer && offer.status === "accepted") {
    return {
      sendDay: member.paydayDay,
      when: `Sent on the ${pay}, when salary lands`,
      text: `Hi ${first}, your ${circle.name} contribution was covered by the bridge advance, so the pot stayed whole. ${formatOMR(offer.amount + offer.fee)} is repaid from today's salary, nothing else to do.`,
    };
  }
  if (member.paydayDay > circle.dueDay) {
    return {
      sendDay: Math.max(1, circle.dueDay - 2),
      when: `Sent on the ${ordinalDay(Math.max(1, circle.dueDay - 2))}, two days before the due date`,
      text: `Hi ${first}, ${amount} for ${circle.name} is collected on the ${due}, the day before your salary lands on the ${pay}. Keeping ${amount} in your wallet covers it.`,
    };
  }
  return {
    sendDay: member.paydayDay,
    when: `Sent on the ${pay}, when salary lands`,
    text: `Hi ${first}, salary's in. ${amount} for ${circle.name} is collected on the ${due}, so nothing to do if it stays in your wallet.`,
  };
}

/** "28th, Month 5": the next payday on the demo clock. */
export function nextPayday(member: Member, month: number): string {
  return `${ordinalDay(member.paydayDay)}, ${monthLabel(month)}`;
}
