import Image from "next/image";

/** A painted vine with a star at its centre, in the manner of manuscript illumination. Decoration only. */
export function Divider({ className = "" }: { className?: string }) {
  return (
    <Image
      alt=""
      aria-hidden
      className={`mx-auto h-auto w-[13.5rem] max-w-[70%] select-none ${className}`}
      height={99}
      src="/art/divider.webp"
      unoptimized
      width={1100}
    />
  );
}

/** An illuminated medallion (shamsa). Decoration only: it carries no script. */
export function Shamsa({ className = "", size = 120 }: { className?: string; size?: number }) {
  return (
    <Image
      alt=""
      aria-hidden
      className={`select-none ${className}`}
      height={size}
      src="/art/shamsa-480.webp"
      unoptimized
      width={size}
    />
  );
}

/** An eight-point star (khatam) holding a numeral. */
export function StarNumeral({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative grid h-10 w-10 shrink-0 place-items-center font-serif text-sm text-gold-ink">
      <svg aria-hidden className="absolute inset-0 h-full w-full" fill="none" viewBox="0 0 40 40">
        <rect height="25" rx="1" stroke="rgb(var(--gold))" strokeWidth="1" width="25" x="7.5" y="7.5" />
        <rect height="25" rx="1" stroke="rgb(var(--gold))" strokeWidth="1" transform="rotate(45 20 20)" width="25" x="7.5" y="7.5" />
        <circle cx="20" cy="20" fill="rgb(var(--paper))" r="10.5" />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

/** A painted hanging lantern (fanous), for the nights of Ramadan. Decoration only: it carries no script. */
export function Lantern({ className = "" }: { className?: string }) {
  return (
    <Image
      alt=""
      aria-hidden
      className={`h-auto select-none ${className}`}
      height={600}
      src="/art/lantern.webp"
      unoptimized
      width={217}
    />
  );
}
