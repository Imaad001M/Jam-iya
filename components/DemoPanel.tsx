"use client";

// Floating demo controls, on every screen: the simulated date, Fast-forward to
// the next draw, a presenter switch to make you short at the next draw, and Reset.
import { useEffect, useState } from "react";
import { dateLabel } from "@/lib/format";
import { nextDrawDate, nothingToRun } from "@/lib/simulate";
import { fastForward, getDemoState, resetDemo, setShortNextDraw, useDemo } from "@/lib/store";

export function DemoPanel() {
  const state = useDemo();
  const [status, setStatus] = useState("");

  // Clear the message after a moment; long enough to read aloud.
  useEffect(() => {
    if (!status) return;
    const t = window.setTimeout(() => setStatus(""), 6000);
    return () => window.clearTimeout(t);
  }, [status]);

  const idle = nothingToRun(state);
  const inCircle = state.circles.some((c) => c.status !== "complete" && c.memberIds.includes("you"));

  function onFastForward() {
    const before = getDemoState().events.length;
    fastForward();
    const after = getDemoState();
    const added = after.events.slice(before);
    // Lead with what needs attention (bridge cover), else the draw.
    const headline = added.find((e) => e.tone === "warn") ?? added.findLast((e) => e.text.startsWith("Draw")) ?? added[0];
    setStatus(`Now the ${dateLabel(after.clock)}. ${headline ? headline.text : ""}`);
  }

  return (
    <aside className="demo-panel" aria-label="Demo controls">
      <div className="flex flex-col">
        <span className="demo-panel-label text-sm text-muted">Simulated date</span>
        <span className="figure text-lg whitespace-nowrap">{dateLabel(state.clock)}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onFastForward}
          disabled={idle}
          title={idle ? "Join a circle first" : `Run the calendar to the ${dateLabel(nextDrawDate(state.clock))}`}
        >
          <span>
            Fast-forward<span className="hide-sm"> to draw</span>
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
              Short<span className="hide-sm"> at next draw</span>
            </span>
          </label>
        ) : null}
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            resetDemo();
            setStatus("Demo reset. Nobody is signed up and there are no circles.");
          }}
        >
          <span>
            Reset<span className="hide-sm"> demo</span>
          </span>
        </button>
      </div>
      <p className="demo-panel-status text-sm" role="status" aria-live="polite">
        {status}
      </p>
    </aside>
  );
}
