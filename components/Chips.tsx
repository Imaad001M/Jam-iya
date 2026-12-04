// Chips. Every chip carries a word, never colour alone.
import type { Risk, RiskBand } from "@/lib/types";

const bandText: Record<RiskBand, string> = { green: "Green", amber: "Amber", red: "Red" };

export function RiskChip({ risk, bandOnly = false }: { risk: Risk; bandOnly?: boolean }) {
  return (
    <span className="chip" data-tone={`risk-${risk.band}`}>
      {bandOnly ? null : <span className="num">{risk.score}</span>} {bandText[risk.band]}
    </span>
  );
}

const statusText = { forming: "Matching", active: "Running", complete: "Complete" } as const;

export function CircleStatusChip({ status }: { status: keyof typeof statusText }) {
  return (
    <span className="chip" data-tone={`circle-${status}`}>
      {statusText[status]}
    </span>
  );
}

/** Your own row or seat: the maroon hint. */
export function YouTag() {
  return <span className="you-tag">You</span>;
}
