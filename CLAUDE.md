# Jam'iya: project brief for Claude Code

Read this file fully before every task. Build ONE step at a time from "Build order" below, then stop and wait for me to check it in the browser. Commit after each working step.

## What we are building

**Jam'iya** is a bank-run digital savings circle, built for the National Bank of Oman fintech hackathon (track: AI-Powered Personalized Banking).

A jam'iya is a rotating savings circle common across Oman and the Gulf: a group contributes a fixed amount each month and members take the whole pot in turn. Today it runs on WhatsApp, cash and trust. Defaults, no records, and no credit history for participants.

Jam'iya makes the bank the trusted holder of the pot, and it is open to anyone (no pre-made circles):
- Sign up (simulated, no real login). We tell the person up front that we check their credit score and verified monthly salary.
- Pick an amount: OMR 10, 20, 30, 50, 100 or 200 a month. Pick a period: 3, 6, 9 or 12 months (one member per month, so the period is also the circle size).
- A summary page before accepting: pot, deposit, first draw date, how matching, the draw, anonymity and the bridge fund work, every check that passed, and a consent box.
- Matching: once the app finds enough people who chose the same amount and period, the circle starts. Matched people are simulated and always pass the entry check.
- Anonymous: members see each other only by an alias (Omani landscape words), never a name.
- Deposit: 1.5 months of contribution, taken when the circle starts, held as a guarantee and as the bridge fund, refunded when the circle ends.
- Countdown to the draw. On draw day (the 28th) the bank collects from everyone, then a seeded randomizer picks one member who has not won yet. They receive the pot; everyone else is notified. Each draw has a code (its seed) so it can be re-run.
- Entry check: credit score + verified salary, and the 40% affordability cap.
- AI risk score per member, shown with its factors (no longer used for payout order: the draw is random).
- Smart nudges timed to each member's payday.
- Bridge cover: if a member is short on draw day, the bridge fund covers the gap so the circle never breaks, repaid on their payday with a 2% fee. This is bank revenue. Being short counts as one late payment.
- Bank wins: deposits, bridge fees, and behavioural data that builds a path to credit for thin-file customers (people with little or no credit history).
- Accent: hints of Omani Gold (`--color-maroon`, the token kept its name) for you, your seat, the countdown and the deposit. Red #FF5151 stays for risk and blocks only.

Pilot ask for the pitch: a small trial with one employer's staff (shared payday, verifiable salaries).

## Hard rules

1. **Everything is simulated.** Synthetic members, a simulated linked bank account, simulated credit bureau, no real payments, no real bank APIs, no real login. Show a small "Simulated demo data" label in the footer. Never claim real integrations in the UI.
2. **The demo must never break.** All logic is deterministic and runs locally. The LLM is optional polish: every LLM text (risk explanation, nudge message) must have a pre-written template fallback used instantly if the API call fails, is slow (over 4 seconds) or no key is set.
3. **Keep it simple.** No authentication, no real database, no Docker, no microservices. Do not add libraries unless needed. If a choice is unclear, pick the simplest option and tell me.
4. **No secrets in the browser.** API keys live in `.env.local` and are used only from server-side routes. Never commit `.env*`. Add them to `.gitignore`.
5. **Show the logic.** Every score and every block must show its reason in plain language (e.g. "Over your limit of OMR 160 a month (40% of your salary)").
7. **Plain words.** Members may have basic English. Short sentences, everyday words, one idea per line: "payout" not "pot", "payout day" not "draw", "nickname" not "alias", "we covered you" not "bridge cover". Keep the numbers; cut the explanation around them. Detail (like the risk table) goes behind a "How we worked it out" toggle.
6. Do not invent statistics or claim figures about Oman usage. No fake "X% of Omanis use jam'iyas" anywhere.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- State: in-memory store seeded from `lib/seed.ts`, persisted to `localStorage` so a page refresh keeps the demo state, with a "Reset demo" button
- Business logic in plain TypeScript in `lib/` (pure functions, easy to test)
- Charts: Recharts only if needed
- Optional LLM: Anthropic API via one server route `app/api/explain/route.ts`
- UI: follow `DESIGN.md`, the locked design system (palette Deep Emerald #123C32 / Jade #1D6651 / Omani Gold #C6A15B / Warm Ivory #F3EBDD / Charcoal #242B27, red #FF5151 for risk only; tokens in `app/tokens.css`, type, controls). It replaces any earlier colour guidance here. Red (#FF5151) is for risk and blocks only. Light theme, generous spacing, large readable numbers. Currency format: `OMR 50` (no decimals for whole amounts; fees keep their baisa, e.g. `OMR 0.6`)

## Data model (`lib/types.ts`)

The source of truth is `lib/types.ts`. In short:
- `Member`: id, `isYou`, name (only for you; matched members have `name: null`), monthlyIncome, paydayDay, creditScore (null = thin-file), history {onTime, late, missed}.
- `Circle`: id, contribution, months, memberIds (in match order), aliases (memberId -> alias), status `forming | active | complete`, startMonth (first draw), winners (index = draw number).
- `Contribution` (`paid | bridged`), `BridgeAdvance` (`active | repaid`, repayOn + repayMonth), `Deposit` (`held | refunded`), `Notification` (to you), `DemoEvent` (bank log).
- `DemoState`: clock {month, day} on a 30-day calendar, the arrays above, and `demo.shortNextDraw` (presenter switch).

Pot value = `contribution x months`.

## Business rules (`lib/rules.ts`, named constants at the top)

```ts
AMOUNT_OPTIONS = [10, 20, 30, 50, 100, 200]
PERIOD_OPTIONS = [3, 6, 9, 12]
AFFORDABILITY_CAP = 0.40     // monthly contribution must be <= 40% of monthly salary
MIN_CREDIT_SCORE = 500       // below this: cannot join
DEPOSIT_MONTHS = 1.5         // deposit = 1.5 x contribution
BRIDGE_FEE_RATE = 0.02       // 2% flat fee on bridge cover
DRAW_DAY = 28                // collection and draw day
```

**Entry check** (`checkEligibility(person, contribution, alreadyPaying)`) returns `{ allowed, reasons[] }`: credit below 500 blocked; thin-file not blocked ("Thin-file: assessed on verified salary"); the new monthly amount plus what the person already pays in their other running circles (`monthlyCommitment`) above 40% of salary is blocked with the exact numbers ("You already pay OMR 200 a month. Your limit is OMR 360…"; the number of months does not change it). Nothing else blocks. There is no wallet: Jam'iya is a service connected to the member's own bank account, which pays the deposit and the monthly amount and receives the payout. Each sign-up starts fresh (old demo cleared). "Short next payout" makes the account 60% short on draw day (`DEMO_SHORT_SHARE`).

**Risk score** (`riskScore(member, contribution, received)`), 0 to 100 with factors: credit (>=700 +0, 500-699 +15, <500 +30, thin-file +20); contribution/income above 10% +10, above 15% +20; each late +5, each missed +15 (cap 40); payday after draw day +10; already received the pot while other factors are above 30 +10. Bands 0-29 green, 30-59 amber, 60-100 red.

**Matching** (`lib/matching.ts`): `joinCircle` creates a forming circle with you; `addApplicant` adds one generated, eligible applicant with a unique alias; the circle starts when full (deposits taken, first draw scheduled, notification).

**Fast-forward** (`advanceToNextDraw` in `lib/simulate.ts`): fills any forming circle, then walks day by day to the next draw day: salaries on paydays, bridge repayments, then collect (or bridge cover), the seeded draw, notifications, and refunds when a circle completes. Deterministic.

## Demo script (must work in under 2 minutes)

1. Landing, Sign up as Faisal (score 560, payday 30th).
2. Join: OMR 50; pick 6 months. (To show the 40% block, sign up as Salim: OMR 200 is over his OMR 160 limit.)
3. Confirm, tick, Join. Nicknames fill the seats; the circle starts.
4. Fast-forward to payout: the reveal lands on who gets paid; Inbox gets a message.
5. Tick "Short next payout", Fast-forward: we cover him, the group still gets the full amount, risk 25 low to 30 medium.
6. Fast-forward again: the cover is repaid on payday; the Inbox says so.

## Screens

1. **Home** (`/`): always the welcome page (the logo goes here). **My circles** (`/circles`): your profile and circles
2. **Sign up** (`/signup`): the credit and salary disclosure, ready-made people, or your own figures
3. **Join** (`/join`): amount, period (with the eligibility reason per option), summary with consent
4. **Circle** (`/circles/[id]`): waiting room, countdown, ring, draw reveal, members (aliases), draws with codes, your position (deposit, risk, nudge, bridge cover)
5. **Inbox** (`/notifications`). The bank view (`/bank`) opens only from the Demo panel, for the pitch; members never see it.
6. **Demo controls** (floating): Fast-forward to draw, Short at next draw, Reset demo

## LLM usage (optional layer, template fallback required)

Server route `/api/explain` takes `{ member, circle, advance }` and returns:
- a 1-sentence plain-language explanation of the risk score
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

Steps 1 to 10 are done, and the app has since been generalized (open sign-up, amount and period, matching, random draw, deposit, gold accent, emerald and ivory palette).

After each step: tell me what changed, how to run it, and what to check in the browser. Then commit.

## Commits

Never add a "Co-Authored-By" line (or any Claude attribution) to commit messages. Commits are authored by Imaad only.
