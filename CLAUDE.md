# Jam'iya: project brief for Claude Code

Read this file fully before every task. Build ONE step at a time from "Build order" below, then stop and wait for me to check it in the browser. Commit after each working step.

## What we are building

**Jam'iya** is a bank-run digital savings circle, built for the National Bank of Oman fintech hackathon (track: AI-Powered Personalized Banking).

A jam'iya is a rotating savings circle common across Oman and the Gulf: a group contributes a fixed amount each month and members take the whole pot in turn. Today it runs on WhatsApp, cash and trust. Defaults, no records, and no credit history for participants.

Jam'iya makes the bank the trusted holder of the pot:
- The bank holds the pot in escrow, collects contributions automatically and pays out on schedule. No organiser needed.
- Entry check: credit score + verified salary before a member can join.
- Affordability cap: a member cannot join a pot worth more than 40% of their monthly income.
- AI risk score per member, used to suggest a safer payout order (riskier members later).
- Smart nudges timed to each member's payday.
- Bridge advance: a short advance covering a member who is short that month, so the circle never breaks. This is bank revenue.
- Bank wins: deposits, advance fees, and behavioural data that builds a path to credit for thin-file customers (people with little or no credit history).

Pilot ask for the pitch: a small trial with one employer's staff (shared payday, verifiable salaries).

## Hard rules

1. **Everything is simulated.** Synthetic members, mock wallet, simulated credit bureau, no real payments, no real bank APIs, no real login. Show a small "Simulated demo data" label in the footer. Never claim real integrations in the UI.
2. **The demo must never break.** All logic is deterministic and runs locally. The LLM is optional polish: every LLM text (risk explanation, nudge message) must have a pre-written template fallback used instantly if the API call fails, is slow (over 4 seconds) or no key is set.
3. **Keep it simple.** No authentication, no real database, no Docker, no microservices. Do not add libraries unless needed. If a choice is unclear, pick the simplest option and tell me.
4. **No secrets in the browser.** API keys live in `.env.local` and are used only from server-side routes. Never commit `.env*`. Add them to `.gitignore`.
5. **Show the logic.** Every score and every block must show its reason in plain language (e.g. "Blocked: pot OMR 600 is above 40% of income OMR 1,200").
6. Do not invent statistics or claim figures about Oman usage. No fake "X% of Omanis use jam'iyas" anywhere.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- State: in-memory store seeded from `lib/seed.ts`, persisted to `localStorage` so a page refresh keeps the demo state, with a "Reset demo" button
- Business logic in plain TypeScript in `lib/` (pure functions, easy to test)
- Charts: Recharts only if needed
- Optional LLM: Anthropic API via one server route `app/api/explain/route.ts`
- UI: follow `DESIGN.md`, the locked design system (palette #DEF2FE / #8CAEDD / #FF5151 / #647896, tokens in `app/tokens.css`, type, controls). It replaces any earlier colour guidance here. Red (#FF5151) is for risk and blocks only. Light theme, generous spacing, large readable numbers. Currency format: `OMR 50.000` (3 decimals, as the rial uses baisa)

## Data model (`lib/types.ts`)

```ts
type Member = {
  id: string
  name: string
  employer: string
  monthlyIncome: number        // OMR, verified salary (simulated)
  paydayDay: number            // day of month salary lands, 1-31
  creditScore: number | null   // 300-900 simulated; null = thin-file (no history)
  walletBalance: number
  history: { onTime: number; late: number; missed: number } // past contributions
}

type Circle = {
  id: string
  name: string
  contribution: number         // OMR per member per month
  memberIds: string[]
  payoutOrder: string[]        // member ids, index = month received
  dueDay: number               // contribution due day each month
  startMonth: number           // simulated month index
  currentMonth: number         // simulated clock, advanced by Fast-forward
}

type Contribution = {
  circleId: string
  memberId: string
  month: number
  status: 'paid' | 'late' | 'missed' | 'bridged' | 'pending'
}

type BridgeAdvance = {
  memberId: string
  circleId: string
  month: number
  amount: number
  fee: number
  repayOn: number              // member's payday
  status: 'offered' | 'accepted' | 'repaid' | 'declined'
}
```

Pot value = `contribution x number of members`.

## Business rules (`lib/rules.ts`, keep these as named constants at the top)

```ts
AFFORDABILITY_CAP = 0.40     // pot value must be <= 40% of member's monthly income
MIN_CREDIT_SCORE = 500       // below this: cannot join
BRIDGE_FEE_RATE = 0.02       // 2% flat fee on the advance
```

**Entry check** (`checkEligibility(member, circle)`) returns `{ allowed, reasons[] }`:
1. If `creditScore` is a number and `< MIN_CREDIT_SCORE`: blocked, reason "Credit score below minimum".
2. If `creditScore` is `null` (thin-file): do NOT block. Assess on salary and payment history instead, and show the reason "Thin-file: assessed on verified salary".
3. If `potValue > AFFORDABILITY_CAP x monthlyIncome`: blocked, reason shows the exact numbers.
Example: a pot of OMR 600 requires monthly income of at least OMR 1,500.

**Risk score** (`riskScore(member, circle, position)`) returns 0 to 100 (higher = riskier) plus a list of contributing factors. Keep it transparent and rule-based:
- Credit: score >= 700 adds 0, 500-699 adds 15, below 500 adds 30, thin-file adds 20
- Affordability: contribution / income above 10% adds 10, above 15% adds 20
- History: each late adds 5, each missed adds 15 (cap 40)
- Timing: payday falls after the due date adds 10 (cash-flow gap)
- Payout position: if the member receives early (first third of order) AND other factors are above 30, add 10 (incentive to stop paying after receiving)
Clamp to 0-100. Bands: 0-29 green, 30-59 amber, 60-100 red.

**Suggested payout order** (`suggestOrder(circle, members)`): sort by risk ascending, so safer members receive first and riskier members receive later. Show the old order vs suggested order and why each move happened.

**Bridge offer** (`maybeOfferBridge(member, circle, month)`): if a contribution is due, the member's wallet is short and their payday is after the due date, create an offer for the shortfall with fee = amount x BRIDGE_FEE_RATE, repayable on their payday. Accepting it marks the contribution as `bridged` (the pot stays whole) and adds repayment to the member's behaviour record.

**Fast-forward** (`advanceMonth(state)`): moves the simulated clock one month, credits salaries on paydays, collects contributions, applies late/missed behaviour from the scripted scenario, pays out the pot to this month's recipient, recalculates risk, and generates offers and nudges.

## Seed data and demo scenario (`lib/seed.ts`)

Seed about 12 synthetic members across 2 employers with Omani and expat names, varied incomes (OMR 450 to 2,500), paydays (25th to 1st), credit scores and a few thin-file members. Seed 2 circles:
- **Circle A "Muscat Office Circle"**: 6 members, OMR 50/month, pot OMR 300. This is the main demo circle.
- **Circle B**: 8 members, OMR 100/month, pot OMR 800, used to show cap blocking.

The scripted live demo (must work in under 2 minutes with a few clicks):
1. Open the bank dashboard: deposits held, active circles, circles at risk.
2. Try to add a low-income member to Circle B: **blocked by the 40% cap**, with reason shown.
3. Open Circle A: timeline shows all 6 members green.
4. Click **Fast-forward month** three times. In month 2 one member (scripted, e.g. "Faisal") pays late.
5. His risk score flips amber to red, with factors shown in plain language.
6. The app suggests a new payout order and offers him a **bridge advance**. Accept it. The pot stays whole.
7. Bank dashboard updates: advance revenue, circles at risk back to normal.

## Screens

1. **Create / join circle**: amount, members, duration; live eligibility check per member with reasons
2. **Circle timeline**: who is paid when, who has paid, payout order, status chips
3. **Member view**: that member's risk score with factor breakdown, next payday, nudge message, bridge offer card
4. **Bank dashboard**: total deposits held in escrow, circles at risk, bridge advance revenue, thin-file customers onboarded to a credit-building path
5. **Demo controls**: Fast-forward month, Reset demo (can be a small floating panel on every screen)

## LLM usage (optional layer, template fallback required)

Server route `/api/explain` takes a member and their risk factors and returns:
- a 2-sentence plain-language explanation of the risk score
- a short, friendly nudge message timed to their payday (English; keep it short)

Prompt the model to use ONLY the facts provided and never invent numbers. If the call fails or takes over 4 seconds, return the template text built from the same factors.

## Build order (do one step, then stop)

1. Scaffold the Next.js + TypeScript + Tailwind app, set up git-friendly `.gitignore`, a basic layout with nav and the "Simulated demo data" footer.
2. `lib/types.ts`, `lib/rules.ts` (eligibility, risk score, suggested order, bridge) and `lib/seed.ts`, with a few simple unit tests for the rules, especially the 40% cap and the risk bands.
3. State store (in-memory + localStorage) and the Reset demo button.
4. Screen 2: circle timeline for Circle A using seed data.
5. Screen 1: create/join with the live eligibility check and the cap block.
6. Fast-forward logic and the scripted late payment in month 2.
7. Screen 3: member view with risk breakdown and bridge offer accept flow.
8. Screen 4: bank dashboard with live numbers.
9. LLM explain route with fallback, then wire into member view.
10. Polish: spacing, mobile layout, empty states, consistent number formatting, a quick end-to-end run of the demo script. Fix anything that breaks the 2-minute demo.

After each step: tell me what changed, how to run it, and what to check in the browser. Then commit.
