// Data model for the Jam'iya demo. Everything here is simulated.

export type Member = {
  id: string;
  name: string;
  employer: string;
  monthlyIncome: number; // OMR, verified salary (simulated)
  paydayDay: number; // day of month salary lands, 1-31
  creditScore: number | null; // 300-900 simulated; null = thin-file (no history)
  walletBalance: number;
  history: { onTime: number; late: number; missed: number }; // past contributions
};

export type Circle = {
  id: string;
  name: string;
  contribution: number; // OMR per member per month
  memberIds: string[];
  payoutOrder: string[]; // member ids, index = month received (counted from startMonth)
  dueDay: number; // contribution due day each month
  startMonth: number; // simulated month index
  currentMonth: number; // simulated clock, advanced by Fast-forward
};

export type ContributionStatus = "paid" | "late" | "missed" | "bridged" | "pending";

export type Contribution = {
  circleId: string;
  memberId: string;
  month: number;
  status: ContributionStatus;
};

export type BridgeAdvance = {
  memberId: string;
  circleId: string;
  month: number;
  amount: number;
  fee: number;
  repayOn: number; // member's payday
  status: "offered" | "accepted" | "repaid" | "declined";
};

// --- Results returned by the rules in lib/rules.ts ---

export type EligibilityReason = {
  kind: "block" | "pass" | "note";
  text: string;
};

export type Eligibility = {
  allowed: boolean;
  reasons: EligibilityReason[];
};

export type RiskBand = "green" | "amber" | "red";

export type RiskFactor = {
  key: "credit" | "affordability" | "history" | "timing" | "position";
  label: string;
  points: number;
  detail: string; // plain-language reason, e.g. "Credit score 560 is between 500 and 699"
};

export type Risk = {
  score: number; // 0-100, higher = riskier
  band: RiskBand;
  factors: RiskFactor[];
};

export type OrderMove = {
  memberId: string;
  from: number; // index in the old payout order
  to: number; // index in the suggested order
  reason: string;
};

export type SuggestedOrder = {
  order: string[];
  moves: OrderMove[];
  locked: number; // how many slots have already been paid out and cannot move
};

// --- Scripted demo scenario, played by Fast-forward (step 6) ---

export type ScenarioEvent =
  | { month: number; circleId: string; memberId: string; kind: "late" }
  | { month: number; circleId: string; memberId: string; kind: "short"; walletBalance: number };

/** One line in the "what happened" log, written by Fast-forward. */
export type DemoEvent = {
  month: number; // the month it happened in
  circleId?: string; // the circle it concerns, if any
  tone: "good" | "info" | "warn";
  text: string;
};

export type DemoState = {
  members: Member[];
  circles: Circle[];
  contributions: Contribution[];
  advances: BridgeAdvance[];
  scenario: ScenarioEvent[];
  events: DemoEvent[]; // newest last
};
