"use client";

// Floating demo controls, on every screen, marked with a gold "Demo" badge: the simulated date, Fast-forward to
// the next draw, a presenter switch to make you short at the next draw, the bank's view (for the pitch), and Reset.
import Link from "next/link";
import { useEffect, useState } from "react";
import { dateLabel } from "@/lib/format";
import { useT } from "@/lib/lang";
import { nextDrawDate, nothingToRun } from "@/lib/simulate";
import { fastForward, getDemoState, resetDemo, setShortNextDraw, useDemo } from "@/lib/store";

export function DemoPanel() {
  const state = useDemo();
  const [status, setStatus] = useState("");
  const { t } = useT();

  // Clear the message after a moment; long enough to read aloud.
  useEffect(() => {
    if (!status) return;
    const t = window.setTimeout(() => setStatus(""), 6000);
    return () => window.clearTimeout(t);
  }, [status]);

  const idle = nothingToRun(state);
  const inCircle = state.circles.some((c) => c.status !== "complete" && c.memberIds.includes("you"));

  function onFastForward() {
    const before = getDemoState().notifications.length;
    fastForward();
    const after = getDemoState();
    const added = after.notifications.slice(before);
    // The user's own newest message; money we covered comes first.
    const headline = added.find((n) => n.tone === "warn") ?? added.at(-1);
    setStatus(`${t("Now the {@d}.", { d: dateLabel(after.clock) })} ${headline ? t(headline.text) : ""}`);
  }

  return (
    <aside className="demo-panel" aria-label={t("Demo controls")}>
      <span className="demo-badge" aria-hidden="true">{t("Demo")}</span>
      <div className="flex flex-col">
        <span className="demo-panel-label text-sm text-muted">{t("Simulated date")}</span>
        <span className="figure text-lg whitespace-nowrap">{t(dateLabel(state.clock))}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onFastForward}
          disabled={idle}
          title={idle ? t("Join a circle first") : t("Jump to the {@d}", { d: dateLabel(nextDrawDate(state.clock)) })}
        >
          <span>
            {t("Fast-forward")}<span className="hide-sm"> {t("to payout")}</span>
          </span>
        </button>
        {inCircle ? (
          <label className="demo-switch text-sm">
            <input
              type="checkbox"
              checked={state.demo.shortNextDraw}
              onChange={(e) => setShortNextDraw(e.target.checked)}
            />
            <span>
              {t("Short")}<span className="hide-sm"> {t("next payout")}</span>
            </span>
          </label>
        ) : null}
        <Link href="/bank" className="btn btn-quiet">
          <span>
            {t("Bank")}<span className="hide-sm"> {t("view")}</span>
          </span>
        </Link>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            resetDemo();
            setStatus(t("Demo reset."));
          }}
        >
          <span>
            {t("Reset")}<span className="hide-sm"> {t("demo")}</span>
          </span>
        </button>
      </div>
      <p className="demo-panel-status text-sm" role="status" aria-live="polite">
        {status}
      </p>
    </aside>
  );
}
