# Jam'iya

A bank-run digital savings circle, built for the National Bank of Oman fintech hackathon (AI-Powered Personalized Banking).

Anyone can join: sign up, pick a monthly amount (OMR 10 to 200) and a period (3 to 12 months), read the summary and accept. The app matches you with people who chose the same amount and period; once the circle is full it starts. The bank takes a deposit of 1.5 months as a guarantee and bridge fund, collects on the 28th, and a randomizer picks one member who has not won yet to receive the pot. Everyone else is notified. Members only ever see each other's aliases.

Before anyone joins, the bank checks their credit score and verified salary (a 40% affordability cap) and shows the reason for every block. If a member is short on draw day, the bridge fund covers the gap so the pot stays whole, repaid on their payday with a 2% fee.

**Everything is simulated**: sign-up, matched members, the wallet, payroll and the credit bureau. No real accounts, payments or bank APIs.

## Run it

```bash
npm install
npm run build
npm start            # http://localhost:3000
npm test             # business rules, simulation and dashboard figures
```

The demo state lives in the browser (localStorage). **Reset demo** in the bottom-right panel clears it: nobody signed up, no circles.

### Optional: AI-written texts

The circle page explains your risk score and writes a payday nudge. Pre-written templates are always used first. To let Claude rewrite them, put a key in `.env.local` (git-ignored) and rebuild:

```bash
echo 'ANTHROPIC_API_KEY=your-key-here' > .env.local
```

The AI text is only shown if it arrives within 4 seconds and every number in it matches the facts it was given. Otherwise the template stays, and the page says why.

## The 2-minute demo

1. **Home**: the landing. **Sign up**: the page says up front that we check credit score and salary. Pick **Faisal Al Harthy** (score 560, salary lands on the 30th).
2. **Join**: pick **OMR 50.000**. On the period step, 9 and 12 months are **blocked by the 40% cap**, with the numbers. Pick **6 months**.
3. **Summary**: pot, OMR 75.000 deposit, first draw date, how matching, the draw, anonymity and the bridge fund work, and every check that passed. Tick the box and **Accept and find members**.
4. **Waiting room**: aliases fill the seats one by one. When the sixth arrives the circle starts, the deposit is taken and the Inbox gets a message.
5. **Fast-forward to draw**: the countdown hits zero, names cycle and land on the winner, with a draw code anyone can re-run.
6. Tick **Short at next draw**, then **Fast-forward** again: Faisal is OMR 30.000 short, the bridge fund covers it (fee OMR 0.600), the pot stays whole, and his risk goes from 25 green to 30 amber with the reason.
7. **Bank**: deposits held, 1 circle at risk with its reason, OMR 0.600 revenue. **Fast-forward** once more: repaid on payday, circles at risk back to 0.

## Where things are

- `lib/rules.ts`: amount and period options, entry check, deposit, risk score and bridge cover, with the business rules as named constants
- `lib/matching.ts`: sign-up, joining, simulated matching (always eligible applicants) and aliases
- `lib/simulate.ts`: Fast-forward to the next draw: salaries, collection, bridge cover, the seeded random draw, notifications and refunds
- `lib/random.ts`: the seeded randomizer behind matching and every draw (deterministic, so the demo never surprises you)
- `lib/bank.ts`: dashboard figures and the reason for every at-risk flag
- `lib/explain.ts`, `app/api/explain/route.ts`: the optional AI layer and its guard rails
- `DESIGN.md`: the design system
