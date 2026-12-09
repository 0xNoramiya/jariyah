import { moonOf } from "@/lib/ramadan";

/**
 * The moon on a night of the Hijri month, drawn from the night's number: a
 * thin crescent as the month begins, full at its middle, thin again at its end.
 * Decoration that also tells the time.
 */
export default function Moon({ className = "", night, size = 56 }: { className?: string; night: number; size?: number }) {
  const { lit, waxing } = moonOf(night);
  // A one-day-old crescent is too thin to draw at this size, so the sliver is given a little body.
  const shown = Math.min(Math.max(lit, 0.075), 1);
  const r = 20;
  const terminator = r * Math.abs(1 - 2 * shown);
  // The lit limb, then back along the terminator: an ellipse that bows toward the limb for a crescent and away for a gibbous moon.
  const path = `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${terminator.toFixed(2)} ${r} 0 0 ${shown < 0.5 ? 0 : 1} 0 ${-r}Z`;

  return (
    <svg aria-hidden className={`select-none ${className}`} height={size} viewBox="-24 -24 48 48" width={size}>
      <circle fill="rgb(241 233 214 / 0.06)" r={r} stroke="rgb(241 233 214 / 0.2)" strokeWidth="0.5" />
      <path
        d={path}
        fill="#F4E8C6"
        style={{ filter: "drop-shadow(0 0 3px rgb(244 232 198 / 0.55))" }}
        transform={waxing ? undefined : "scale(-1 1)"}
      />
    </svg>
  );
}
