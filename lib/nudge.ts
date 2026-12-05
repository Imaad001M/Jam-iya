// Plain-language texts built only from the facts given. These are the
// templates: always available, instant, and the fallback for the LLM layer.

import { dateLabel, formatOMR, ordinalDay } from "./format.ts";
import { BRIDGE_FEE_RATE, DAYS_IN_MONTH, DRAW_DAY } from "./rules.ts";
import type { BridgeAdvance, Circle, Clock, Member, Risk } from "./types.ts";

const bandWord = { green: "low", amber: "medium", red: "high" } as const;

const firstName = (m: Member) => (m.name ?? "there").split(" ")[0];

/** Two sentences explaining a risk score from its factors. */
export function riskExplanation(member: Member, risk: Risk): string {
  const who = member.isYou ? "Your" : `${firstName(member)}'s`;
  const drivers = risk.factors.filter((f) => f.points > 0).sort((a, b) => b.points - a.points);
  const sentence1 = `${who} risk score is ${risk.score} out of 100, which is ${bandWord[risk.band]}.`;
  if (drivers.length === 0) return `${sentence1} Nothing adds to it.`;
  // Every reason that adds points, so the sum is visible: "credit score +15, payday +10, past payments +5".
  return `${sentence1} It adds up from ${drivers.map((f) => `${f.label.toLowerCase()} +${f.points}`).join(", ")}.`;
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

  if (advance && advance.status === "active") {
    return {
      when: `Sent on payday, the ${ordinalDay(advance.repayOn)}`,
      text: `Hi ${first}, today ${formatOMR(advance.amount + advance.fee)} comes out of your bank account to pay back what we covered. You don't need to do anything.`,
    };
  }
  if (member.paydayDay > DRAW_DAY) {
    return {
      when: `Sent on the ${ordinalDay(DRAW_DAY - 2)}, 2 days before`,
      text: `Hi ${first}, ${amount} is due on the ${draw}. Your salary comes later, on the ${pay}, so please keep ${amount} in your bank account. If you are short, we cover you for a ${Math.round(BRIDGE_FEE_RATE * 100)}% fee.`,
    };
  }
  return {
    when: `Sent on payday, the ${pay}`,
    text: `Hi ${first}, it's salary day. Please keep ${amount} for the ${draw}.`,
  };
}

/** "30th of Month 2": the member's next payday after the clock. */
export function nextPayday(member: Member, clock: Clock): string {
  const day = Math.min(member.paydayDay, DAYS_IN_MONTH);
  return dateLabel(day > clock.day ? { month: clock.month, day } : { month: clock.month + 1, day });
}
