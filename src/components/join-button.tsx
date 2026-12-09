"use client";

import { useState } from "react";

import { act } from "@/lib/client";

/** Accepting an invitation is a deliberate tap, never a side effect of opening a link. */
interface Props {
  failedLabel: string;
  label: string;
  slug: string;
  token: string;
}

export default function JoinButton({ failedLabel, label, slug, token }: Props) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const join = async () => {
    setBusy(true);
    const result = await act(slug, { action: "join", token });
    if (result.ok) {
      window.location.assign(`/m/${slug}/manage`);
      return;
    }

    setBusy(false);
    setFailed(true);
  };

  if (failed) {
    return (
      <p className="mt-6 leading-relaxed text-ink/75" role="alert">
        {failedLabel}
      </p>
    );
  }

  return (
    <button className="btn-ink mt-8 w-full" disabled={busy} onClick={join} type="button">
      {label}
    </button>
  );
}
