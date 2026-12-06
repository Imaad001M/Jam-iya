"use client";

// The bank's view (/bank), for the pitch: what the bank holds, earns and
// watches. Opened from the demo panel; members never see it. Every figure
// comes from lib/bank.ts, worked out from the same demo state.
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { bankSummary } from "@/lib/bank";
import { circleTitle, formatOMR, formatPercent } from "@/lib/format";
import { useT } from "@/lib/lang";
import { YOU_ID } from "@/lib/matching";
import { BRIDGE_FEE_RATE } from "@/lib/rules";
import { useDemo, useHydrated } from "@/lib/store";

export function BankView() {
  const state = useDemo();
  const hydrated = useHydrated();
  const { t } = useT();
  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label={t("Loading")} />;

  const b = bankSummary(state);
  const atRisk = b.health.filter((h) => h.atRisk);
  const money = (n: number) => t(formatOMR(n));

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-2">
        <span className="demo-tag">{t("For the pitch")}</span>
        <h1>{t("The bank's view")}</h1>
        <p className="text-muted">{t("Members never see this page. Every figure comes from the demo on this device.")}</p>
      </header>

      <section className="flex flex-col gap-6" aria-labelledby="money-heading">
        <h2 id="money-heading">{t("Money")}</h2>
        <dl className="facts">
          <div>
            <dt>{t("Deposits held")}</dt>
            <dd className="figure text-xl text-maroon">{money(b.depositsHeld)}</dd>
          </div>
          <div>
            <dt>{t("Cover fees earned")}</dt>
            <dd className="figure text-xl">{money(b.advanceRevenue)}</dd>
            <dd className="text-sm text-muted">{t("{p} of {$a} covered", { p: formatPercent(BRIDGE_FEE_RATE), a: formatOMR(b.advanced) })}</dd>
          </div>
          <div>
            <dt>{t("Still to be paid back")}</dt>
            <dd className="figure text-xl">{money(b.outstanding)}</dd>
          </div>
          <div>
            <dt>{t("Collected")}</dt>
            <dd className="figure text-xl">{money(b.collected)}</dd>
          </div>
          <div>
            <dt>{t("Paid out")}</dt>
            <dd className="figure text-xl">{money(b.paidOut)}</dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-6" aria-labelledby="circles-heading">
        <h2 id="circles-heading">{t("Circles")}</h2>
        <dl className="facts">
          <div>
            <dt>{t("Running")}</dt>
            <dd className="figure text-xl">{b.activeCircles}</dd>
          </div>
          <div>
            <dt>{t("Finding people")}</dt>
            <dd className="figure text-xl">{b.formingCircles}</dd>
          </div>
          <div>
            <dt>{t("People in running circles")}</dt>
            <dd className="figure text-xl">{b.membersInCircles}</dd>
          </div>
          <div>
            <dt>{t("Circles at risk")}</dt>
            <dd className="figure text-xl">{b.circlesAtRisk}</dd>
          </div>
        </dl>
        {atRisk.length === 0 ? (
          <p className="text-muted">{t("No circle is at risk right now.")}</p>
        ) : (
          <ul className="bank-risk">
            {atRisk.map((h) => (
              <li key={h.circle.id}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="chip" data-tone="risk-red">{t("At risk")}</span>
                  <Link href={`/circles/${h.circle.id}`} className="row-link font-medium">{t(circleTitle(h.circle))}</Link>
                </div>
                <ul className="text-sm text-muted">
                  {h.reasons.map((r) => (
                    <li key={r}>{t(r)}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="thin-heading">
        <div className="flex flex-col gap-1">
          <h2 id="thin-heading">{t("Building a credit record")}</h2>
          <p className="text-sm text-muted">{t("People with no credit score, and how they pay")}</p>
        </div>
        {b.thinFile.length === 0 ? (
          <EmptyState title="Nobody without a credit score yet" body="Sign up as Priya or Khalid to see one." />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t("Nickname")}</th>
                <th scope="col" className="hide-sm">{t("Circle")}</th>
                <th scope="col" className="text-end">{t("Paid in full")}</th>
                <th scope="col" className="text-end">{t("We covered")}</th>
              </tr>
            </thead>
            <tbody>
              {b.thinFile.map((f) => (
                <tr key={`${f.circle.id}:${f.member.id}`} data-highlight={f.member.id === YOU_ID || undefined}>
                  <td>
                    {t(f.alias)}
                    {f.member.id === YOU_ID ? <> <span className="you-tag">{t("You")}</span></> : null}
                  </td>
                  <td className="hide-sm text-sm text-muted">{t(circleTitle(f.circle))}</td>
                  <td className="num text-end">{f.onTime}</td>
                  <td className="num text-end">{f.bridged}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="earn-heading">
        <h2 id="earn-heading">{t("How the bank gains")}</h2>
        <ul className="reasons">
          <li>{t("Deposits: the bank holds them for as long as each circle runs.")}</li>
          <li>{t("Cover fees: {p} of every amount we cover, paid back on payday.", { p: formatPercent(BRIDGE_FEE_RATE) })}</li>
          <li>{t("Payment records: people with no credit score build one, and the bank can offer them more.")}</li>
        </ul>
        <div>
          <Link href="/circles" className="row-link text-sm">{t("Back to the app")}</Link>
        </div>
      </section>
    </div>
  );
}
