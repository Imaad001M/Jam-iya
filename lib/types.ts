// Data model for the Jam'iya demo. Everything here is simulated.
//
// The flow: a person signs up (simulated), picks a monthly amount and a period,
// accepts a summary, and waits while the app matches them with people who chose
// the same amount and period. Once the circle is full it starts: everyone puts
// down a deposit, and each month on draw day the bank collects and a randomizer
// picks one member who has not won yet to receive the pot.

export type History = { onTime: number; late: number; missed: number };

/** Anyone in a circle: the signed-up user, or a matched (synthetic) applicant. */
export type Member = {
  id: string;
  isYou: boolean;
  name: string | null; // only the signed-up user; matched members stay anonymous
  monthlyIncome: number; // OMR, verified salary (simulated)
  paydayDay: number; // day of month salary lands, 1-30
  creditScore: number | null; // 300-900 simulated; null = thin-file (no history)
  history: History;
  employer?: string | null; // employer pilot: where they work (verified by the employer, simulated)
};

/** What a person enters at sign-up. The credit score comes from the simulated bureau. */
export type Profile = {
  name: string;
  monthlyIncome: number;
  paydayDay: number;
  creditScore: number | null;
  employer?: string | null; // optional: joins the employer pilot
};

export type CircleStatus = "forming" | "active" | "complete";

export type Circle = {
  id: string;
  contribution: number; // OMR per member per month
  months: number; // the period; also the number of members (one payout each)
  memberIds: string[]; // in the order they were matched
  aliases: Record<string, string>; // memberId -> alias shown to other members
  status: CircleStatus;
  createdMonth: number;
  startMonth: number | null; // month of the first draw, set when the circle fills
  winners: string[]; // index = draw number; who received the pot
  employer?: string | null; // employer pilot: everyone works here
  payday?: number | null; // employer pilot: the payday everyone shares
};

export type Contribution = {
  circleId: string;
  memberId: string;
  month: number; // simulated month index
  status: "paid" | "bridged";
};

/** Cover from the bridge fund when a member is short on draw day. Repaid on payday. */
export type BridgeAdvance = {
  memberId: string;
  circleId: string;
  month: number;
  amount: number;
  fee: number;
  repayOn: number; // the member's payday
  repayMonth: number; // the month that payday falls in
  status: "active" | "repaid";
};

/** The 1.5-month deposit: security against walking away, and the bridge fund. */
export type Deposit = {
  circleId: string;
  memberId: string;
  amount: number;
  status: "held" | "refunded";
};

/** A message to the signed-up user (draw results, cover, refunds). */
export type Notification = {
  id: number;
  month: number;
  day: number;
  circleId: string;
  tone: "good" | "info" | "warn";
  title: string;
  text: string;
  read: boolean;
};

/** One line in the bank's activity log. */
export type DemoEvent = {
  month: number;
  day: number;
  circleId?: string;
  tone: "good" | "info" | "warn";
  text: string;
};

export type Clock = { month: number; day: number }; // simulated; months are 30 days

export type DemoState = {
  clock: Clock;
  members: Member[];
  circles: Circle[];
  contributions: Contribution[];
  advances: BridgeAdvance[];
  deposits: Deposit[];
  notifications: Notification[];
  events: DemoEvent[]; // newest last
  demo: { shortNextDraw: boolean }; // presenter switch: you hit an unexpected expense before the next draw
};

// --- Results returned by the rules in lib/rules.ts ---

export type EligibilityReason = { kind: "block" | "pass" | "note"; text: string };
export type Eligibility = { allowed: boolean; reasons: EligibilityReason[] };

export type RiskBand = "green" | "amber" | "red";

export type RiskFactor = {
  key: "credit" | "affordability" | "history" | "timing" | "received";
  label: string;
  points: number;
  detail: string; // plain-language reason
};

export type Risk = { score: number; band: RiskBand; factors: RiskFactor[] };
