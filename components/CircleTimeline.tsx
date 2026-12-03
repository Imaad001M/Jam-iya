"use client";

// Screen 2: one circle's timeline. Who receives when, who has paid each month,
// and each member's risk, all read from the demo store.
import Link from "next/link";
import { RiskChip, StatusChip } from "@/components/Chips";
import { EmptyState } from "@/components/EmptyState";
import { Ring, SeatKey, type SeatState } from "@/components/Ring";
import { SuggestedOrder } from "@/components/SuggestedOrder";
import { circleMonths, circleProgress, currentRecipient, isComplete, timelineRows, type TimelineRow } from "@/lib/circle";
import { formatOMR, monthLabel, ordinalDay } from "@/lib/format";
import { circleLength, potValue } from "@/lib/rules";
import { latestEvents } from "@/lib/simulate";
import { useDemo } from "@/lib/store";

function seatState(row: TimelineRow): SeatState {
  if (row.payout === "received") return "received";
  if (row.payout === "current") return "recipient";
  return row.risk.band === "red" ? "risk" : "open";
}

function payoutText(row: TimelineRow, pot: number): string {
  if (row.payout === "received") return `Received ${formatOMR(pot)}`;
  if (row.payout === "current") return `Receives ${formatOMR(pot)} this month`;
  return "Waiting";
}

export function CircleTimeline({ circleId }: { circleId: string }) {
  const state = useDemo();
  const circle = state.circles.find((c) => c.id === circleId);

  if (!circle) {
    return (
      <section className="flex flex-col gap-6">
        <h1>Circle not found</h1>
        <EmptyState
          title="This circle is not in the demo"
          body="It may have been removed by a demo reset. Go back to the list of circles."
        />
        <p>
          <Link href="/circles" className="btn btn-secondary">All circles</Link>
        </p>
      </section>
    );
  }

  const pot = potValue(circle);
  const activity = latestEvents(state)
    .filter((e) => e.circleId === circle.id)
    .reverse();
  const months = circleMonths(circle);
  const rows = timelineRows(state, circle);
  const recipient = currentRecipient(state, circle);
  const done = isComplete(circle);
  const length = circleLength(circle);
  const progress = done
    ? `Complete: all ${length} members have received the pot`
    : `${circleProgress(circle)}, ${monthLabel(circle.currentMonth)} on the demo clock`;
  const ringLabel = `Payout ring: ${rows.filter((r) => r.payout === "received").length} of ${length} members have received the pot${recipient && !done ? `, ${recipient.name} receives this month` : ""}`;

  return (
    <section className="flex flex-col gap-10">
      {/* Header: the circle's terms beside its ring */}
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Link href="/circles" className="text-sm text-muted">
              All circles
            </Link>
            <h1>{circle.name}</h1>
            <p className="text-muted">
              {progress}
              {recipient && !done ? `. ${recipient.name} receives the pot this month.` : "."}
            </p>
          </div>

          <dl className="facts">
            <div>
              <dt>Pot each month</dt>
              <dd className="figure text-3xl">{formatOMR(pot)}</dd>
            </div>
            <div>
              <dt>Contribution</dt>
              <dd className="figure text-xl">{formatOMR(circle.contribution)}</dd>
            </div>
            <div>
              <dt>Due</dt>
              <dd className="figure text-xl">{ordinalDay(circle.dueDay)}</dd>
            </div>
            <div>
              <dt>Members</dt>
              <dd className="figure text-xl">{circle.memberIds.length}</dd>
            </div>
          </dl>
        </div>

        <figure className="flex flex-col items-center gap-4">
          <Ring seats={rows.map(seatState)} size={176} label={ringLabel} className="ring-large" />
          <figcaption className="ring-legend">
            <span><SeatKey state="received" /> Received</span>
            <span><SeatKey state="recipient" /> This month</span>
            <span><SeatKey state="open" /> Waiting</span>
            <span><SeatKey state="risk" /> Waiting, red risk</span>
          </figcaption>
        </figure>
      </div>

      {/* The timeline: rows in payout order, one column per month */}
      <div className="flex flex-col gap-4">
        <h2>Timeline</h2>
        <div className="table-scroll" tabIndex={0} role="region" aria-label={`${circle.name} timeline`}>
          <table className="timeline">
            <thead>
              <tr>
                <th scope="col" className="sticky-col">Member</th>
                <th scope="col">Risk</th>
                <th scope="col">Receives</th>
                {months.map((m) => (
                  <th scope="col" key={m} data-now={m === circle.currentMonth || undefined}>
                    {monthLabel(m)}
                    {m === circle.currentMonth ? <span className="text-muted"> (now)</span> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.member.id} data-payout={row.payout}>
                  <th scope="row" className="sticky-col">
                    <span className="flex flex-col">
                      <Link href={`/members/${row.member.id}`} className="row-link font-medium">
                        {row.member.name}
                      </Link>
                      <span className="text-sm text-muted">{row.member.employer}</span>
                    </span>
                  </th>
                  <td>
                    <RiskChip risk={row.risk} />
                  </td>
                  <td>
                    <span className="flex flex-col">
                      <span className="font-medium">{monthLabel(row.payoutMonth)}</span>
                      <span className="text-sm text-muted">{payoutText(row, pot)}</span>
                    </span>
                  </td>
                  {row.cells.map((status, i) => (
                    <td
                      key={months[i]}
                      data-now={months[i] === circle.currentMonth || undefined}
                      data-pot={months[i] === row.payoutMonth || undefined}
                    >
                      <StatusChip status={status} dueDay={circle.dueDay} />
                      {months[i] === row.payoutMonth ? <span className="visually-hidden"> (pot month)</span> : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted">
          Rows are in payout order. The outlined cell in each row is the month that member receives the pot. Select a
          name for their risk breakdown and offers.
        </p>
      </div>
      {!done ? <SuggestedOrder circle={circle} members={state.members} /> : null}

      {/* What happened lately in this circle, newest first */}
      {activity.length > 0 ? (
        <div className="flex flex-col gap-4">
          <h2>Latest activity</h2>
          <ul className="activity">
            {activity.map((e, i) => (
              <li key={`${e.month}-${i}`} data-tone={e.tone}>
                <span>{monthLabel(e.month)}</span>
                <span>{e.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
