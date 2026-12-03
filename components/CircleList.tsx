"use client";

// The list of circles in the demo, each linking to its timeline.
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { isComplete } from "@/lib/circle";
import { formatOMR, monthLabel } from "@/lib/format";
import { circleLength, potValue } from "@/lib/rules";
import { useDemo } from "@/lib/store";

export function CircleList() {
  const { circles } = useDemo();

  if (circles.length === 0) {
    return (
      <EmptyState
        title="No circles yet"
        body="Each circle shows who has paid this month, who receives the pot and when."
      />
    );
  }

  return (
    <table className="data-table">
      <thead>
        <tr>
          <th scope="col">Circle</th>
          <th scope="col" className="text-right hide-sm">Members</th>
          <th scope="col" className="text-right hide-sm">Contribution</th>
          <th scope="col" className="text-right">Pot</th>
          <th scope="col">Progress</th>
        </tr>
      </thead>
      <tbody>
        {circles.map((c) => (
          <tr key={c.id}>
            <th scope="row">
              <Link href={`/circles/${c.id}`} className="row-link">
                {c.name}
              </Link>
            </th>
            <td className="num text-right hide-sm">{c.memberIds.length}</td>
            <td className="num text-right hide-sm">{formatOMR(c.contribution)}</td>
            <td className="num text-right">{formatOMR(potValue(c))}</td>
            <td className="text-muted">
              {isComplete(c) ? "Complete" : `${monthLabel(c.currentMonth)} of ${circleLength(c)}`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
