// Plain-language texts built only from the facts given. These are the
// templates: always available, instant, and the fallback for the LLM layer.

import { circleTitle, dateLabel, formatOMR, ordinalDay } from "./format.ts";
import { BRIDGE_FEE_RATE, DAYS_IN_MONTH, DRAW_DAY } from "./rules.ts";
import type { BridgeAdvance, Circle, Clock, Member, Risk } from "./types.ts";

const bandWord = { green: "low", amber: "medium", red: "high" } as const;

const firstName = (m: Member) => (m.name ?? "there").split(" ")[0];

/** Two sentences explaining a risk score from its factors. */
export function riskExplanation(member: Member, risk: Risk): string {
  const who = member.isYou ? "Your" : `${firstName(member)}'s`;
  const drivers = risk.factors
    .filter((f) => f.points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, 2);
  const sentence1 = `${who} risk score is ${risk.score} out of 100, which is ${bandWord[risk.band]} (${risk.band}).`;
  if (drivers.length === 0) {
    return `${sentence1} No factor adds risk: credit, affordability, payment history and payday timing are all clear.`;
  }
  const phrase = (f: (typeof drivers)[number]) =>
    f.key === "history" ? `payment history of ${f.detail}` : `${f.detail.charAt(0).toLowerCase()}${f.detail.slice(1)}`;
  return `${sentence1} The biggest factors: ${drivers.map((f) => `${phrase(f)} (+${f.points})`).join(", and ")}.`;
}

export type Nudge = { when: string; text: string };

/**
 * A short, friendly message timed to the member's payday.
 * Salary before draw day: send on payday. After: send two days before draw day,
 * while there is still time to set the money aside.
 */
export function nudgeMessage(member: Member, circle: Circle, advance: BridgeAdvance | null): Nudge {
  const first = firstName(member);
  const amount = formatOMR(circle.contribution);
  const draw = ordinalDay(DRAW_DAY);
  const pay = ordinalDay(member.paydayDay);
  const title = circleTitle(circle);

  if (advance && advance.status === "active") {
    return {
      when: `Sent on the ${ordinalDay(advance.repayOn)}, when salary lands`,
      text: `Hi ${first}, the bridge fund covered ${formatOMR(advance.amount)} of your ${amount} contribution, so the pot stayed whole. ${formatOMR(advance.amount + advance.fee)} is repaid from today's salary, nothing else to do.`,
    };
  }
  if (member.paydayDay > DRAW_DAY) {
    return {
      when: `Sent on the ${ordinalDay(DRAW_DAY - 2)}, two days before draw day`,
      text: `Hi ${first}, ${amount} for your circle of ${title} is collected on the ${draw}, before your salary lands on the ${pay}. Keep ${amount} in your wallet, or the bridge fund covers the gap for a ${Math.round(BRIDGE_FEE_RATE * 100)}% fee.`,
    };
  }
  return {
    when: `Sent on the ${pay}, when salary lands`,
    text: `Hi ${first}, salary day. ${amount} for your circle of ${title} is collected on the ${draw}, and the draw is the same day.`,
  };
}

/** "30th of Month 2": the member's next payday after the clock. */
export function nextPayday(member: Member, clock: Clock): string {
  const day = Math.min(member.paydayDay, DAYS_IN_MONTH);
  return dateLabel(day > clock.day ? { month: clock.month, day } : { month: clock.month + 1, day });
}
