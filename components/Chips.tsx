"use client";

// Chips. Every chip carries a word, never colour alone.
import { useT } from "@/lib/lang";
import type { Risk, RiskBand } from "@/lib/types";

const bandText: Record<RiskBand, string> = { green: "Low", amber: "Medium", red: "High" };

export function RiskChip({ risk, bandOnly = false }: { risk: Risk; bandOnly?: boolean }) {
  const { t } = useT();
  return (
    <span className="chip" data-tone={`risk-${risk.band}`}>
      {bandOnly ? null : <span className="num">{risk.score}</span>} {t(bandText[risk.band])}
    </span>
  );
}

const statusText = { forming: "Finding people", active: "Running", complete: "Finished" } as const;

export function CircleStatusChip({ status }: { status: keyof typeof statusText }) {
  const { t } = useT();
  return (
    <span className="chip" data-tone={`circle-${status}`}>
      {t(statusText[status])}
    </span>
  );
}

/** Your own row or seat: the maroon hint. */
export function YouTag() {
  const { t } = useT();
  return <span className="you-tag">{t("You")}</span>;
}
