"use client";

import { useEffect, useRef } from "react";

/** A bottom sheet on phones, a centred dialog on wider screens. */
export default function Sheet({
  children,
  closeLabel,
  onClose,
  open,
  title,
}: {
  children: React.ReactNode;
  closeLabel: string;
  onClose: () => void;
  open: boolean;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      aria-label={title}
      className="m-0 mt-auto w-full max-w-none rounded-t-3xl border border-b-0 border-rule bg-paper p-0 text-ink backdrop:bg-ink/40 open:animate-sheet sm:m-auto sm:max-w-md sm:rounded-3xl sm:border-b sm:open:animate-rise"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) {
          onClose();
        }
      }}
      ref={ref}
    >
      {open && (
        <div className="max-h-[88dvh] overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
          <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-rule sm:hidden" />
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="font-serif text-xl leading-snug">{title}</h2>
            <button
              aria-label={closeLabel}
              className="-me-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink/65 hover:bg-ink/5"
              onClick={onClose}
              type="button"
            >
              <svg aria-hidden fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" viewBox="0 0 18 18" width="18">
                <path d="M4 4l10 10M14 4L4 14" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
