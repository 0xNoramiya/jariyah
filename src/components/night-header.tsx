import Moon from "@/components/moon";
import { Lantern } from "@/components/ornament";

/**
 * The head of a memorial page during a Ramadan khatam: a night sky with the
 * moon as it stands tonight, two lanterns, and the night's number above the
 * name. The rest of the page stays on paper.
 */
export default function NightHeader({
  children,
  label,
  moonNight,
  nav,
  note,
}: {
  /** The name and the lines under it. */
  children: React.ReactNode;
  /** "Night 12 of Ramadan 1448". */
  label: string;
  /** The night of the Hijri month, which sets the moon's phase. */
  moonNight: number;
  nav: React.ReactNode;
  /** A second, quieter line under the label. */
  note?: string | null;
}) {
  return (
    <div className="night relative -mx-5 -mt-5 overflow-hidden rounded-b-[2rem] px-5 pb-9 pt-5 sm:mx-0 sm:mt-0 sm:rounded-[2rem]">
      {nav}

      {/* The lanterns hang from a thin line under the page's own links. */}
      <div aria-hidden className="no-print pointer-events-none absolute inset-x-0 top-[4.25rem]">
        <div className="mx-5 h-px bg-gold/30" />
        <Lantern className="absolute start-[8%] top-0 w-[2.1rem] origin-top animate-sway" />
        <Lantern className="absolute end-[8%] top-0 w-[2.1rem] origin-top animate-sway [animation-delay:-4.5s]" />
      </div>

      <header className="relative mt-9 animate-rise text-center">
        <Moon className="mx-auto" night={moonNight} size={60} />
        <p className="mt-3 text-[0.82rem] font-medium tracking-wide text-gold">{label}</p>
        {note && <p className="mt-1 text-[0.82rem] text-ink/75">{note}</p>}
        {children}
      </header>
    </div>
  );
}
