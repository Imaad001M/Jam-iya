"use client";

// The bank's view: escrow and deposits held, matching in progress, circles at
// risk and why, bridge fund revenue, and thin-file members building a record.
import Link from "next/link";
import { CircleStatusChip } from "@/components/Chips";
import { EmptyState } from "@/components/EmptyState";
import { circleLine } from "@/components/view";
import { bankSummary } from "@/lib/bank";
import { circleTitle, dateLabel, formatOMR, formatPercent } from "@/lib/format";
import { BRIDGE_FEE_RATE } from "@/lib/rules";
import { latestEvents } from "@/lib/simulate";
import { useDemo, useHydrated } from "@/lib/store";

export function BankDashboard() {
  const state = useDemo();
  const hydrated = useHydrated();
  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading" />;

  const b = bankSummary(state);
  const activity = latestEvents(state);
  const alias = (circleId: string, memberId: string) =>
    state.circles.find((c) => c.id === circleId)?.aliases[memberId] ?? memberId;

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <h1>Bank view</h1>
          <p className="text-muted">
            The {dateLabel(b.clock)} on the demo clock. {b.activeCircles} running, {b.formingCircles} matching
            {b.waitingSeats > 0 ? ` with ${b.waitingSeats} open ${b.waitingSeats === 1 ? "seat" : "seats"}` : ""}.
          </p>
        </div>
        <dl className="facts stats">
          <div>
            <dt>Deposits held</dt>
            <dd className="figure text-3xl text-maroon">{formatOMR(b.depositsHeld)}</dd>
            <dd className="text-sm text-muted">Guarantees and the bridge fund, refunded at the end</dd>
          </div>
          <div>
            <dt>Circles at risk</dt>
            <dd className="figure text-3xl" data-alert={b.circlesAtRisk > 0 || undefined}>
              {b.circlesAtRisk} of {b.activeCircles}
            </dd>
            <dd className="text-sm text-muted">{b.circlesAtRisk > 0 ? "Reasons in the table below" : "Every running circle on track"}</dd>
          </div>
          <div>
            <dt>Bridge fund revenue</dt>
            <dd className="figure text-3xl">{formatOMR(b.advanceRevenue)}</dd>
            <dd className="text-sm text-muted">
              {b.advanced > 0 ? `${formatPercent(BRIDGE_FEE_RATE)} on ${formatOMR(b.advanced)} covered` : "No cover needed yet"}
            </dd>
          </div>
          <div>
            <dt>Thin-file members</dt>
            <dd className="figure text-3xl">{b.thinFile.length}</dd>
            <dd className="text-sm text-muted">No credit score, building a payment record</dd>
          </div>
        </dl>
        <dl className="facts">
          <div>
            <dt>Collected</dt>
            <dd className="figure text-lg">{formatOMR(b.collected)}</dd>
          </div>
          <div>
            <dt>Paid out in draws</dt>
            <dd className="figure text-lg">{formatOMR(b.paidOut)}</dd>
          </div>
          <div>
            <dt>Draws held</dt>
            <dd className="figure text-lg">{b.draws}</dd>
          </div>
          <div>
            <dt>Draw notifications sent</dt>
            <dd className="figure text-lg">{b.notified}</dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="circles-heading">
        <h2 id="circles-heading">Circles</h2>
        {b.health.length === 0 ? (
          <EmptyState title="No circles yet" body="A circle appears here as soon as someone accepts a summary on the Join screen." />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Circle</th>
                  <th scope="col" className="hide-sm">Where it is</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {[...b.health].reverse().map((h) => (
                  <tr key={h.circle.id}>
                    <th scope="row">
                      <Link href={`/circles/${h.circle.id}`} className="row-link whitespace-nowrap">
                        {circleTitle(h.circle)}
                      </Link>
                    </th>
                    <td className="hide-sm text-muted">{circleLine(h.circle, state.clock)}</td>
                    <td>
                      {h.atRisk ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="chip" data-tone="risk-red">At risk</span>
                          {h.reasons.map((r) => (
                            <span key={r} className="max-w-[60ch] text-sm">{r}</span>
                          ))}
                        </div>
                      ) : (
                        <CircleStatusChip status={h.circle.status} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="bridge-heading">
        <div className="flex flex-col gap-1">
          <h2 id="bridge-heading">Bridge fund cover</h2>
          <p className="text-sm text-muted">
            When a member is short on draw day, the fund covers the gap so the pot stays whole. Repaid on their
            payday with a {formatPercent(BRIDGE_FEE_RATE)} fee.
            {b.outstanding > 0 ? ` ${formatOMR(b.outstanding)} is still to come back.` : ""}
          </p>
        </div>
        {state.advances.length === 0 ? (
          <EmptyState title="No cover yet" body="Tick Short at next draw in the demo controls, then Fast-forward, to see it work." />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col" className="text-right">Covered</th>
                <th scope="col" className="text-right">Fee</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {[...state.advances].reverse().map((a) => (
                <tr key={`${a.circleId}-${a.memberId}-${a.month}`}>
                  <th scope="row">{alias(a.circleId, a.memberId)}</th>
                  <td className="num text-right">{formatOMR(a.amount)}</td>
                  <td className="num text-right">{formatOMR(a.fee)}</td>
                  <td>
                    <span className="chip" data-tone={a.status === "active" ? "bridged" : "paid"}>
                      {a.status === "active" ? `Due ${dateLabel({ month: a.repayMonth, day: a.repayOn })}` : "Repaid"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {b.thinFile.length > 0 ? (
        <section className="flex flex-col gap-4" aria-labelledby="thin-heading">
          <div className="flex flex-col gap-1">
            <h2 id="thin-heading">Thin-file path to credit</h2>
            <p className="text-sm text-muted">Members with no credit score, joined on verified salary. Each on-time contribution builds their record.</p>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col" className="hide-sm">Circle</th>
                <th scope="col" className="text-right">On time</th>
                <th scope="col" className="text-right">Covered</th>
              </tr>
            </thead>
            <tbody>
              {b.thinFile.map((t) => (
                <tr key={`${t.circle.id}-${t.member.id}`}>
                  <th scope="row">{t.member.isYou ? `${t.alias} (you)` : t.alias}</th>
                  <td className="hide-sm text-muted">{circleTitle(t.circle)}</td>
                  <td className="num text-right">{t.onTime}</td>
                  <td className="num text-right">{t.bridged}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="flex flex-col gap-4" aria-labelledby="activity-heading">
        <h2 id="activity-heading">Last 30 days</h2>
        {activity.length === 0 ? (
          <p className="text-muted">Nothing yet.</p>
        ) : (
          <ul className="activity">
            {activity.map((e, i) => (
              <li key={i} data-tone={e.tone}>
                <span>{dateLabel(e)}</span>
                <span>{e.text}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
