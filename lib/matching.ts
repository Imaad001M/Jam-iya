// Joining and matching. A new circle starts with the signed-up user and is
// filled with people who chose the same amount and period. Those people are
// simulated applicants: generated from a seed, so the demo is repeatable, and
// always ones who would pass the entry check. Every member gets an alias, so
// members never see each other's names.

import { formatOMR, monthLabel, ordinalDay } from "./format.ts";
import { AMOUNT_OPTIONS, DRAW_DAY, PERIOD_OPTIONS, checkEligibility, depositFor, minIncomeFor, potValue } from "./rules.ts";
import { pick, rng } from "./random.ts";
import type { Circle, DemoState, Member, Profile } from "./types.ts";

export const YOU_ID = "you";

/**
 * Nicknames drawn from Oman: its scents, landscape, sea and heritage. Unique
 * within a circle. Each one has a matching icon in components/Avatar.tsx.
 */
export const ALIASES = [
  "Frankincense", "Bakhoor", "Oud", "Date Palm", "Dhow", "Khanjar", "Falcon", "Kahwa",
  "Falaj", "Khareef", "Jebel Akhdar", "Damask Rose", "Sea Turtle", "Nizwa Fort", "Pearl", "Crescent",
  "Kingfish", "Wahiba Sands", "Desert Camp", "Seashell",
] as const;

export type Alias = (typeof ALIASES)[number];

const PAYDAYS = [25, 26, 27, 28, 30, 1];

export function you(state: DemoState): Member | null {
  return state.members.find((m) => m.isYou) ?? null;
}

/** Sign up (simulated): create or replace the user's profile, with no payment history. */
export function signUp(state: DemoState, profile: Profile): DemoState {
  const existing = you(state);
  const member: Member = {
    id: YOU_ID,
    isYou: true,
    name: profile.name.trim(),
    monthlyIncome: profile.monthlyIncome,
    paydayDay: profile.paydayDay,
    creditScore: profile.creditScore,
    history: { onTime: 0, late: 0, missed: 0 },
    employer: profile.employer?.trim() || null,
  };
  const members = existing ? state.members.map((m) => (m.isYou ? member : m)) : [...state.members, member];
  return { ...state, members };
}

function nextCircleId(state: DemoState): string {
  const taken = new Set(state.circles.map((c) => c.id));
  let n = state.circles.length + 1;
  while (taken.has(`circle-${n}`)) n++;
  return `circle-${n}`;
}

function aliasFor(circle: Circle, index: number): string {
  const used = new Set(Object.values(circle.aliases));
  const next = rng(`${circle.id}:alias:${index}`);
  const free = ALIASES.filter((a) => !used.has(a));
  return pick(free, next);
}

/** What a member already pays each month across their circles that are still running (forming or active). */
export function monthlyCommitment(state: DemoState, memberId: string): number {
  return state.circles
    .filter((c) => c.status !== "complete" && c.memberIds.includes(memberId))
    .reduce((sum, c) => sum + c.contribution, 0);
}

/**
 * Accept a summary: the user joins a new circle of this amount and period.
 * Returns the state unchanged (and no id) if the amount or period is not one of
 * the offered options, the user is not signed up, or the user is not eligible.
 */
export function joinCircle(state: DemoState, contribution: number, months: number): { state: DemoState; circleId: string | null } {
  if (!AMOUNT_OPTIONS.includes(contribution) || !PERIOD_OPTIONS.includes(months)) return { state, circleId: null };
  const me = you(state);
  if (!me || !checkEligibility(me, contribution, monthlyCommitment(state, me.id)).allowed) return { state, circleId: null };
  const id = nextCircleId(state);
  const draft: Circle = {
    id,
    contribution,
    months,
    memberIds: [me.id],
    aliases: {},
    status: "forming",
    createdMonth: state.clock.month,
    startMonth: null,
    winners: [],
    // Employer pilot: match only colleagues, all paid on your payday.
    employer: me.employer ?? null,
    payday: me.employer ? me.paydayDay : null,
  };
  const circle = { ...draft, aliases: { [me.id]: aliasFor(draft, 0) } };
  const event = {
    ...state.clock,
    circleId: id,
    tone: "info" as const,
    text: `New circle: ${formatOMR(contribution)} a month for ${months} months. Matching ${months - 1} more people.`,
  };
  return { state: { ...state, circles: [...state.circles, circle], events: [...state.events, event] }, circleId: id };
}

/** A matched applicant for seat `index`: generated from the seed, eligible by construction. */
export function makeApplicant(circle: Circle, index: number): Member {
  const next = rng(`${circle.id}:applicant:${index}`);
  const minIncome = minIncomeFor(circle.contribution);
  const income = Math.max(Math.ceil((minIncome * (1.05 + next() * 1.4)) / 10) * 10, 450 + Math.floor(next() * 12) * 50);
  const thin = next() < 0.2;
  const late = next() < 0.6 ? 0 : Math.floor(next() * 4);
  const payday = pick(PAYDAYS, next);
  // Employer pilot: a colleague at the same employer, paid on the same day.
  const pilot = circle.employer ? { employer: circle.employer, paydayDay: circle.payday ?? payday } : null;
  return {
    id: `${circle.id}-m${index}`,
    isYou: false,
    name: null,
    monthlyIncome: income,
    paydayDay: pilot ? pilot.paydayDay : payday,
    creditScore: thin ? null : 520 + Math.floor(next() * 330),
    history: { onTime: thin ? Math.floor(next() * 3) : 3 + Math.floor(next() * 12), late, missed: 0 },
    ...(pilot ? { employer: pilot.employer } : {}),
  };
}

/** One more matched person joins a forming circle. Starts the circle once it is full. */
export function addApplicant(state: DemoState, circleId: string): DemoState {
  const circle = state.circles.find((c) => c.id === circleId);
  if (!circle || circle.status !== "forming" || circle.memberIds.length >= circle.months) return state;
  const index = circle.memberIds.length;
  const applicant = makeApplicant(circle, index);
  // Guard: a generated applicant must pass the same entry check as everyone else.
  if (!checkEligibility(applicant, circle.contribution).allowed) return state;
  const alias = aliasFor(circle, index);
  const updated: Circle = {
    ...circle,
    memberIds: [...circle.memberIds, applicant.id],
    aliases: { ...circle.aliases, [applicant.id]: alias },
  };
  let next: DemoState = {
    ...state,
    members: [...state.members, applicant],
    circles: state.circles.map((c) => (c.id === circleId ? updated : c)),
  };
  if (updated.memberIds.length === updated.months) next = startCircle(next, circleId);
  return next;
}

/** Match everyone still missing at once (used by Fast-forward). */
export function fillCircle(state: DemoState, circleId: string): DemoState {
  let s = state;
  for (let guard = 0; guard < 24; guard++) {
    const c = s.circles.find((x) => x.id === circleId);
    if (!c || c.status !== "forming") break;
    const before = c.memberIds.length;
    s = addApplicant(s, circleId);
    if (s.circles.find((x) => x.id === circleId)!.memberIds.length === before) break;
  }
  return s;
}

/** The month of the first draw: this month if draw day is still ahead, else next month. */
export function firstDrawMonth(clock: DemoState["clock"]): number {
  return clock.day < DRAW_DAY ? clock.month : clock.month + 1;
}

/** Full: take every member's deposit and schedule the first draw. */
function startCircle(state: DemoState, circleId: string): DemoState {
  const circle = state.circles.find((c) => c.id === circleId)!;
  const deposit = depositFor(circle.contribution);
  const startMonth = firstDrawMonth(state.clock);
  const deposits = circle.memberIds.map((memberId) => ({ circleId, memberId, amount: deposit, status: "held" as const }));
  const pot = potValue(circle.contribution, circle.months);
  const when = `the ${ordinalDay(DRAW_DAY)} of ${monthLabel(startMonth)}`;
  const notifications = circle.memberIds.includes(YOU_ID)
    ? [
        {
          id: state.notifications.length + 1,
          ...state.clock,
          circleId,
          tone: "good" as const,
          title: "Your circle is full",
          text: `We found all ${circle.months} people. We took your ${formatOMR(deposit)} deposit from your bank account. First payout of ${formatOMR(pot)}: ${when}.`,
          read: false,
        },
      ]
    : [];
  return {
    ...state,
    circles: state.circles.map((c) => (c.id === circleId ? { ...c, status: "active" as const, startMonth } : c)),
    deposits: [...state.deposits, ...deposits],
    notifications: [...state.notifications, ...notifications],
    events: [
      ...state.events,
      {
        ...state.clock,
        circleId,
        tone: "good",
        text: `Circle full with ${circle.months} members. ${formatOMR(deposit * circle.months)} in deposits held. First draw on ${when}.`,
      },
    ],
  };
}
