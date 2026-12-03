// The six-seat ring: Jam'iya's mark and, later, the circle's live state.
// Each seat is one member; the filled seat is this month's recipient.
type SeatState = "open" | "paid" | "recipient" | "risk";

type RingProps = {
  seats?: SeatState[];
  size?: number;
  label?: string;
};

export function Ring({
  seats = ["recipient", "open", "open", "open", "open", "open"],
  size = 28,
  label,
}: RingProps) {
  const r = 9; // radius the seats sit on
  const seat = seats.length > 8 ? 2 : 3; // seat radius
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ flexShrink: 0 }}
    >
      {seats.map((state, i) => {
        // Start at 12 o'clock and go clockwise, like the payout order.
        const a = (i / seats.length) * Math.PI * 2 - Math.PI / 2;
        return (
          <circle
            key={i}
            className="ring-seat"
            data-state={state}
            cx={14 + r * Math.cos(a)}
            cy={14 + r * Math.sin(a)}
            r={seat}
            strokeWidth={1.5}
          />
        );
      })}
    </svg>
  );
}
