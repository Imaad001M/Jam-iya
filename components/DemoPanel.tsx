"use client";

// Floating demo controls, on every screen. Step 6 adds Fast-forward here.
import { useEffect, useState } from "react";
import { monthLabel } from "@/lib/format";
import { getDemoState, resetDemo, useDemo } from "@/lib/store";

export function DemoPanel() {
  const { circles } = useDemo();
  const [status, setStatus] = useState("");

  // Clear the "Demo reset" message after a moment.
  useEffect(() => {
    if (!status) return;
    const t = window.setTimeout(() => setStatus(""), 2400);
    return () => window.clearTimeout(t);
  }, [status]);

  // The simulated clock is shared: every circle advances together.
  const month = circles[0]?.currentMonth ?? 0;

  return (
    <aside className="demo-panel" aria-label="Demo controls">
      <div className="flex flex-col">
        <span className="text-sm text-muted">Simulated clock</span>
        <span className="figure text-lg">{monthLabel(month)}</span>
      </div>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => {
          resetDemo();
          setStatus(`Demo reset to ${monthLabel(getDemoState().circles[0]?.currentMonth ?? 0)}`);
        }}
      >
        Reset demo
      </button>
      <p className="demo-panel-status text-sm text-muted" role="status" aria-live="polite">
        {status}
      </p>
    </aside>
  );
}
