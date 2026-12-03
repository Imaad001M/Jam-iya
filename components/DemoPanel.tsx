"use client";

// Floating demo controls, on every screen: the simulated clock, Fast-forward and Reset.
import { useEffect, useState } from "react";
import { monthLabel } from "@/lib/format";
import { allComplete, demoMonth } from "@/lib/simulate";
import { fastForward, getDemoState, resetDemo, useDemo } from "@/lib/store";

export function DemoPanel() {
  const state = useDemo();
  const [status, setStatus] = useState("");

  // Clear the message after a moment; long enough to read aloud.
  useEffect(() => {
    if (!status) return;
    const t = window.setTimeout(() => setStatus(""), 6000);
    return () => window.clearTimeout(t);
  }, [status]);

  const month = demoMonth(state);
  const done = allComplete(state);

  function onFastForward() {
    const before = getDemoState().events.length;
    fastForward();
    const after = getDemoState();
    const added = after.events.slice(before);
    // Lead with what needs attention: a late payment or an offer, else a payout.
    const headline = added.find((e) => e.tone === "warn") ?? added[0];
    setStatus(`Now ${monthLabel(demoMonth(after))}. ${headline ? headline.text : "All contributions collected."}`);
  }

  return (
    <aside className="demo-panel" aria-label="Demo controls">
      <div className="flex flex-col">
        <span className="demo-panel-label text-sm text-muted">Simulated clock</span>
        <span className="figure text-lg">{monthLabel(month)}</span>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className="btn btn-secondary" onClick={onFastForward} disabled={done}>
          {done ? (
            "All circles complete"
          ) : (
            <span>
              Fast-forward<span className="hide-sm"> month</span>
            </span>
          )}
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            resetDemo();
            setStatus(`Demo reset to ${monthLabel(demoMonth(getDemoState()))}.`);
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
