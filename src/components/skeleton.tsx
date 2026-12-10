/** A quiet placeholder block. It breathes rather than shimmers. */
function Bone({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-breathe rounded-lg bg-ink/[0.07] ${className}`} />;
}

/** Tells assistive technology that the page is on its way, without showing text. */
function LoadingNote({ label }: { label: string }) {
  return (
    <p className="sr-only" role="status">
      {label}
    </p>
  );
}

/*
 * These stand in for the part of a page that waits on Quran Foundation or the
 * database. They sit inside the page, after it has confirmed the memorial
 * exists, so a missing memorial still answers 404 rather than a loading screen.
 */

/** The memorial page's shape: a name, a date and the open mushaf. */
export function MemorialSkeleton({ label }: { label: string }) {
  return (
    <main className="mx-auto w-full max-w-page px-5 pt-20">
      <LoadingNote label={label} />
      <Bone className="mx-auto h-9 w-3/4" />
      <Bone className="mx-auto mt-4 h-4 w-1/2" />
      <Bone className="mt-12 aspect-[360/318] w-full rounded-2xl" />
      <Bone className="mx-auto mt-6 h-6 w-2/3" />
      <Bone className="mt-8 h-12 w-full rounded-full" />
    </main>
  );
}

/** The reader's shape: a title bar and one mushaf page. */
export function ReaderSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto w-full max-w-page">
      <LoadingNote label={label} />
      <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
        <Bone className="h-10 w-10 rounded-full" />
        <div className="flex-1">
          <Bone className="h-5 w-2/5" />
          <Bone className="mt-2 h-3 w-1/4" />
        </div>
      </div>
      <div className="px-4 pt-5">
        <Bone className="aspect-[5/8] w-full rounded-2xl" />
      </div>
    </div>
  );
}

/** The dua screen's shape: a title and the first verses. */
export function DuaSkeleton({ label }: { label: string }) {
  return (
    <main className="mx-auto w-full max-w-page px-5 pt-20">
      <LoadingNote label={label} />
      <Bone className="mx-auto h-8 w-2/3" />
      <Bone className="mx-auto mt-3 h-4 w-4/5" />
      <Bone className="mt-10 h-72 w-full rounded-2xl" />
      <Bone className="mt-4 h-48 w-full rounded-2xl" />
    </main>
  );
}

/** A library topic's passages, while they are fetched from the library. */
export function PassagesSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-8 flex flex-col gap-4">
      <LoadingNote label={label} />
      {[0, 1, 2].map((item) => (
        <div className="card px-4 pb-6 pt-4 sm:px-5" key={item}>
          <Bone className="h-3 w-24" />
          <Bone className="mt-3 h-5 w-4/5" />
          <Bone className="mt-6 h-64 w-full" />
        </div>
      ))}
    </div>
  );
}
