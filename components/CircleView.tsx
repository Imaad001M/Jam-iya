"use client";

// One circle, through its life:
//   forming:  the waiting room, filling with matched (anonymous) members
//   active:   countdown to the next draw, the ring, your position, the draws so far
//   complete: every member has received the pot once; deposits refunded
import Link from "next/link";
import { useEffect, useState } from "react";
import { AskBox } from "@/components/AskBox";
import { Avatar } from "@/components/Avatar";
import { CircleStatusChip, RiskChip, YouTag } from "@/components/Chips";
import { EmptyState } from "@/components/EmptyState";
import { MessagePreview } from "@/components/MessagePreview";
import { Finale } from "@/components/ThankYou";
import { Ring, SeatKey } from "@/components/Ring";
import { circleSeats } from "@/components/view";
import { circleTitle, dateLabel, formatOMR, formatPercent, ordinalDay } from "@/lib/format";
import { arNoun } from "@/lib/i18n";
import { useT } from "@/lib/lang";
import { YOU_ID } from "@/lib/matching";
import { nextPayday, nudgeMessage, reminderNeeded, riskExplanation } from "@/lib/nudge";
import { BRIDGE_FEE_RATE, DRAW_DAY, RISK_RULES, depositFor, potValue, riskInCircle } from "@/lib/rules";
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
  const { t } = useT();

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label={t("Loading circle")} />;
  if (!circle || !me) {
    return (
      <section className="flex flex-col items-start gap-6">
        <h1>{t("Circle not found")}</h1>
        <EmptyState title="This circle is gone" body="Reset demo removes all circles." />
        <Link href="/circles" className="btn btn-secondary">{t("My circles")}</Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-2">
        <Link href="/circles" className="text-sm text-muted">{t("My circles")}</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1>{t(circleTitle(circle))}</h1>
          <CircleStatusChip status={circle.status} />
        </div>
        <p className="text-muted">
          {t("Your payout: {$a}.", { a: formatOMR(potValue(circle.contribution, circle.months)) })} {t("Your nickname:")}{" "}
          <span className="text-maroon font-medium">{t(circle.aliases[YOU_ID])}</span>
        </p>
        {circle.employer ? (
          <p className="text-sm text-muted">
            {t("Employer pilot: only colleagues at {x}, all paid on the {@d}.", { x: circle.employer, d: ordinalDay(circle.payday ?? me.paydayDay) })}
          </p>
        ) : null}
      </header>

      {circle.status === "forming" ? <WaitingRoom circle={circle} /> : <Running state={state} circle={circle} me={me} />}
    </div>
  );
}

// --- Forming --------------------------------------------------------------------

function WaitingRoom({ circle }: { circle: Circle }) {
  const found = circle.memberIds.length;
  const left = circle.months - found;
  const { t } = useT();

  // The simulated matching service: one more person every moment until full.
  useEffect(() => {
    const t = window.setTimeout(() => matchOne(circle.id), MATCH_EVERY_MS);
    return () => window.clearTimeout(t);
  }, [circle.id, found]);

  return (
    <section className="grid items-center gap-10 md:grid-cols-[auto_minmax(0,1fr)]" aria-labelledby="waiting-heading">
      <Ring seats={circleSeats(circle)} size={200} className="ring-large" label={t("{#a} of {#b} seats filled", { a: found, b: circle.months })} />
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 id="waiting-heading">{t("Finding people: {#a} of {#b}", { a: found, b: circle.months })}</h2>
          <p className="lead" role="status" aria-live="polite">
            {t("{#n} more to find.", { n: left })} {t("Then your circle starts.")}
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
  const { t, lang } = useT();
  const days = next ? daysBetween(state.clock, next.date) : 0;
  return (
    <>
      {reveal !== null ? <DrawReveal key={reveal} circle={circle} index={reveal} onClose={() => setReveal(null)} /> : null}

      {next ? (
        <section className="grid items-center gap-10 md:grid-cols-[auto_minmax(0,1fr)]" aria-labelledby="next-heading">
          <div className="flex flex-col items-center gap-4">
            <Ring seats={circleSeats(circle)} size={200} className="ring-large" label={t("{#a} of {#b} people paid", { a: circle.winners.length, b: circle.months })} />
            <div className="ring-legend">
              <span><SeatKey state="open" /> {t("Waiting")}</span>
              <span><SeatKey state="won" /> {t("Paid")}</span>
              <span><SeatKey state="latest" /> {t("Just paid")}</span>
              <span><SeatKey state="open" you /> {t("You")}</span>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h2 id="next-heading">{t("Next payout")}</h2>
              <p className="countdown">
                <span className="figure">{days}</span>
                <span>{lang === "ar" ? arNoun(days, "days") : days === 1 ? "day" : "days"}</span>
              </p>
              <p className="text-muted">{t("On the {@d}.", { d: dateLabel(next.date) })}</p>
            </div>
            <DrawTrack circle={circle} />
          </div>
        </section>
      ) : (
        <Finale circle={circle} me={me} />
      )}

      <YourPosition circle={circle} me={me} advance={advance} depositHeld={deposit?.status === "held"} state={state} />

      <AskBox member={me} circle={circle} advance={advance} clock={state.clock} />

      <div className="grid gap-10 md:grid-cols-2">
        <section className="flex flex-col gap-4" aria-labelledby="members-heading">
          <div className="flex flex-col gap-1">
            <h2 id="members-heading">{t("People")}</h2>
            <p className="text-sm text-muted">{t("Nicknames only")}</p>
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
  const { t } = useT();
  return (
    <ol className="draw-track" aria-label={t("{#a} of {#b} payouts done", { a: circle.winners.length, b: circle.months })}>
      {Array.from({ length: circle.months }, (_, i) => (
        <li key={i} data-state={i < circle.winners.length ? "done" : i === circle.winners.length ? "next" : "later"} data-you={circle.winners[i] === YOU_ID || undefined}>
          <span className="visually-hidden">{t("Payout {#a}", { a: i + 1 })}</span>
        </li>
      ))}
    </ol>
  );
}

function MemberList({ circle }: { circle: Circle }) {
  const rows = Array.from({ length: circle.months }, (_, i) => circle.memberIds[i] ?? null);
  const { t } = useT();
  return (
    <ol className="seat-list">
      {rows.map((id, i) => {
        if (!id) {
          return (
            <li key={`empty-${i}`} data-empty>
              <Avatar state="empty" />
              <span className="text-muted">{t("Searching")}</span>
            </li>
          );
        }
        const won = circle.winners.indexOf(id);
        const isYou = id === YOU_ID;
        return (
          <li key={id} data-you={isYou || undefined}>
            <Avatar alias={circle.aliases[id]} state={won === -1 ? "open" : won === circle.winners.length - 1 ? "latest" : "won"} you={isYou} />
            <span className="font-medium">{t(circle.aliases[id])}</span>
            {isYou ? <YouTag /> : null}
            <span className="ms-auto text-sm text-muted">
              {circle.status === "forming" ? t("Found") : won === -1 ? t("Waiting") : t("Paid (payout {#a})", { a: won + 1 })}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function DrawHistory({ state, circle }: { state: DemoState; circle: Circle }) {
  const pot = potValue(circle.contribution, circle.months);
  const { t } = useT();
  return (
    <section className="flex flex-col gap-4" aria-labelledby="draws-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="draws-heading">{t("Payouts")}</h2>
        {circle.winners.length > 0 ? <Link href="/check" className="row-link text-sm">{t("Check a payout")}</Link> : null}
      </div>
      {circle.winners.length === 0 ? (
        <p className="text-muted">{t("None yet. First one: {d}", { d: dateLabel({ month: circle.startMonth ?? state.clock.month, day: DRAW_DAY }) })}</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">{t("No.")}</th>
              <th scope="col">{t("Paid to")}</th>
              <th scope="col" className="hide-sm">{t("Draw code")}</th>
              <th scope="col" className="text-end">{t("Amount")}</th>
            </tr>
          </thead>
          <tbody>
            {[...circle.winners].reverse().map((id, r) => {
              const i = circle.winners.length - 1 - r;
              return (
                <tr key={i} data-highlight={id === YOU_ID || undefined}>
                  <th scope="row" className="num">
                    {i + 1}
                    <span className="block text-sm font-normal text-muted">{t(dateLabel({ month: (circle.startMonth ?? 0) + i, day: DRAW_DAY }))}</span>
                  </th>
                  <td>
                    <span className={id === YOU_ID ? "text-maroon" : undefined}>{t(circle.aliases[id])}</span>
                    {id === YOU_ID ? <> <YouTag /></> : null}
                  </td>
                  <td className="hide-sm num text-sm">
                    <Link href={`/check?code=${drawCode(circle.id, i)}`} className="code-link">{drawCode(circle.id, i)}</Link>
                  </td>
                  <td className="num text-end">{t(formatOMR(pot))}</td>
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
  const { t } = useT();

  return (
    <section className="reveal" data-done={done || undefined} data-you={(done && youWon) || undefined} aria-labelledby="reveal-heading">
      <div className="flex flex-col gap-1">
        <h2 id="reveal-heading" className="font-body text-sm font-medium text-muted">
          {done ? t("Payout {#a} of {#b}", { a: index + 1, b: circle.months }) : t("Picking 1 of {#n} people", { n: pool.length })}
        </h2>
        <p className="reveal-name figure" aria-hidden={!done}>
          {done && youWon ? t("You got paid") : t(circle.aliases[shown])}
        </p>
      </div>
      <div role="status" aria-live="polite" className="flex flex-col gap-3">
        {done ? (
          <>
            <p className="lead">
              {youWon
                ? t("{$a} goes to your bank account. Everyone else was told.", { a: formatOMR(pot) })
                : t("{x} gets {$a}. Everyone was told.", { x: circle.aliases[winnerId], a: formatOMR(pot) })}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-secondary" onClick={onClose}>{t("OK")}</button>
              <Link href={`/check?code=${drawCode(circle.id, index)}`} className="code-link num text-sm">
                {t("Draw code {x}", { x: drawCode(circle.id, index) })}
              </Link>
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
  const { pending, result: aiText } = useExplain(me, circle, activeAdvance);
  const { t, lang } = useT();
  // The AI writes English only: in Arabic, the ready texts are shown, translated.
  const text =
    lang === "ar"
      ? { ...aiText, explanation: t(riskExplanation(me, risk)), nudge: t(nudge.text) }
      : aiText;
  // Where the text came from (AI or template) is for the presenter, not the member: kept on a data attribute only.
  const source = pending ? "Checking for an AI-written version" : text.note;
  const won = circle.winners.indexOf(YOU_ID);

  return (
    <section className="flex flex-col gap-8 border-t border-rule pt-10" aria-labelledby="you-heading">
      <h2 id="you-heading">{t("You")}</h2>
      <dl className="facts">
        <div>
          <dt>{t("Your payout")}</dt>
          <dd className="figure text-xl">{won === -1 ? t("Not yet") : t("Paid")}</dd>
        </div>
        <div>
          <dt>{t("Deposit")}</dt>
          <dd className="figure text-xl text-maroon">{t(formatOMR(depositFor(circle.contribution)))}</dd>
          <dd className="text-sm text-muted">{depositHeld ? t("Back to you at the end") : t("Given back")}</dd>
        </div>
      </dl>
      <p className="-mt-4 text-muted">{t("Your next payday is the {@d}.", { d: nextPayday(me, state.clock) })}</p>

      {advance ? <BridgeCard advance={advance} contribution={circle.contribution} /> : null}

      <div className="grid items-start gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex flex-col items-start gap-3">
          <span className="text-sm text-muted">{t("Risk score")}</span>
          <span className="figure score" data-band={risk.band}>{risk.score}</span>
          <RiskChip risk={risk} bandOnly />
        </div>
        <div className="flex flex-col gap-4">
          <p className="lead" aria-live="polite">{text.explanation}</p>
          <p className="text-sm text-muted">{t("0 to 29 is low, 30 to 59 is medium, 60 and up is high.")}</p>
          <details className="workings" data-text-source={source}>
            <summary>{t("How we worked it out")}</summary>
            <table className="data-table">
              <tbody>
                {risk.factors.map((f) => (
                  <tr key={f.key} data-zero={f.points === 0 || undefined}>
                    <th scope="row">{t(f.label)}</th>
                    <td>
                      {t(f.detail)}
                      <span className="rule">{t(RISK_RULES[f.key])}</span>
                    </td>
                    <td className="num text-end">+{f.points}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{t("Total")}</th>
                  <td className="text-muted">{total > 100 ? t("Counted up to 100") : ""}</td>
                  <td className="num text-end font-medium">{risk.score}</td>
                </tr>
              </tfoot>
            </table>
          </details>
        </div>
      </div>

      {running && reminderNeeded(me, activeAdvance) ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h3>{t("Your reminder")}</h3>
            <p className="text-sm text-muted">{t(nudge.when)}.</p>
          </div>
          <blockquote className="nudge" aria-live="polite">{text.nudge}</blockquote>
          <MessagePreview text={text.nudge} />
        </div>
      ) : null}
    </section>
  );
}

function BridgeCard({ advance, contribution }: { advance: BridgeAdvance; contribution: number }) {
  const total = advance.amount + advance.fee;
  const active = advance.status === "active";
  const { t } = useT();
  return (
    <div className="panel bridge flex flex-col gap-4" data-status={advance.status}>
      <div className="flex flex-col gap-1">
        <h3>{active ? t("We covered you") : t("Paid back")}</h3>
        <p>
          {active
            ? t("You were {$a} short of {$b}. We paid it, so the group still got the full amount. This counts as 1 late payment.", {
                a: formatOMR(advance.amount),
                b: formatOMR(contribution),
              })
            : t("Paid back from your bank account. This counts as paid on time.")}
        </p>
      </div>
      <dl className="facts">
        <div>
          <dt>{t("We paid")}</dt>
          <dd className="figure text-xl">{t(formatOMR(advance.amount))}</dd>
        </div>
        <div>
          <dt>{t("Fee ({p})", { p: formatPercent(BRIDGE_FEE_RATE) })}</dt>
          <dd className="figure text-xl">{t(formatOMR(advance.fee))}</dd>
        </div>
        <div>
          <dt>{active ? t("Taken from your bank account") : t("Paid back")}</dt>
          <dd className="figure text-xl">
            {t("{$a} on the {@d}", { a: formatOMR(total), d: dateLabel({ month: advance.repayMonth, day: advance.repayOn }) })}
          </dd>
        </div>
      </dl>
    </div>
  );
}
