"use client";

// Screen 4: the bank's view. What it holds in escrow, which circles need
// attention and why, what bridge advances have earned, and the thin-file
// members building a payment record. Every figure updates with Fast-forward.
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { bankSummary, type CircleHealth } from "@/lib/bank";
import { circleProgress } from "@/lib/circle";
import { formatOMR, monthLabel, ordinalDay } from "@/lib/format";
import { potValue } from "@/lib/rules";
import { latestEvents } from "@/lib/simulate";
import { useDemo } from "@/lib/store";
import type { BridgeAdvance } from "@/lib/types";

const advanceTone: Record<BridgeAdvance["status"], string> = {
  offered: "pending",
  accepted: "bridged",
  repaid: "paid",
  declined: "declined",
};
const advanceText: Record<BridgeAdvance["status"], string> = {
  offered: "Offered",
  accepted: "Accepted",
  repaid: "Repaid",
  declined: "Declined",
};

export function Dashboard() {
  const state = useDemo();
  const b = bankSummary(state);
  const name = (id: string) => state.members.find((m) => m.id === id)?.name ?? id;
  const circleName = (id: string) => state.circles.find((c) => c.id === id)?.name ?? id;
  const activity = [...latestEvents(state)].reverse();

  if (state.circles.length === 0) {
    return (
      <section className="flex flex-col gap-6">
        <h1>Bank dashboard</h1>
        <EmptyState
          title="No circles yet"
          body="Deposits held in escrow, circles at risk and bridge advance revenue show here once circles are running."
        />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      {/* Headline figures */}
      <section className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <h1>Bank dashboard</h1>
          <p className="text-muted">
            {monthLabel(b.month)} on the demo clock. {b.activeCircles} running{" "}
            {b.activeCircles === 1 ? "circle" : "circles"}, {b.membersInCircles} members.
          </p>
        </div>

        <dl className="facts stats">
          <div>
            <dt>Held in escrow this month</dt>
            <dd className="figure text-3xl">{formatOMR(b.heldThisMonth)}</dd>
            <dd className="text-sm text-muted">{formatOMR(b.collectedToDate)} collected and paid out so far</dd>
          </div>
          <div>
            <dt>Circles at risk</dt>
            <dd className="figure text-3xl" data-alert={b.circlesAtRisk > 0 || undefined}>
              {b.circlesAtRisk} of {b.activeCircles}
            </dd>
            <dd className="text-sm text-muted">{b.circlesAtRisk > 0 ? "Reasons in the table below" : "Every running circle on track"}</dd>
          </div>
          <div>
            <dt>Bridge advance revenue</dt>
            <dd className="figure text-3xl">{formatOMR(b.advanceRevenue)}</dd>
            <dd className="text-sm text-muted">
              {b.advancedToDate > 0 ? `Fees on ${formatOMR(b.advancedToDate)} advanced` : "No advances taken yet"}
            </dd>
          </div>
          <div>
            <dt>Thin-file members building a record</dt>
            <dd className="figure text-3xl">{b.thinFile.length}</dd>
            <dd className="text-sm text-muted">No credit score yet, joined on verified salary</dd>
          </div>
        </dl>
      </section>

      {/* Circles, with the reason for every at-risk flag */}
      <section className="flex flex-col gap-4" aria-labelledby="circles-heading">
        <h2 id="circles-heading">Circles</h2>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Circle</th>
                <th scope="col" className="text-right hide-sm">Pot</th>
                <th scope="col" className="hide-sm">Progress</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {b.health.map((h) => (
                <HealthRow key={h.circle.id} health={h} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bridge advances */}
      <section className="flex flex-col gap-4" aria-labelledby="advances-heading">
        <div className="flex flex-col gap-1">
          <h2 id="advances-heading">Bridge advances</h2>
          <p className="text-sm text-muted">
            Offered when a member is short before the due date and paid on payday, with a 2% flat fee.
            {b.outstanding > 0 ? ` ${formatOMR(b.outstanding)} is due back on payday.` : ""}
          </p>
        </div>
        {b.advances.length === 0 ? (
          <EmptyState
            title="No advances yet"
            body="When a member's wallet is short before the due date and salary lands after it, the offer appears here."
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Member</th>
                  <th scope="col" className="hide-sm">Circle</th>
                  <th scope="col" className="hide-sm">Month</th>
                  <th scope="col" className="text-right">Advance</th>
                  <th scope="col" className="text-right">Fee</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {b.advances.map((a) => (
                  <tr key={`${a.circleId}-${a.memberId}-${a.month}`}>
                    <th scope="row">
                      <Link href={`/members/${a.memberId}`} className="row-link">
                        {name(a.memberId)}
                      </Link>
                    </th>
                    <td className="hide-sm">{circleName(a.circleId)}</td>
                    <td className="hide-sm">{monthLabel(a.month)}</td>
                    <td className="num text-right">{formatOMR(a.amount)}</td>
                    <td className="num text-right">{formatOMR(a.fee)}</td>
                    <td>
                      <span className="chip" data-tone={advanceTone[a.status]}>
                        {advanceText[a.status]}
                      </span>
                      {a.status === "accepted" ? (
                        <span className="ml-2 text-sm text-muted">repaid on the {ordinalDay(a.repayOn)}</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Thin-file members */}
      <section className="flex flex-col gap-4" aria-labelledby="thin-heading">
        <div className="flex flex-col gap-1">
          <h2 id="thin-heading">Credit-building path</h2>
          <p className="text-sm text-muted">
            Members with no credit history. Each contribution adds to a payment record the bank can use toward a first
            credit assessment.
          </p>
        </div>
        {b.thinFile.length === 0 ? (
          <EmptyState title="No thin-file members in a circle" body="Members without a credit score who join a circle are listed here." />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col" className="hide-sm">Circles</th>
                <th scope="col">Record in circles</th>
              </tr>
            </thead>
            <tbody>
              {b.thinFile.map((t) => (
                <tr key={t.member.id}>
                  <th scope="row">
                    <Link href={`/members/${t.member.id}`} className="row-link">
                      {t.member.name}
                    </Link>
                  </th>
                  <td className="hide-sm">{t.circles.map((c) => c.name).join(", ")}</td>
                  <td className="num">
                    {t.onTime} on time, {t.late} late, {t.missed} missed
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {activity.length > 0 ? (
        <section className="flex flex-col gap-4" aria-labelledby="activity-heading">
          <h2 id="activity-heading">Latest activity</h2>
          <ul className="activity">
            {activity.map((e, i) => (
              <li key={`${e.month}-${i}`} data-tone={e.tone}>
                <span>{monthLabel(e.month)}</span>
                <span>{e.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function HealthRow({ health }: { health: CircleHealth }) {
  const { circle, running, atRisk, reasons } = health;
  return (
    <tr>
      <th scope="row" className="whitespace-nowrap">
        <Link href={`/circles/${circle.id}`} className="row-link">
          {circle.name}
        </Link>
      </th>
      <td className="num text-right hide-sm">{formatOMR(potValue(circle))}</td>
      <td className="hide-sm whitespace-nowrap text-muted">{circleProgress(circle)}</td>
      <td>
        <div className="flex flex-col items-start gap-1">
          <span className="chip" data-tone={!running ? "pending" : atRisk ? "risk-red" : "risk-green"}>
            {!running ? "Complete" : atRisk ? "At risk" : "On track"}
          </span>
          {reasons.map((r) => (
            <span key={r} className="max-w-[60ch] text-sm">
              {r}.
            </span>
          ))}
        </div>
      </td>
    </tr>
  );
}
