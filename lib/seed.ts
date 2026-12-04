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
export const DEMO_PROFILES: { key: string; label: string; profile: Profile; shows: string }[] = [
  {
    key: "maryam",
    label: "Maryam",
    shows: "Good score, most options open",
    profile: { name: "Maryam Al Lawati", monthlyIncome: 1400, paydayDay: 25, creditScore: 720, walletBalance: 400 },
  },
  {
    key: "faisal",
    label: "Faisal",
    shows: "Fair score, salary lands after draw day",
    profile: { name: "Faisal Al Harthy", monthlyIncome: 900, paydayDay: 30, creditScore: 560, walletBalance: 150 },
  },
  {
    key: "priya",
    label: "Priya",
    shows: "No credit history yet (thin-file)",
    profile: { name: "Priya Nair", monthlyIncome: 700, paydayDay: 26, creditScore: null, walletBalance: 120 },
  },
  {
    key: "fatma",
    label: "Fatma",
    shows: "Score below the minimum",
    profile: { name: "Fatma Al Kindi", monthlyIncome: 620, paydayDay: 25, creditScore: 480, walletBalance: 90 },
  },
];

/** What the simulated credit bureau can return, for a custom sign-up. */
export const BUREAU_RESULTS: { key: string; label: string; score: number | null }[] = [
  { key: "good", label: "Good: 740", score: 740 },
  { key: "fair", label: "Fair: 600", score: 600 },
  { key: "low", label: "Below minimum: 470", score: 470 },
  { key: "none", label: "No credit history (thin-file)", score: null },
];
