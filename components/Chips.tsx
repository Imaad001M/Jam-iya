// Status and risk chips. Every chip carries a word, never colour alone.
import type { CellStatus } from "@/lib/circle";
import { ordinalDay } from "@/lib/format";
import type { Risk, RiskBand } from "@/lib/types";

const statusText: Record<Exclude<CellStatus, "pending" | "upcoming">, string> = {
  paid: "Paid",
  late: "Paid late",
  missed: "Missed",
  bridged: "Bridged",
};

export function StatusChip({ status, dueDay }: { status: CellStatus; dueDay: number }) {
  if (status === "upcoming") {
    return (
      <span className="text-muted" aria-label="Not due yet">
        &ndash;
      </span>
    );
  }
  const text = status === "pending" ? `Due ${ordinalDay(dueDay)}` : statusText[status];
  return (
    <span className="chip" data-tone={status}>
      {text}
    </span>
  );
}

const bandText: Record<RiskBand, string> = { green: "Green", amber: "Amber", red: "Red" };

export function RiskChip({ risk, bandOnly = false }: { risk: Risk; bandOnly?: boolean }) {
  return (
    <span className="chip" data-tone={`risk-${risk.band}`}>
      {bandOnly ? null : <span className="num">{risk.score}</span>} {bandText[risk.band]}
    </span>
  );
}
