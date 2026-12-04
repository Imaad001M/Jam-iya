// Money and label formatting shared by rules and screens.

/** Round to baisa (3 decimals). */
export function roundOMR(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** OMR 1,200 for whole amounts; fees keep their baisa: OMR 0.6 */
export function formatOMR(value: number): string {
  return `OMR ${roundOMR(value).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  })}`;
}

/** Salaries, without baisa: OMR 1,400 */
export function formatSalary(value: number): string {
  return `OMR ${Math.round(value).toLocaleString("en-US")}`;
}

/** 0.125 -> "12.5%" */
export function formatPercent(ratio: number): string {
  const pct = Math.round(ratio * 1000) / 10;
  return `${pct}%`;
}

/** Simulated month index 0 -> "Month 1" */
export function monthLabel(index: number): string {
  return `Month ${index + 1}`;
}

/** 1 -> "1st", 22 -> "22nd", 28 -> "28th" */
export function ordinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  const suffix = ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th";
  return `${day}${suffix}`;
}

/** { month: 0, day: 18 } -> "18th of Month 1" */
export function dateLabel(date: { month: number; day: number }): string {
  return `${ordinalDay(date.day)} of ${monthLabel(date.month)}`;
}

/** A circle has no name of its own: it is its amount and period. */
export function circleTitle(circle: { contribution: number; months: number }): string {
  return `${formatOMR(circle.contribution)} a month for ${circle.months} months`;
}
