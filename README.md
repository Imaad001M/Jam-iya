# Jam'iya

A bank-run digital savings circle, built for the National Bank of Oman fintech hackathon (AI-Powered Personalized Banking).

Anyone can join: sign up, pick a monthly amount (OMR 10 to 200) and a period (3 to 12 months), read the summary and accept. The app matches you with people who chose the same amount and period; once the circle is full it starts. The bank takes a deposit of 1.5 months as a guarantee and bridge fund, collects on the 28th, and a randomizer picks one member who has not won yet to receive the pot. Everyone else is notified. Members only ever see each other's aliases.

Before anyone joins, the bank checks their credit score and verified salary (what you pay each month, across all your circles, can be at most 40% of your salary) and shows the reason for every block. If a member is short on draw day, the bridge fund covers the gap so the pot stays whole, repaid on their payday with a 2% fee.

Jam'iya is not a bank account: it connects to the member's own bank account, takes the deposit and the monthly payment from it, and sends the payout to it.

**Everything is simulated**: sign-up, matched members, the linked bank account, payroll and the credit bureau. No real accounts, payments or bank APIs.

## Run it

```bash
npm install
npm run build
npm start            # http://localhost:3000
npm test             # business rules, simulation and dashboard figures
```

The demo state lives in the browser (localStorage). **Reset demo** in the bottom-right panel clears it: nobody signed up, no circles.

### Optional: AI-written texts

The circle page explains your risk score, writes a payday nudge and answers questions in "Ask a question". Pre-written templates are always used first. The AI writes English only: in Arabic, the templates are shown, translated. To let Claude rewrite them, put a key in `.env.local` (git-ignored) and rebuild:

```bash
echo 'ANTHROPIC_API_KEY=your-key-here' > .env.local
```

The AI text is only shown if it arrives within 4 seconds and every number in it matches the facts it was given. Otherwise the template stays. Members never see which one was used; to check, inspect the `data-text-source` attribute on the "How we worked it out" box.

## The 2-minute demo

1. **Home**: the landing. **Sign up**: the page says we check 2 things, credit score and salary. Pick **Faisal Al Harthy** (score 560, paid on the 30th).
2. **Join**: the page marks **Best fit for you** (OMR 50 for Faisal: 5.6% of his salary, OMR 310 under his limit) and says why. Pick **OMR 50**, then **6 months**. Only the credit score and the 40% limit decide who can join. Each sign-up starts fresh (the old demo is cleared). To see the 40% limit, sign up as **Salim Al Balushi** (salary OMR 400) instead: OMR 200 says **Over your limit of OMR 160 a month (40% of your salary)**.
3. **Confirm**: what you pay, what you get, the deposit, the first payout date, and a short animation of how the circle runs. Tick both boxes (the monthly payment and the one-time deposit) and **Join**.
4. **Finding people**: nicknames fill the seats one by one. When all 6 are found the circle starts, the deposit is taken and the Inbox gets a message.
5. **Fast-forward to payout**: the countdown hits zero, names cycle and land on who gets paid, with a draw code.
6. Tick **Short next payout**, then **Fast-forward** again: Faisal is OMR 30 short, **We covered you** (fee OMR 0.6), and his risk goes from 25 (low) to 30 (medium), with every reason listed.
7. **Fast-forward** once more: the money is paid back on payday and the Inbox says so. Under **Your reminder**, open **See it as a message** for the reminder as a text message (with its length: 160 characters fit in one, 70 in Arabic) and on WhatsApp. It is a preview only; nothing is sent. Tap **When do I get paid?** under **Ask a question** for an answer built from this circle. **My circles** now shows **Your record**: paid in full, covered, paid back.
8. Under **Payouts**, tap a draw code (or **Check a payout**): the draw runs again from the code alone, step by step, and lands on the same person as the record.
9. Tap **عربي** in the top bar: every screen, message and answer switches to Arabic, right to left. Tap **English** to switch back. The choice is kept after a refresh and after Reset demo.
10. Tap **Bank view** in the demo panel: deposits held, cover fees earned, what is still to be paid back, circles at risk and why, and the people with no credit score building a record. Members never see this page.
11. **Employer pilot**: sign up as **Aisha Al Rawahi** (or fill **Where you work** on your own profile). Join shows **Only colleagues at Waha Trading, all paid on the 25th**; everyone matched works there and shares her payday. Waha Trading is made up.
12. Keep fast-forwarding until the last payout. The circle page turns into a **thank-you**: the ring lights up, what you paid and got, the deposit back, and "Good Things Go Around." in English and Arabic.

## Where things are

- `lib/rules.ts`: amount and period options, entry check, deposit, risk score and bridge cover, with the business rules as named constants
- `lib/matching.ts`: sign-up, joining, simulated matching (always eligible applicants) and aliases
- `lib/simulate.ts`: Fast-forward to the next draw: salaries, collection, bridge cover, the seeded random draw, notifications and refunds
- `lib/random.ts`: the seeded randomizer behind matching and every draw (deterministic, so the demo never surprises you)
- `lib/bank.ts`: the bank's figures and the reason for every at-risk flag (not shown in the app)
- `lib/record.ts`: your payment record across all circles (the path to credit), shown on My circles
- `lib/answers.ts`: the ready answers for "Ask a question" on the circle page
- `lib/bank.ts`: the bank's figures, shown on `/bank` (opened from the demo panel, for the pitch)
- `suggestAmount` in `lib/rules.ts`: the best-fit amount on Join: the largest amount that keeps everything you pay at 10% of salary or less
- `lib/messages.ts`, `components/MessagePreview.tsx`: the reminder as a text message and on WhatsApp, with the text-message length rules
- Employer pilot: `employer` on the profile and the circle; `makeApplicant` in `lib/matching.ts` matches colleagues on the same payday
- `lib/check.ts`: Check a payout (`/check`): re-runs a draw from its code
- `lib/i18n.ts`: the Arabic version. Every sentence is built in English, then matched to its Arabic. Anything without an Arabic line stays in English, so nothing breaks; `lib/i18n.test.ts` runs whole circles and fails on any English left over. `lib/lang.ts` keeps the chosen language
- `lib/explain.ts`, `app/api/explain/route.ts`: the optional AI layer and its guard rails (risk text, reminder, and answers to questions)
- `DESIGN.md`: the design system

## Before a real pilot: move the rules to the bank's server

In this demo everything runs in the browser and is saved in localStorage, so anyone can edit their own salary, circles or draws. That is fine for a demo and not for real money. For a pilot:

1. **Run the rules on the server.** `lib/rules.ts`, `lib/matching.ts` and `lib/simulate.ts` are plain functions with no browser code, so they can move to server routes as they are. The browser only sends requests ("join OMR 50 for 6 months", "I agree") and shows what the server returns. The server checks the entry rules again on every request, including the 40% limit across all circles.
2. **Keep the state in the bank's database**, not in the browser: members, circles, payments, deposits, covers and draws, with a log of every change.
3. **Use real data sources.** Sign-in through the bank's own login, salary from the member's account or employer payroll, the score from the credit bureau. Each one replaces a simulated piece in `lib/seed.ts`.
4. **Run the draw on the server.** Pick the seed on the server, save it before the draw, and show the draw code afterwards, so anyone can re-run the draw and get the same winner.
5. **Move money through the bank's payment system**: the deposit, the monthly collection on the 28th, the payout, the cover and its repayment.
6. **Protect the AI route.** Allow it only for signed-in members, and keep the rate limit in a shared store (it is in memory today, one per server).

The pilot with one employer's staff fits this well: one payday and salaries the employer can confirm.
