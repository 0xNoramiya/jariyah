interface Props {
  className?: string;
  label: string;
  returnTo: string;
}

/** The second way in beside Quran ID: a session this browser keeps on its own. A plain form, so it works before any script loads. */
export default function GuestSignIn({ className, label, returnTo }: Props) {
  return (
    <form action="/api/auth/guest" className={className} method="post">
      <input name="returnTo" type="hidden" value={returnTo} />
      <button className="btn-line w-full" type="submit">
        {label}
      </button>
    </form>
  );
}
