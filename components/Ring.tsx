// The ring: Jam'iya's mark and a circle at a glance.
// One seat per member, clockwise from 12 o'clock in the order they were matched.
//   empty  = not matched yet (dashed)
//   open   = matched, has not won yet
//   won    = has received the pot (accent)
//   latest = won the most recent draw (ink)
// `you` marks your own seat in maroon, whatever its state.
export type SeatState = "empty" | "open" | "won" | "latest";
export type Seat = { state: SeatState; you?: boolean };

const LOGO: Seat[] = [
  { state: "latest", you: true },
  { state: "open" },
  { state: "open" },
  { state: "open" },
  { state: "open" },
  { state: "open" },
];

type RingProps = {
  seats?: Seat[];
  size?: number;
  label?: string;
  className?: string;
};

export function Ring({ seats = LOGO, size = 28, label, className }: RingProps) {
  const r = 9; // radius the seats sit on, in a 28 x 28 box
  const seat = seats.length > 9 ? 1.8 : seats.length > 6 ? 2.3 : 3;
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
      {seats.map((s, i) => {
        const a = (i / seats.length) * Math.PI * 2 - Math.PI / 2;
        return (
          <circle
            key={i}
            className="ring-seat"
            data-state={s.state}
            data-you={s.you || undefined}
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
export function SeatKey({ state, you }: Seat) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle className="ring-seat" data-state={state} data-you={you || undefined} cx="6" cy="6" r="4.5" strokeWidth="1.5" />
    </svg>
  );
}
