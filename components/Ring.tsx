// The ring: Jam'iya's mark and the circle's payout progress.
// Seats run clockwise from 12 o'clock in payout order.
//   received  = already paid out (accent)
//   recipient = receives this month (ink)
//   risk      = still waiting and in the red band (alert)
//   open      = still waiting
export type SeatState = "open" | "received" | "recipient" | "risk";

type RingProps = {
  seats?: SeatState[];
  size?: number;
  label?: string;
  className?: string;
};

export function Ring({
  seats = ["recipient", "open", "open", "open", "open", "open"],
  size = 28,
  label,
  className,
}: RingProps) {
  const r = 9; // radius the seats sit on, in a 28 x 28 box
  const seat = seats.length > 8 ? 2 : seats.length > 6 ? 2.5 : 3;
  const stroke = size > 40 ? 1.5 : 1.5 * (28 / size); // keep a 1.5px line at any size
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ flexShrink: 0 }}
    >
      {seats.map((state, i) => {
        const a = (i / seats.length) * Math.PI * 2 - Math.PI / 2;
        return (
          <circle
            key={i}
            className="ring-seat"
            data-state={state}
            cx={14 + r * Math.cos(a)}
            cy={14 + r * Math.sin(a)}
            r={seat}
            strokeWidth={stroke}
            vectorEffect={size > 40 ? "non-scaling-stroke" : undefined}
          />
        );
      })}
    </svg>
  );
}

/** A single seat, for legends. */
export function SeatKey({ state }: { state: SeatState }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle className="ring-seat" data-state={state} cx="6" cy="6" r="4.5" strokeWidth="1.5" />
    </svg>
  );
}
