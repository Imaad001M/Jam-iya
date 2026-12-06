// The starting point of the demo: nobody signed up, no circles.
// Everything after this comes from sign-up, joining and Fast-forward.

import type { DemoState, Profile } from "./types.ts";

/** A fresh, empty demo. Reset demo restores this. */
export function createSeed(): DemoState {
  return {
    clock: { month: 0, day: 18 }, // Month 1, ten days before the first draw day
    members: [],
    circles: [],
    contributions: [],
    advances: [],
    deposits: [],
    notifications: [],
    events: [],
    demo: { shortNextDraw: false },
  };
}

/**
 * Ready-made sign-ups for presenting. Invented people; the credit score is what
 * the simulated bureau returns for them.
 */
// The employer pilot's made-up employer. Not a real company.
export const PILOT_EMPLOYER = "Waha Trading";

export const DEMO_PROFILES: { key: string; label: string; profile: Profile; shows: string }[] = [
  {
    key: "maryam",
    label: "Maryam",
    shows: "Good score",
    profile: { name: "Maryam Al Lawati", monthlyIncome: 1400, paydayDay: 25, creditScore: 720 },
  },
  {
    key: "faisal",
    label: "Faisal",
    shows: "OK score, paid late in the month",
    profile: { name: "Faisal Al Harthy", monthlyIncome: 900, paydayDay: 30, creditScore: 560 },
  },
  {
    key: "priya",
    label: "Priya",
    shows: "No credit score yet",
    profile: { name: "Priya Nair", monthlyIncome: 700, paydayDay: 26, creditScore: null },
  },
  {
    key: "fatma",
    label: "Fatma",
    shows: "Score too low to join",
    profile: { name: "Fatma Al Kindi", monthlyIncome: 620, paydayDay: 25, creditScore: 480 },
  },
  {
    // Shows the 40% limit: OMR 200 a month is over his OMR 160.
    key: "salim",
    label: "Salim",
    shows: "Lower salary, limit OMR 160 a month",
    profile: { name: "Salim Al Balushi", monthlyIncome: 400, paydayDay: 27, creditScore: 650 },
  },
  {
    // The riskiest start possible: no score (+20), paid after the 28th (+10), and at OMR 100 a month,
    // over 15% of salary (+20). Risk 50, medium; one short month takes him to 55.
    key: "khalid",
    label: "Khalid",
    shows: "No credit score, paid on the 29th",
    profile: { name: "Khalid Al Siyabi", monthlyIncome: 600, paydayDay: 29, creditScore: null },
  },
  {
    // The employer pilot: matched only with colleagues, everyone paid on the 25th.
    key: "aisha",
    label: "Aisha",
    shows: "Employer pilot: matched with colleagues",
    profile: { name: "Aisha Al Rawahi", monthlyIncome: 850, paydayDay: 25, creditScore: 680, employer: PILOT_EMPLOYER },
  },
];

/** What the simulated credit bureau can return, for a custom sign-up. */
export const BUREAU_RESULTS: { key: string; label: string; score: number | null }[] = [
  { key: "good", label: "Good: 740", score: 740 },
  { key: "fair", label: "OK: 600", score: 600 },
  { key: "low", label: "Too low: 470", score: 470 },
  { key: "none", label: "No credit score yet", score: null },
];
