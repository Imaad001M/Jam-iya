"use client";

// The suggested payout order for one circle: each move with its reason, and Apply.
import Link from "next/link";
import { monthLabel } from "@/lib/format";
import { suggestOrder } from "@/lib/rules";
import { applyOrder } from "@/lib/store";
import type { Circle, Member } from "@/lib/types";

/** The part of a move's reason after "Name moves …: ", capitalised. */
function why(reason: string): string {
  const text = reason.split(": ").slice(1).join(": ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function SuggestedOrder({ circle, members, highlight }: { circle: Circle; members: Member[]; highlight?: string }) {
  const { moves, locked } = suggestOrder(circle, members);
  if (moves.length === 0) return null;
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? id;

  return (
    <section className="panel flex flex-col gap-4" aria-labelledby={`order-${circle.id}`}>
      <div className="flex flex-col gap-1">
        <h2 id={`order-${circle.id}`}>Suggested payout order for {circle.name}</h2>
        <p className="text-muted">
          Safer members receive first and riskier members later.
          {locked === 1 ? " The member who has already received the pot stays where they are." : locked > 1 ? ` The ${locked} members who have already received the pot stay where they are.` : ""}
        </p>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Member</th>
            <th scope="col">Now</th>
            <th scope="col">Suggested</th>
            <th scope="col">Why</th>
          </tr>
        </thead>
        <tbody>
          {moves.map((mv) => (
            <tr key={mv.memberId} data-highlight={mv.memberId === highlight || undefined}>
              <th scope="row">
                <Link href={`/members/${mv.memberId}`} className="row-link">
                  {name(mv.memberId)}
                </Link>
              </th>
              <td className="whitespace-nowrap">{monthLabel(circle.startMonth + mv.from)}</td>
              <td className="whitespace-nowrap font-medium">{monthLabel(circle.startMonth + mv.to)}</td>
              <td className="text-muted">{why(mv.reason)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        <button type="button" className="btn btn-secondary" onClick={() => applyOrder(circle.id)}>
          Apply suggested order
        </button>
      </div>
    </section>
  );
}
