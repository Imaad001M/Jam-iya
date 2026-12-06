// The Jam'iya mark (app/icon.svg) as a component for generated images: a
// Deep Emerald tile with six seats in a ring, the first in Omani Gold.
// Literal colours here on purpose: generated PNGs cannot read CSS tokens.
export const BRAND = {
  emerald: "#123C32",
  jade: "#1D6651",
  gold: "#C6A15B",
  ivory: "#F3EBDD",
  charcoal: "#242B27",
};

const SEATS: [number, number][] = [
  [16, 7.5],
  [23.36, 11.75],
  [23.36, 20.25],
  [16, 24.5],
  [8.64, 20.25],
  [8.64, 11.75],
];

export function Mark({ size, rounded = true }: { size: number; rounded?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx={rounded ? 7 : 0} fill={BRAND.emerald} />
      {SEATS.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="3.2" fill={i === 0 ? BRAND.gold : BRAND.ivory} />
      ))}
    </svg>
  );
}
