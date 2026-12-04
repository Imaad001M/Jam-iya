// Small view helpers shared by the screens.
import { YOU_ID } from "@/lib/matching";
import { daysBetween, nextDraw } from "@/lib/simulate";
import type { Circle, Clock } from "@/lib/types";
import type { Seat } from "./Ring";

/** Seats for the ring: matched members in order, then empty seats still to fill. */
export function circleSeats(circle: Circle): Seat[] {
  const last = circle.winners.at(-1);
  const seats: Seat[] = circle.memberIds.map((id) => ({
    state: id === last ? "latest" : circle.winners.includes(id) ? "won" : "open",
    you: id === YOU_ID,
    alias: circle.aliases[id],
  }));
  while (seats.length < circle.months) seats.push({ state: "empty" });
  return seats;
}

/** "in 10 days", "tomorrow", "today" */
export function inDays(days: number): string {
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

/** One line on where a circle is: matching, next draw, or done. */
export function circleLine(circle: Circle, clock: Clock): string {
  if (circle.status === "forming") {
    return `Finding people: ${circle.memberIds.length} of ${circle.months}`;
  }
  if (circle.status === "complete") return "Finished: everyone got paid";
  const next = nextDraw(circle);
  if (!next) return "Running";
  return `Payout ${next.index + 1} of ${circle.months} ${inDays(daysBetween(clock, next.date))}`;
}
