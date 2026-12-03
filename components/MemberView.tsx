"use client";

// Screen 3: one member. The bridge offer (if any) first, then the risk score
// with every factor, the suggested payout order, and the payday nudge.
import Link from "next/link";
import { RiskChip } from "@/components/Chips";
import { EmptyState } from "@/components/EmptyState";
import { SuggestedOrder } from "@/components/SuggestedOrder";
import { formatOMR, formatPercent, monthLabel, ordinalDay } from "@/lib/format";
import { nextPayday, nudgeMessage } from "@/lib/nudge";
import { BRIDGE_FEE_RATE, bridgeReason, riskInCircle } from "@/lib/rules";
import { demoMonth, isRunning } from "@/lib/simulate";
import { acceptBridgeOffer, declineBridgeOffer, useDemo } from "@/lib/store";
import type { BridgeAdvance, Circle, Member } from "@/lib/types";
import { useExplain } from "@/lib/useExplain";

export function MemberView({ memberId }: { memberId: string }) {
  const state = useDemo();
  const member = state.members.find((m) => m.id === memberId);

  if (!member) {
    return (
      <section className="flex flex-col gap-6">
        <h1>Member not found</h1>
        <EmptyState title="This member is not in the demo" body="Open a circle and pick a member from its timeline." />
        <p>
          <Link href="/circles" className="btn btn-secondary">All circles</Link>
        </p>
      </section>
    );
  }

  const month = demoMonth(state);
  const circles = state.circles.filter((c) => c.memberIds.includes(member.id));
  const thisMonthAdvances = state.advances.filter((a) => a.memberId === member.id && a.month === month);
  const { onTime, late, missed } = member.history;

  return (
    <div className="flex flex-col gap-12">
      {/* Who they are, in figures */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          {circles[0] ? (
            <Link href={`/circles/${circles[0].id}`} className="text-sm text-muted">
              {circles[0].name}
            </Link>
          ) : null}
          <h1>{member.name}</h1>
          <p className="text-muted">
            {member.employer}
            {member.creditScore === null ? ". Thin-file: no credit history yet, assessed on verified salary." : "."}
          </p>
        </div>
        <dl className="facts">
          <div>
            <dt>Verified salary</dt>
            <dd className="figure text-xl">{formatOMR(member.monthlyIncome)}</dd>
          </div>
          <div>
            <dt>Next payday</dt>
            <dd className="figure text-xl">{nextPayday(member, month)}</dd>
          </div>
          <div>
            <dt>Wallet</dt>
            <dd className="figure text-xl">{formatOMR(member.walletBalance)}</dd>
          </div>
          <div>
            <dt>Credit score</dt>
            <dd className="figure text-xl">{member.creditScore ?? "None yet"}</dd>
          </div>
          <div>
            <dt>Contributions</dt>
            <dd className="figure text-lg">
              {onTime} on time, {late} late, {missed} missed
            </dd>
          </div>
        </dl>
      </section>

      {/* Bridge offers for this month come first: they need an answer */}
      {thisMonthAdvances.map((a) => {
        const circle = state.circles.find((c) => c.id === a.circleId);
        return circle ? <BridgeCard key={`${a.circleId}-${a.month}`} advance={a} member={member} circle={circle} /> : null;
      })}

      {circles.length === 0 ? (
        <EmptyState
          title="Not in a circle yet"
          body="Risk scores and payday nudges appear once this member joins a circle. Check eligibility on the Join page."
        />
      ) : null}

      {circles.map((circle) => (
        <CircleSection
          key={circle.id}
          member={member}
          circle={circle}
          members={state.members}
          running={isRunning(circle, month)}
          offer={thisMonthAdvances.find((a) => a.circleId === circle.id) ?? null}
        />
      ))}
    </div>
  );
}

function BridgeCard({ advance, member, circle }: { advance: BridgeAdvance; member: Member; circle: Circle }) {
  const total = advance.amount + advance.fee;
  const open = advance.status === "offered";

  return (
    <section className="panel bridge flex flex-col gap-6" data-status={advance.status} aria-labelledby="bridge-heading">
      <div className="flex flex-col gap-2">
        <h2 id="bridge-heading">
          {open
            ? "Bridge advance offered"
            : advance.status === "accepted"
              ? "Bridge advance accepted"
              : advance.status === "repaid"
                ? "Bridge advance repaid"
                : "Bridge advance declined"}
        </h2>
        <p className="lead">{bridgeReason(advance, member, circle)}.</p>
      </div>

      <dl className="facts">
        <div>
          <dt>Advance</dt>
          <dd className="figure text-3xl">{formatOMR(advance.amount)}</dd>
        </div>
        <div>
          <dt>Fee ({formatPercent(BRIDGE_FEE_RATE)} flat)</dt>
          <dd className="figure text-xl">{formatOMR(advance.fee)}</dd>
        </div>
        <div>
          <dt>Repaid on payday</dt>
          <dd className="figure text-xl">
            {formatOMR(total)} on the {ordinalDay(advance.repayOn)}
          </dd>
        </div>
      </dl>

      {open ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => acceptBridgeOffer(member.id, circle.id, advance.month)}
          >
            Accept advance
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => declineBridgeOffer(member.id, circle.id, advance.month)}
          >
            Decline
          </button>
          <p className="text-sm text-muted">If declined, the contribution is paid late once salary lands.</p>
        </div>
      ) : (
        <p role="status" className="font-medium">
          {advance.status === "accepted"
            ? `Accepted. The ${circle.name} pot stays whole, and ${formatOMR(total)} is repaid automatically on the ${ordinalDay(advance.repayOn)}.`
            : advance.status === "repaid"
              ? "Repaid on payday. It counts as an on-time payment in the behaviour record."
              : `Declined. The ${circle.name} contribution will be paid late, after salary lands.`}
        </p>
      )}
    </section>
  );
}

function CircleSection({
  member,
  circle,
  members,
  running,
  offer,
}: {
  member: Member;
  circle: Circle;
  members: Member[];
  running: boolean;
  offer: BridgeAdvance | null;
}) {
  const risk = riskInCircle(member, circle);
  const total = risk.factors.reduce((sum, f) => sum + f.points, 0);
  const nudge = nudgeMessage(member, circle, offer);
  const position = circle.payoutOrder.indexOf(member.id);
  // Template text at once; an AI version replaces it if one arrives in time.
  const { pending, result: text } = useExplain(member, circle, offer);
  const source = pending ? "Checking for an AI-written version" : text.note;

  return (
    <>
      {/* Risk score with every factor */}
      <section className="flex flex-col gap-6" aria-labelledby={`risk-${circle.id}`}>
        <div className="flex flex-col gap-2">
          <h2 id={`risk-${circle.id}`}>Risk score in {circle.name}</h2>
          <p className="text-muted">
            Receives the pot in {monthLabel(circle.startMonth + position)}. Higher scores mean a higher chance of a
            late or missed contribution.
          </p>
        </div>

        <div className="grid items-start gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex flex-col items-start gap-3">
            <span className="figure score" data-band={risk.band}>
              {risk.score}
            </span>
            <RiskChip risk={risk} bandOnly />
            <span className="text-sm text-muted">0 to 29 green, 30 to 59 amber, 60 to 100 red</span>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <p className="lead" aria-live="polite">{text.explanation}</p>
              <p className="text-sm text-muted">{source}.</p>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Factor</th>
                  <th scope="col">Reason</th>
                  <th scope="col" className="text-right">Points</th>
                </tr>
              </thead>
              <tbody>
                {risk.factors.map((f) => (
                  <tr key={f.key} data-zero={f.points === 0 || undefined}>
                    <th scope="row">{f.label}</th>
                    <td>{f.detail}</td>
                    <td className="num text-right">+{f.points}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td className="text-muted">{total > 100 ? "Capped at 100" : ""}</td>
                  <td className="num text-right font-medium">{risk.score}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {running ? <SuggestedOrder circle={circle} members={members} highlight={member.id} /> : null}

      {/* The nudge, timed to payday */}
      {running ? (
        <section className="flex flex-col gap-4" aria-labelledby={`nudge-${circle.id}`}>
          <div className="flex flex-col gap-1">
            <h2 id={`nudge-${circle.id}`}>Payday nudge</h2>
            <p className="text-sm text-muted">{nudge.when}.</p>
          </div>
          <blockquote className="nudge" aria-live="polite">{text.nudge}</blockquote>
          <p className="text-sm text-muted">{source}.</p>
        </section>
      ) : null}
    </>
  );
}
