"use client";

// The circle's story, told with this circle's own numbers instead of a list of
// rules. One beat at a time, one short caption each:
//   1. seats fill: we find the people
//   2. everyone's money flies into the middle
//   3. one person gets it all
//   (round 2) one person is short: the bank's coin comes up from below
//   4. the remaining turns run quickly; everyone gets paid
//   5. the deposit comes back
// Only transform and opacity animate. Reduced motion: a still frame and the
// same captions as a list. A Pause button stops it at any time.
import { useEffect, useMemo, useState } from "react";
import { formatOMR, formatPercent, ordinalDay } from "@/lib/format";
import { useT } from "@/lib/lang";
import { rng } from "@/lib/random";
import { BRIDGE_FEE_RATE, DRAW_DAY, depositFor, potValue } from "@/lib/rules";

const W = 320;
const H = 290;
const CX = 160;
const CY = 125;
const R = 88; // radius the seats sit on
const BANK = { x: CX, y: 262 };

type Frame =
  | { kind: "fill"; filled: number; ms: number; caption: string }
  | { kind: "pay"; round: number; ms: number; caption: string }
  | { kind: "payout"; round: number; ms: number; caption: string }
  | { kind: "end"; ms: number; caption: string };

function seatAt(i: number, n: number) {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2;
  return { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a) };
}

/** A fixed order of turns for this amount and length; you are never first or last. */
function turnOrder(n: number, seed: string): number[] {
  const next = rng(seed);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const you = order.indexOf(0);
  const target = Math.min(2, n - 2); // the third turn, or the second in a circle of 3
  [order[you], order[target]] = [order[target], order[you]];
  return order;
}

function buildFrames(n: number, amount: number, pot: number, deposit: number, order: number[], who: string): Frame[] {
  const frames: Frame[] = [];
  for (let k = 1; k <= n; k++) {
    frames.push({ kind: "fill", filled: k, ms: k === n ? 1400 : 260, caption: `We find ${n} ${who} who chose the same.` });
  }
  for (let r = 0; r < n; r++) {
    const fast = r >= 2;
    const youWin = order[r] === 0;
    frames.push({
      kind: "pay",
      round: r,
      ms: fast ? 900 : 1900,
      caption: fast
        ? "Every month, a new person gets paid."
        : r === 1
          ? `Short one month? We pay for you, for a ${formatPercent(BRIDGE_FEE_RATE)} fee.`
          : `On the ${ordinalDay(DRAW_DAY)}, everyone pays ${formatOMR(amount)}.`,
    });
    frames.push({
      kind: "payout",
      round: r,
      ms: fast ? (youWin ? 1700 : 900) : 2100,
      caption: youWin
        ? `Your turn. You get ${formatOMR(pot)}.`
        : fast
          ? "Every month, a new person gets paid."
          : `1 person gets ${formatOMR(pot)}.`,
    });
  }
  frames.push({ kind: "end", ms: 3200, caption: `Everyone got a turn. Your ${formatOMR(deposit)} deposit comes back.` });
  return frames;
}

export function HowItWorks({ amount, months, employer }: { amount: number; months: number; employer?: string | null }) {
  const n = months;
  // Employer pilot: everyone matched is a colleague.
  const who = employer ? "colleagues" : "people";
  const pot = potValue(amount, months);
  const deposit = depositFor(amount);
  const order = useMemo(() => turnOrder(n, `how:${amount}:${n}`), [n, amount]);
  const frames = useMemo(() => buildFrames(n, amount, pot, deposit, order, who), [n, amount, pot, deposit, order, who]);
  const shortSeat = order[1] === 1 ? 2 % n : 1; // someone who is not about to be paid, and not you

  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [index, setIndex] = useState(reduced ? frames.length - 1 : 0);
  const [playing, setPlaying] = useState(!reduced);

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % frames.length), frames[index].ms);
    return () => window.clearTimeout(t);
  }, [index, playing, frames]);

  const frame = frames[index];
  const round = frame.kind === "pay" || frame.kind === "payout" ? frame.round : frame.kind === "end" ? n : -1;
  const filled = frame.kind === "fill" ? frame.filled : n;
  const paid = new Set(order.slice(0, frame.kind === "payout" ? round + 1 : Math.max(round, 0)));
  const winner = frame.kind === "payout" ? order[round] : null;
  // Where each coin waits (hidden) before it flies: its seat, or the bank for the short seat in round 2.
  const nextRound = frame.kind === "pay" ? round : frame.kind === "payout" ? round + 1 : 0;
  const short = nextRound === 1;
  const month = round >= 0 && round < n ? round + 1 : null;
  const { t } = useT();
  const amountText = formatOMR(amount);
  const potText = formatOMR(pot);
  const depositText = formatOMR(deposit);
  const fee = formatPercent(BRIDGE_FEE_RATE);
  const drawDay = ordinalDay(DRAW_DAY);

  return (
    <section className="hiw" aria-labelledby="hiw-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="hiw-heading">{t("How your circle works")}</h3>
        {reduced ? null : (
          <button type="button" className="btn btn-quiet" onClick={() => setPlaying((p) => !p)} aria-pressed={!playing}>
            {playing ? t("Pause") : t("Play")}
          </button>
        )}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="hiw-stage" aria-hidden="true">
        {/* Jam'iya (the bank), holding the money in the middle */}
        <g className="hiw-bank">
          <rect x={BANK.x - 36} y={BANK.y - 13} width="72" height="26" rx="6" />
          <text x={BANK.x} y={BANK.y + 4.5} textAnchor="middle">{t("Jam’iya")}</text>
        </g>

        {/* The pot in the middle: grows as money arrives, empties on payout */}
        <g className="hiw-pot" data-state={frame.kind === "pay" ? "full" : "empty"}>
          <circle cx={CX} cy={CY} r="38" />
        </g>

        {/* Seats: you are the top seat, in maroon */}
        {Array.from({ length: n }, (_, i) => {
          const p = seatAt(i, n);
          const state = i >= filled ? "empty" : winner === i ? "latest" : paid.has(i) ? "won" : "open";
          return (
            <circle
              key={`seat-${i}`}
              className="ring-seat hiw-seat"
              data-state={state}
              data-you={i === 0 || undefined}
              data-pop={i < filled || undefined}
              cx={p.x}
              cy={p.y}
              r={n > 9 ? 10 : 13}
              strokeWidth="2"
              style={{ transitionDelay: state === "latest" ? "700ms" : "0ms" }}
            />
          );
        })}
        <text className="hiw-you" x={CX} y={CY - R - 20} textAnchor="middle">{t("You")}</text>

        {/* Contribution coins: from each seat (or the bank) to the middle */}
        {Array.from({ length: n }, (_, i) => {
          const fromBank = short && i === shortSeat;
          const home = fromBank ? BANK : seatAt(i, n);
          const flying = frame.kind === "pay";
          const at = flying ? { x: CX, y: CY } : home;
          return (
            <circle
              key={`coin-${i}`}
              className="hiw-coin"
              data-bank={fromBank || undefined}
              data-home={!flying || undefined}
              cx="0"
              cy="0"
              r="6"
              style={{ transform: `translate(${at.x}px, ${at.y}px)`, transitionDelay: flying ? `${i * 70}ms` : "0ms" }}
            />
          );
        })}

        {/* The payout: one big coin from the middle to this month's person */}
        {(() => {
          const going = winner !== null;
          const at = going ? seatAt(winner, n) : { x: CX, y: CY };
          return (
            <circle
              className="hiw-payout"
              data-home={!going || undefined}
              cx="0"
              cy="0"
              r="15"
              style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
            />
          );
        })()}

        {/* The payout figure, drawn last so no coin ever covers it */}
        <text className="hiw-pot-label" x={CX} y={CY + 4} textAnchor="middle">{t(potText)}</text>
      </svg>

      {reduced ? (
        <ol className="hiw-steps">
          <li>{t(`We find ${n} ${who} who chose the same. They only see your nickname.`)}</li>
          <li>{t(`On the ${drawDay}, everyone pays ${amountText}.`)}</li>
          <li>{t(`1 person gets ${potText}. Every month, a new person.`)}</li>
          <li>{t(`Short one month? We pay for you, for a ${fee} fee.`)}</li>
          <li>{t(`Everyone gets a turn. Your ${depositText} deposit comes back.`)}</li>
        </ol>
      ) : (
        <div className="hiw-caption">
          <span className="text-sm text-muted">{month ? t("Month {#a} of {#b}", { a: month, b: n }) : " "}</span>
          <p key={frame.caption} className="hiw-line">{t(frame.caption)}</p>
        </div>
      )}

      {/* The whole story at once, for screen readers */}
      {reduced ? null : (
        <p className="visually-hidden">
          {t(
            `We find ${n} ${who}. On the ${drawDay} of each month everyone pays ${amountText}, and 1 person gets ${potText}. ` +
              `If you are short one month, we pay for you, for a ${fee} fee. Everyone gets a turn, and your ${depositText} deposit comes back at the end.`,
          )}
        </p>
      )}
    </section>
  );
}
