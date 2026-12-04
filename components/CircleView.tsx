"use client";

// One circle, through its life:
//   forming:  the waiting room, filling with matched (anonymous) members
//   active:   countdown to the next draw, the ring, your position, the draws so far
//   complete: every member has received the pot once; deposits refunded
import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleStatusChip, RiskChip, YouTag } from "@/components/Chips";
import { EmptyState } from "@/components/EmptyState";
import { Ring, SeatKey } from "@/components/Ring";
import { circleSeats, inDays } from "@/components/view";
import { circleTitle, dateLabel, formatOMR, formatPercent, ordinalDay } from "@/lib/format";
import { YOU_ID } from "@/lib/matching";
import { nextPayday, nudgeMessage } from "@/lib/nudge";
import { BRIDGE_FEE_RATE, DRAW_DAY, depositFor, potValue, riskInCircle } from "@/lib/rules";
import { daysBetween, drawCode, nextDraw } from "@/lib/simulate";
import { matchOne, useDemo, useHydrated } from "@/lib/store";
import type { BridgeAdvance, Circle, DemoState, Member } from "@/lib/types";
import { useExplain } from "@/lib/useExplain";

const MATCH_EVERY_MS = 900;

export function CircleView({ circleId }: { circleId: string }) {
  const state = useDemo();
  const hydrated = useHydrated();
  const circle = state.circles.find((c) => c.id === circleId);
  const me = state.members.find((m) => m.id === YOU_ID);

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading circle" />;
  if (!circle || !me) {
    return (
      <section className="flex flex-col items-start gap-6">
        <h1>Circle not found</h1>
        <EmptyState title="This circle is not in the demo" body="It may have been cleared by Reset demo." />
        <Link href="/" className="btn btn-secondary">My circles</Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-muted">My circles</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1>{circleTitle(circle)}</h1>
          <CircleStatusChip status={circle.status} />
        </div>
        <p className="text-muted">
          Pot {formatOMR(potValue(circle.contribution, circle.months))}. You appear to others as{" "}
          <span className="text-maroon font-medium">{circle.aliases[YOU_ID]}</span>.
        </p>
      </header>

      {circle.status === "forming" ? <WaitingRoom circle={circle} /> : <Running state={state} circle={circle} me={me} />}
    </div>
  );
}

// --- Forming --------------------------------------------------------------------

function WaitingRoom({ circle }: { circle: Circle }) {
  const found = circle.memberIds.length;
  const left = circle.months - found;

  // The simulated matching service: one more person every moment until full.
  useEffect(() => {
    const t = window.setTimeout(() => matchOne(circle.id), MATCH_EVERY_MS);
    return () => window.clearTimeout(t);
  }, [circle.id, found]);

  return (
    <section className="grid items-center gap-10 md:grid-cols-[auto_minmax(0,1fr)]" aria-labelledby="waiting-heading">
      <Ring seats={circleSeats(circle)} size={200} className="ring-large" label={`${found} of ${circle.months} seats filled`} />
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 id="waiting-heading">Finding members: {found} of {circle.months}</h2>
          <p className="lead" role="status" aria-live="polite">
            Once we find {left} more {left === 1 ? "person" : "people"} who chose {formatOMR(circle.contribution)} for{" "}
            {circle.months} months, the circle starts and the {formatOMR(depositFor(circle.contribution))} deposit is
            taken.
          </p>
        </div>
        <MemberList circle={circle} />
      </div>
    </section>
  );
}

// --- Active and complete ----------------------------------------------------------

function Running({ state, circle, me }: { state: DemoState; circle: Circle; me: Member }) {
  const [reveal, setReveal] = useState<number | null>(null);
  const [seen, setSeen] = useState(circle.winners.length);
  // A new draw since this screen opened: play the reveal (adjusting state during render, per React docs).
  if (circle.winners.length !== seen) {
    setSeen(circle.winners.length);
    if (circle.winners.length > seen) setReveal(circle.winners.length - 1);
  }

  const next = nextDraw(circle);
  const advance =
    state.advances.filter((a) => a.circleId === circle.id && a.memberId === YOU_ID).at(-1) ?? null;
  const deposit = state.deposits.find((d) => d.circleId === circle.id && d.memberId === YOU_ID);
  const pot = potValue(circle.contribution, circle.months);

  return (
    <>
      {reveal !== null ? <DrawReveal key={reveal} circle={circle} index={reveal} onClose={() => setReveal(null)} /> : null}

      <section className="grid items-center gap-10 md:grid-cols-[auto_minmax(0,1fr)]" aria-labelledby="next-heading">
        <div className="flex flex-col items-center gap-4">
          <Ring seats={circleSeats(circle)} size={200} className="ring-large" label={`${circle.winners.length} of ${circle.months} members have received the pot`} />
          <div className="ring-legend">
            <span><SeatKey state="open" /> Waiting</span>
            <span><SeatKey state="won" /> Received</span>
            <span><SeatKey state="latest" /> Latest draw</span>
            <span><SeatKey state="open" you /> You</span>
          </div>
        </div>

        {next ? (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h2 id="next-heading">Next draw</h2>
              <p className="countdown">
                <span className="figure">{daysBetween(state.clock, next.date)}</span>
                <span>{daysBetween(state.clock, next.date) === 1 ? "day" : "days"}</span>
              </p>
              <p className="text-muted">
                Draw {next.index + 1} of {circle.months}, {inDays(daysBetween(state.clock, next.date))} on the{" "}
                {dateLabel(next.date)}. The bank collects {formatOMR(circle.contribution)} from each member first, then a
                randomizer picks one of the {circle.months - circle.winners.length} who have not won yet.
              </p>
            </div>
            <DrawTrack circle={circle} />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <h2 id="next-heading">Circle complete</h2>
            <p className="lead">
              All {circle.months} members received the {formatOMR(pot)} pot once. Your{" "}
              {formatOMR(depositFor(circle.contribution))} deposit is back in your wallet.
            </p>
            <DrawTrack circle={circle} />
          </div>
        )}
      </section>

      <YourPosition circle={circle} me={me} advance={advance} depositHeld={deposit?.status === "held"} state={state} />

      <div className="grid gap-10 md:grid-cols-2">
        <section className="flex flex-col gap-4" aria-labelledby="members-heading">
          <div className="flex flex-col gap-1">
            <h2 id="members-heading">Members</h2>
            <p className="text-sm text-muted">Anonymous: aliases only, never names.</p>
          </div>
          <MemberList circle={circle} />
        </section>
        <DrawHistory state={state} circle={circle} />
      </div>
    </>
  );
}

/** One segment per draw: received ones filled, the next one outlined. */
function DrawTrack({ circle }: { circle: Circle }) {
  return (
    <ol className="draw-track" aria-label={`${circle.winners.length} of ${circle.months} draws held`}>
      {Array.from({ length: circle.months }, (_, i) => (
        <li key={i} data-state={i < circle.winners.length ? "done" : i === circle.winners.length ? "next" : "later"} data-you={circle.winners[i] === YOU_ID || undefined}>
          <span className="visually-hidden">Draw {i + 1}</span>
        </li>
      ))}
    </ol>
  );
}

function MemberList({ circle }: { circle: Circle }) {
  const rows = Array.from({ length: circle.months }, (_, i) => circle.memberIds[i] ?? null);
  return (
    <ol className="seat-list">
      {rows.map((id, i) => {
        if (!id) {
          return (
            <li key={`empty-${i}`} data-empty>
              <SeatKey state="empty" />
              <span className="text-muted">Searching</span>
            </li>
          );
        }
        const won = circle.winners.indexOf(id);
        const isYou = id === YOU_ID;
        return (
          <li key={id} data-you={isYou || undefined}>
            <SeatKey state={won === -1 ? "open" : won === circle.winners.length - 1 ? "latest" : "won"} you={isYou} />
            <span className="font-medium">{circle.aliases[id]}</span>
            {isYou ? <YouTag /> : null}
            <span className="ml-auto text-sm text-muted">
              {circle.status === "forming" ? "Matched" : won === -1 ? "Waiting" : `Received in draw ${won + 1}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function DrawHistory({ state, circle }: { state: DemoState; circle: Circle }) {
  const pot = potValue(circle.contribution, circle.months);
  return (
    <section className="flex flex-col gap-4" aria-labelledby="draws-heading">
      <div className="flex flex-col gap-1">
        <h2 id="draws-heading">Draws</h2>
        <p className="text-sm text-muted">Each draw has a code: the seed of its randomizer, so it can be re-run and checked.</p>
      </div>
      {circle.winners.length === 0 ? (
        <p className="text-muted">No draws yet. The first is on the {dateLabel({ month: circle.startMonth ?? state.clock.month, day: DRAW_DAY })}.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Draw</th>
              <th scope="col">Received by</th>
              <th scope="col" className="hide-sm">Code</th>
              <th scope="col" className="text-right">Pot</th>
            </tr>
          </thead>
          <tbody>
            {[...circle.winners].reverse().map((id, r) => {
              const i = circle.winners.length - 1 - r;
              return (
                <tr key={i} data-highlight={id === YOU_ID || undefined}>
                  <th scope="row" className="num">
                    {i + 1}
                    <span className="block text-sm font-normal text-muted">{dateLabel({ month: (circle.startMonth ?? 0) + i, day: DRAW_DAY })}</span>
                  </th>
                  <td>
                    <span className={id === YOU_ID ? "text-maroon" : undefined}>{circle.aliases[id]}</span>
                    {id === YOU_ID ? <> <YouTag /></> : null}
                    <span className="block text-sm text-muted">{circle.memberIds.length - 1} others notified</span>
                  </td>
                  <td className="hide-sm num text-sm text-muted">{drawCode(circle.id, i)}</td>
                  <td className="num text-right">{formatOMR(pot)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

// --- The draw reveal --------------------------------------------------------------

const SPINS = 16;
const SPIN_MS = 85;

function DrawReveal({ circle, index, onClose }: { circle: Circle; index: number; onClose: () => void }) {
  const winnerId = circle.winners[index];
  const before = circle.winners.slice(0, index);
  const pool = circle.memberIds.filter((id) => !before.includes(id));
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [tick, setTick] = useState(reduced ? SPINS : 0);
  const done = tick >= SPINS;

  // Cycle through the members still in the draw, slowing down, then land on the winner.
  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => setTick((n) => n + 1), SPIN_MS + tick * 12);
    return () => window.clearTimeout(t);
  }, [tick, done]);

  const shown = done ? winnerId : pool[tick % pool.length];
  const youWon = winnerId === YOU_ID;
  const pot = potValue(circle.contribution, circle.months);

  return (
    <section className="reveal" data-done={done || undefined} data-you={(done && youWon) || undefined} aria-labelledby="reveal-heading">
      <div className="flex flex-col gap-1">
        <h2 id="reveal-heading" className="font-body text-sm font-medium text-muted">
          Draw {index + 1} of {circle.months}: picking from {pool.length} {pool.length === 1 ? "member" : "members"}
        </h2>
        <p className="reveal-name figure" aria-hidden={!done}>
          {done && youWon ? "You won" : circle.aliases[shown]}
        </p>
      </div>
      <div role="status" aria-live="polite" className="flex flex-col gap-3">
        {done ? (
          <>
            <p className="lead">
              {youWon
                ? `The ${formatOMR(pot)} pot is in your wallet. ${circle.memberIds.length - 1} other members were notified.`
                : `${circle.aliases[winnerId]} receives the ${formatOMR(pot)} pot. You and ${circle.memberIds.length - 2} others were notified.`}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Done</button>
              <span className="num text-sm text-muted">Draw code {drawCode(circle.id, index)}</span>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

// --- Your position ----------------------------------------------------------------

function YourPosition({
  state,
  circle,
  me,
  advance,
  depositHeld,
}: {
  state: DemoState;
  circle: Circle;
  me: Member;
  advance: BridgeAdvance | null;
  depositHeld: boolean;
}) {
  const risk = riskInCircle(me, circle);
  const total = risk.factors.reduce((sum, f) => sum + f.points, 0);
  const running = circle.status === "active";
  const activeAdvance = advance?.status === "active" ? advance : null;
  const nudge = nudgeMessage(me, circle, activeAdvance);
  // Template text at once; an AI version replaces it if one arrives in time.
  const { pending, result: text } = useExplain(me, circle, activeAdvance);
  const source = pending ? "Checking for an AI-written version" : text.note;
  const won = circle.winners.indexOf(YOU_ID);

  return (
    <section className="flex flex-col gap-8 border-t border-rule pt-10" aria-labelledby="you-heading">
      <h2 id="you-heading">Your position</h2>
      <dl className="facts">
        <div>
          <dt>Pot</dt>
          <dd className="figure text-xl">{won === -1 ? "Not yet" : `Received, draw ${won + 1}`}</dd>
        </div>
        <div>
          <dt>Deposit</dt>
          <dd className="figure text-xl text-maroon">{formatOMR(depositFor(circle.contribution))}</dd>
          <dd className="text-sm text-muted">{depositHeld ? "Held by the bank until the end" : "Refunded"}</dd>
        </div>
        <div>
          <dt>Wallet</dt>
          <dd className="figure text-xl">{formatOMR(me.walletBalance)}</dd>
        </div>
        <div>
          <dt>Next payday</dt>
          <dd className="figure text-xl">{nextPayday(me, state.clock)}</dd>
        </div>
      </dl>

      {advance ? <BridgeCard advance={advance} contribution={circle.contribution} /> : null}

      <div className="grid items-start gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex flex-col items-start gap-3">
          <span className="text-sm text-muted">Risk score</span>
          <span className="figure score" data-band={risk.band}>{risk.score}</span>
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
          <p className="text-sm text-muted">The bank uses this to watch the circle. Other members never see it.</p>
        </div>
      </div>

      {running ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h3>Payday nudge</h3>
            <p className="text-sm text-muted">{nudge.when}.</p>
          </div>
          <blockquote className="nudge" aria-live="polite">{text.nudge}</blockquote>
        </div>
      ) : null}
    </section>
  );
}

function BridgeCard({ advance, contribution }: { advance: BridgeAdvance; contribution: number }) {
  const total = advance.amount + advance.fee;
  const active = advance.status === "active";
  return (
    <div className="panel bridge flex flex-col gap-4" data-status={advance.status}>
      <div className="flex flex-col gap-1">
        <h3>{active ? "Covered by the bridge fund" : "Bridge cover repaid"}</h3>
        <p>
          {active
            ? `You were ${formatOMR(advance.amount)} short of the ${formatOMR(contribution)} contribution on draw day, so the bridge fund covered it and the pot stayed whole. It counts as one late payment on your record.`
            : `Repaid on payday with the fee. It counts as an on-time payment on your record.`}
        </p>
      </div>
      <dl className="facts">
        <div>
          <dt>Covered</dt>
          <dd className="figure text-xl">{formatOMR(advance.amount)}</dd>
        </div>
        <div>
          <dt>Fee ({formatPercent(BRIDGE_FEE_RATE)} flat)</dt>
          <dd className="figure text-xl">{formatOMR(advance.fee)}</dd>
        </div>
        <div>
          <dt>{active ? "Repaid automatically" : "Repaid"}</dt>
          <dd className="figure text-xl">
            {formatOMR(total)} on the {dateLabel({ month: advance.repayMonth, day: advance.repayOn })}
          </dd>
        </div>
      </dl>
      {active ? <p className="text-sm text-muted">Nothing to do: it comes out of your salary on the {ordinalDay(advance.repayOn)}.</p> : null}
    </div>
  );
}
