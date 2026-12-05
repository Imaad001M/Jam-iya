// Path to credit: the member's payment record across all their circles.
// Built only from what happened in the demo (contributions, covers, finished
// circles). For people with no credit score, this record is the start of one.

import type { DemoState } from "./types.ts";

export type PaymentRecord = {
  payments: number; // payout days the member took part in
  paidInFull: number; // paid the whole amount on the day
  covered: number; // we covered part of it
  paidBack: number; // covers already paid back
  owed: number; // covers still to be paid back
  finished: number; // circles completed
};

export function paymentRecord(state: DemoState, memberId: string): PaymentRecord {
  const mine = state.contributions.filter((c) => c.memberId === memberId);
  const covers = state.advances.filter((a) => a.memberId === memberId);
  return {
    payments: mine.length,
    paidInFull: mine.filter((c) => c.status === "paid").length,
    covered: mine.filter((c) => c.status === "bridged").length,
    paidBack: covers.filter((a) => a.status === "repaid").length,
    owed: covers.filter((a) => a.status === "active").length,
    finished: state.circles.filter((c) => c.status === "complete" && c.memberIds.includes(memberId)).length,
  };
}

const times = (n: number) => (n === 1 ? "1 time" : `${n} times`);

/** Short plain lines that read the record back to the member. */
export function recordLines(record: PaymentRecord, hasCreditScore: boolean): string[] {
  if (record.payments === 0) return ["Your record starts on your first payout day."];
  const lines = [`You paid in full ${record.paidInFull} of ${record.payments} times.`];
  if (record.covered > 0) {
    lines.push(
      record.owed > 0
        ? `We covered you ${times(record.covered)}. You paid back ${record.paidBack}, ${record.owed} still to come.`
        : `We covered you ${times(record.covered)}. You paid it all back.`,
    );
  }
  if (record.finished > 0) lines.push(`You finished ${record.finished === 1 ? "1 circle" : `${record.finished} circles`}.`);
  lines.push(
    hasCreditScore
      ? "Paying on time like this can help your credit score."
      : "You have no credit score yet. This record shows how you pay, and can help you get one.",
  );
  return lines;
}
