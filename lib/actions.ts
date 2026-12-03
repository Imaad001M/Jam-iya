// State changes the screens can ask for. Pure: each returns a new DemoState.

import { formatOMR, monthLabel } from "./format.ts";
import { acceptBridge, suggestOrder } from "./rules.ts";
import type { BridgeAdvance, DemoState } from "./types.ts";

const sameOffer = (a: BridgeAdvance, memberId: string, circleId: string, month: number) =>
  a.memberId === memberId && a.circleId === circleId && a.month === month;

/** Accept an open bridge offer: the contribution becomes bridged, the pot stays whole. */
export function acceptOffer(state: DemoState, memberId: string, circleId: string, month: number): DemoState {
  const offer = state.advances.find((a) => sameOffer(a, memberId, circleId, month) && a.status === "offered");
  if (!offer) return state;
  const { advance, contributions } = acceptBridge(offer, state.contributions);
  const member = state.members.find((m) => m.id === memberId);
  const circle = state.circles.find((c) => c.id === circleId);
  return {
    ...state,
    contributions,
    advances: state.advances.map((a) => (a === offer ? advance : a)),
    events: [
      ...state.events,
      {
        month,
        circleId,
        tone: "good",
        text: `${member?.name ?? memberId} accepted a bridge advance of ${formatOMR(offer.amount)} (fee ${formatOMR(offer.fee)}). The ${circle?.name ?? "circle"} pot stays whole.`,
      },
    ],
  };
}

/** Decline an open bridge offer. The member will pay late once salary lands. */
export function declineOffer(state: DemoState, memberId: string, circleId: string, month: number): DemoState {
  const offer = state.advances.find((a) => sameOffer(a, memberId, circleId, month) && a.status === "offered");
  if (!offer) return state;
  const member = state.members.find((m) => m.id === memberId);
  return {
    ...state,
    advances: state.advances.map((a) => (a === offer ? { ...a, status: "declined" } : a)),
    events: [
      ...state.events,
      { month, circleId, tone: "info", text: `${member?.name ?? memberId} declined the bridge advance.` },
    ],
  };
}

/** Apply the suggested payout order: safer members first, paid-out seats unchanged. */
export function applySuggestedOrder(state: DemoState, circleId: string): DemoState {
  const circle = state.circles.find((c) => c.id === circleId);
  if (!circle) return state;
  const { order, moves } = suggestOrder(circle, state.members);
  if (moves.length === 0) return state;
  const names = new Map(state.members.map((m) => [m.id, m.name]));
  const summary = moves.map((mv) => `${names.get(mv.memberId) ?? mv.memberId} to ${monthLabel(circle.startMonth + mv.to)}`).join(", ");
  return {
    ...state,
    circles: state.circles.map((c) => (c.id === circleId ? { ...c, payoutOrder: order } : c)),
    events: [
      ...state.events,
      { month: circle.currentMonth, circleId, tone: "info", text: `${circle.name} payout order updated: ${summary}.` },
    ],
  };
}
