"use client";

// Check a payout (/check): type a draw code and the draw runs again from that
// code alone, step by step, landing on the same person as the payout record.
// A code in the URL (?code=…, from the Payouts table) is checked at once.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { YouTag } from "@/components/Chips";
import { EmptyState } from "@/components/EmptyState";
import { allDraws, checkDraw, CODE_PATTERN, normalizeCode } from "@/lib/check";
import { circleTitle, dateLabel } from "@/lib/format";
import { useT } from "@/lib/lang";
import { YOU_ID } from "@/lib/matching";
import { useDemo, useHydrated } from "@/lib/store";

const EXAMPLE = "3A9F01C2";

export function CheckPayout() {
  const state = useDemo();
  const hydrated = useHydrated();
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useT();
  const fromUrl = params.get("code") ?? "";
  const [draft, setDraft] = useState(fromUrl);
  const [tried, setTried] = useState(false);
  // A new code in the URL (a link from the Payouts table) fills the box too.
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  if (fromUrl !== seenUrl) {
    setSeenUrl(fromUrl);
    setDraft(fromUrl);
  }
  // The code being shown comes from the URL, so Back and links both work.
  const code = normalizeCode(fromUrl);

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label={t("Loading")} />;

  const draws = allDraws(state);
  const result = code ? checkDraw(state, code) : null;
  const error = !code
    ? tried
      ? t("Draw codes are 8 letters and numbers, like {x}.", { x: EXAMPLE })
      : ""
    : !CODE_PATTERN.test(code)
      ? t("Draw codes are 8 letters and numbers, like {x}.", { x: EXAMPLE })
      : result
        ? ""
        : t("No payout has this code yet.");

  function check(raw: string) {
    setTried(true);
    const next = normalizeCode(raw);
    setDraft(next);
    router.replace(next ? `/check?code=${encodeURIComponent(next)}` : "/check", { scroll: false });
  }

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-6" aria-labelledby="check-heading">
        <div className="flex flex-col gap-2">
          <h1 id="check-heading">{t("Check a payout")}</h1>
          <p className="lead text-muted">
            {t("Every payout has a code. Type one in and we pick again with it. The same code always picks the same person.")}
          </p>
        </div>

        <form
          className="ask-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            check(draft);
          }}
        >
          <label htmlFor="check-code" className="visually-hidden">{t("Draw code")}</label>
          <input
            id="check-code"
            className="input num"
            value={draft}
            maxLength={12}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("For example {x}", { x: EXAMPLE })}
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            aria-invalid={!!error}
            aria-describedby="check-code-help"
          />
          <button type="submit" className="btn btn-primary">{t("Check")}</button>
        </form>
        <p id="check-code-help" className="help -mt-4" data-error={!!error || undefined} role={error ? "alert" : undefined}>
          {error}
        </p>
      </section>

      {result ? (
        <section className="panel flex flex-col gap-6" aria-labelledby="result-heading" aria-live="polite">
          <div className="flex flex-col gap-1">
            <h2 id="result-heading">{t("Payout {#a} of {#b}", { a: result.index + 1, b: result.circle.months })}</h2>
            <p className="text-sm text-muted">
              {t(circleTitle(result.circle))}. {t("On the {@d}.", { d: dateLabel(result.date) })}{" "}
              <span className="num" dir="ltr">{result.code}</span>
            </p>
          </div>

          <ol className="check-steps">
            <li>
              <p>{t("{#n} people were waiting, in the order they joined:", { n: result.pool.length })}</p>
              <ol className="seat-list">
                {result.pool.map((id, i) => (
                  <li key={id} data-you={id === YOU_ID || undefined} data-picked={i === result.pick || undefined}>
                    <span className="num check-pos">{i + 1}</span>
                    <Avatar alias={result.circle.aliases[id]} state={i === result.pick ? "latest" : "open"} you={id === YOU_ID} />
                    <span className="font-medium">{t(result.circle.aliases[id])}</span>
                    {id === YOU_ID ? <YouTag /> : null}
                    {i === result.pick ? <span className="ms-auto text-sm font-medium">{t("Picked")}</span> : null}
                  </li>
                ))}
              </ol>
            </li>
            <li>
              <p>{t("The code gives the number {#r}.", { r: result.roll.toFixed(4) })}</p>
            </li>
            <li>
              <p>
                {t("{#r} × {#n} = {#x}, so person number {#k} gets paid.", {
                  r: result.roll.toFixed(4),
                  n: result.pool.length,
                  x: (result.roll * result.pool.length).toFixed(2),
                  k: result.pick + 1,
                })}
              </p>
            </li>
            <li>
              <p className="font-medium">{t("That is {x}.", { x: result.circle.aliases[result.winnerId] })}</p>
            </li>
          </ol>

          <p className="check-verdict" data-match={result.matches}>
            {result.matches
              ? t("Same as the payout record.")
              : t("This does not match the payout record ({x}).", { x: result.circle.aliases[result.recordedId] })}
          </p>
          <p className="text-sm text-muted">{t("Only the code and this list are used. Nothing else.")}</p>
        </section>
      ) : null}

      <section className="flex flex-col gap-4" aria-labelledby="codes-heading">
        <div className="flex flex-col gap-1">
          <h2 id="codes-heading">{t("Payouts so far")}</h2>
          {draws.length > 0 ? <p className="text-sm text-muted">{t("Tap a code to check it")}</p> : null}
        </div>
        {draws.length === 0 ? (
          <EmptyState title="No payouts yet" body="Use Fast-forward to make the first payout." />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t("Draw code")}</th>
                <th scope="col">{t("Payouts")}</th>
                <th scope="col" className="hide-sm">{t("Paid to")}</th>
              </tr>
            </thead>
            <tbody>
              {draws.map((d) => (
                <tr key={d.code} data-highlight={d.code === result?.code || undefined}>
                  <td className="num">
                    <button type="button" className="code-link" dir="ltr" onClick={() => check(d.code)} aria-label={`${t("Check")} ${d.code}`}>
                      {d.code}
                    </button>
                  </td>
                  <td>
                    {t("Payout {#a} of {#b}", { a: d.index + 1, b: d.circle.months })}
                    <span className="block text-sm text-muted">{t(circleTitle(d.circle))}</span>
                  </td>
                  <td className="hide-sm">{t(d.circle.aliases[d.circle.winners[d.index]])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div>
          <Link href="/circles" className="row-link text-sm">{t("My circles")}</Link>
        </div>
      </section>
    </div>
  );
}
