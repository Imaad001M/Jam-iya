# Jam'iya

A bank-run digital savings circle, built for the National Bank of Oman fintech hackathon (AI-Powered Personalized Banking).

The bank holds the pot in escrow, checks every member on entry (credit score, verified salary, a 40% affordability cap), scores risk per member, suggests a safer payout order, and offers a short bridge advance when a member is short, so the circle never breaks.

**Everything is simulated**: synthetic members, a mock wallet and a simulated credit bureau. No real accounts, payments or bank APIs.

## Run it

```bash
npm install
npm run build
npm start            # http://localhost:3000
npm test             # business rules, simulation and dashboard figures
```

The demo state lives in the browser (localStorage). **Reset demo** in the bottom-right panel restores the seed.

### Optional: AI-written texts

The member page explains each risk score and writes a payday nudge. Pre-written templates are always used first. To let Claude rewrite them, put a key in `.env.local` (git-ignored) and rebuild:

```bash
echo 'ANTHROPIC_API_KEY=your-key-here' > .env.local
```

The AI text is only shown if it arrives within 4 seconds and every number in it matches the facts it was given. Otherwise the template stays, and the page says why.

## The 2-minute demo

1. **Dashboard**: OMR 1,100.000 held in escrow, 2 circles, 0 at risk.
2. **Join**: pick *Ruwi Clinic Circle* and *Hamed Al Siyabi*. Blocked by the 40% cap, with the numbers.
   Direct link: `/join?circle=circle-b&member=hamed`
3. **Circles → Muscat Office Circle**: the timeline, Month 1 paid by everyone.
4. **Fast-forward month** once: Faisal pays late, his risk goes from 55 amber to 60 red. Click it twice more to reach Month 5.
5. Click **Faisal Al Harthy**: risk factors in plain language and a **bridge advance** of OMR 30.000 (fee OMR 0.600).
6. **Accept advance**, then **Apply suggested order**: the pot stays whole and Faisal moves after Joseph.
7. **Dashboard**: advance revenue OMR 0.600, circles at risk back to 0 of 2.

## Where things are

- `lib/rules.ts`: entry check, risk score, suggested order and bridge offer, with the business rules as named constants
- `lib/simulate.ts`: Fast-forward, and the scripted late payment and shortfall
- `lib/bank.ts`: dashboard figures and the reason for every at-risk flag
- `lib/explain.ts`, `app/api/explain/route.ts`: the optional AI layer and its guard rails
- `DESIGN.md`: the design system
