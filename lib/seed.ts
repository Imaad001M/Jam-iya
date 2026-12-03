// Synthetic demo data. Every person, employer and number here is invented.
//
// Month indexes start at 0 and display as "Month 1". The demo opens in Month 2:
//   Month 1  already done: everyone paid on time, the first member received the pot
//   Month 2  Faisal pays late (risk 55 amber -> 60 red)
//   Month 3, 4  everyone pays on time
//   Month 5  Faisal's turn to receive the pot. His wallet is short before the
//            27th and his salary lands on the 28th, so the bank offers a bridge
//            advance, and the suggested order moves him after Joseph.
// Three clicks of Fast-forward reach Month 5.
//
// Affordability: a pot must be at most 40% of monthly income, so
//   Circle A (pot OMR 300) needs income >= OMR 750
//   Circle B (pot OMR 800) needs income >= OMR 2,000
// Hamed and Fatma earn less than that: use them to show the cap blocking.

import type { Circle, Contribution, DemoState, Member } from "./types.ts";

export const EMPLOYER_A = "Wadi Freight (fictional)";
export const EMPLOYER_B = "Ruwi Care Clinic (fictional)";

export const CIRCLE_A_ID = "circle-a";
export const CIRCLE_B_ID = "circle-b";
export const FAISAL_ID = "faisal";

const members: Member[] = [
  // --- Circle A: Muscat Office Circle ---
  {
    id: "aisha",
    name: "Aisha Al Balushi",
    employer: EMPLOYER_A,
    monthlyIncome: 2100,
    paydayDay: 25,
    creditScore: 760,
    walletBalance: 420,
    history: { onTime: 12, late: 0, missed: 0 },
  },
  {
    id: "salim",
    name: "Salim Al Rawahi",
    employer: EMPLOYER_A,
    monthlyIncome: 2400,
    paydayDay: 26,
    creditScore: 710,
    walletBalance: 610,
    history: { onTime: 10, late: 1, missed: 0 },
  },
  {
    id: "priya",
    name: "Priya Nair",
    employer: EMPLOYER_A,
    monthlyIncome: 1100,
    paydayDay: 25,
    creditScore: null, // thin-file: new to Oman, no local credit record
    walletBalance: 180,
    history: { onTime: 3, late: 0, missed: 0 },
  },
  {
    id: "maryam",
    name: "Maryam Al Lawati",
    employer: EMPLOYER_A,
    monthlyIncome: 950,
    paydayDay: 25,
    creditScore: 650,
    walletBalance: 140,
    history: { onTime: 6, late: 0, missed: 0 },
  },
  {
    id: FAISAL_ID,
    name: "Faisal Al Harthy",
    employer: EMPLOYER_A,
    monthlyIncome: 900,
    paydayDay: 28, // after Circle A's due date (27th): a cash-flow gap
    creditScore: 560,
    walletBalance: 95,
    history: { onTime: 10, late: 6, missed: 0 },
  },
  {
    id: "joseph",
    name: "Joseph D'Souza",
    employer: EMPLOYER_A,
    monthlyIncome: 780,
    paydayDay: 1,
    creditScore: 690,
    walletBalance: 120,
    history: { onTime: 9, late: 1, missed: 0 },
  },

  // --- Circle B (with Aisha and Salim, who also qualify) ---
  {
    id: "khalid",
    name: "Khalid Al Mamari",
    employer: EMPLOYER_B,
    monthlyIncome: 2500,
    paydayDay: 25,
    creditScore: 810,
    walletBalance: 900,
    history: { onTime: 14, late: 0, missed: 0 },
  },
  {
    id: "noura",
    name: "Noura Al Hinai",
    employer: EMPLOYER_B,
    monthlyIncome: 2200,
    paydayDay: 26,
    creditScore: 740,
    walletBalance: 520,
    history: { onTime: 11, late: 0, missed: 0 },
  },
  {
    id: "ahmed",
    name: "Ahmed Al Maskari",
    employer: EMPLOYER_B,
    monthlyIncome: 2050,
    paydayDay: 30,
    creditScore: 670,
    walletBalance: 310,
    history: { onTime: 7, late: 2, missed: 0 },
  },
  {
    id: "sara",
    name: "Sara Thomas",
    employer: EMPLOYER_B,
    monthlyIncome: 2300,
    paydayDay: 25,
    creditScore: null, // thin-file
    walletBalance: 450,
    history: { onTime: 2, late: 0, missed: 0 },
  },
  {
    id: "rashid",
    name: "Rashid Al Amri",
    employer: EMPLOYER_B,
    monthlyIncome: 2000,
    paydayDay: 28,
    creditScore: 600,
    walletBalance: 260,
    history: { onTime: 5, late: 1, missed: 1 },
  },
  {
    id: "layla",
    name: "Layla Al Zadjali",
    employer: EMPLOYER_B,
    monthlyIncome: 2150,
    paydayDay: 27,
    creditScore: 720,
    walletBalance: 380,
    history: { onTime: 9, late: 0, missed: 0 },
  },

  // --- Not in any circle: used to show the entry check blocking ---
  {
    id: "hamed",
    name: "Hamed Al Siyabi",
    employer: EMPLOYER_B,
    monthlyIncome: 450,
    paydayDay: 1,
    creditScore: null, // thin-file
    walletBalance: 60,
    history: { onTime: 0, late: 0, missed: 0 },
  },
  {
    id: "fatma",
    name: "Fatma Al Kindi",
    employer: EMPLOYER_A,
    monthlyIncome: 620,
    paydayDay: 25,
    creditScore: 480, // below the minimum of 500
    walletBalance: 90,
    history: { onTime: 4, late: 2, missed: 1 },
  },
];

const circleA: Circle = {
  id: CIRCLE_A_ID,
  name: "Muscat Office Circle",
  contribution: 50,
  memberIds: ["aisha", "salim", "priya", "maryam", FAISAL_ID, "joseph"],
  // Faisal receives in Month 5; the suggested order moves him to Month 6.
  payoutOrder: ["aisha", "salim", "priya", "maryam", FAISAL_ID, "joseph"],
  dueDay: 27,
  startMonth: 0,
  currentMonth: 1, // Month 1 is complete; the demo opens in Month 2
};

const circleB: Circle = {
  id: CIRCLE_B_ID,
  name: "Ruwi Clinic Circle",
  contribution: 100,
  memberIds: ["khalid", "noura", "ahmed", "sara", "rashid", "layla", "aisha", "salim"],
  payoutOrder: ["khalid", "noura", "aisha", "layla", "salim", "sara", "ahmed", "rashid"],
  dueDay: 28,
  startMonth: 0,
  currentMonth: 1,
};

/** Month 1 is already collected in full for every circle. */
function firstMonthPaid(circles: Circle[]): Contribution[] {
  return circles.flatMap((c) =>
    c.memberIds.map((memberId) => ({ circleId: c.id, memberId, month: 0, status: "paid" as const })),
  );
}

/** A fresh copy of the demo state. Reset demo restores this. */
export function createSeed(): DemoState {
  return structuredClone({
    members,
    circles: [circleA, circleB],
    contributions: firstMonthPaid([circleA, circleB]),
    events: [
      { month: 0, circleId: CIRCLE_A_ID, tone: "good", text: "Month 1 collected in full. Aisha Al Balushi received the OMR 300.000 pot." },
      { month: 0, circleId: CIRCLE_B_ID, tone: "good", text: "Month 1 collected in full. Khalid Al Mamari received the OMR 800.000 pot." },
    ],
    advances: [],
    scenario: [
      { month: 1, circleId: CIRCLE_A_ID, memberId: FAISAL_ID, kind: "late" },
      { month: 4, circleId: CIRCLE_A_ID, memberId: FAISAL_ID, kind: "short", walletBalance: 20 },
    ],
  });
}
