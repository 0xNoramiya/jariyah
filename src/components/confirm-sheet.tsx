"use client";

import Sheet from "@/components/sheet";

interface Props {
  busy?: boolean;
  cancelLabel: string;
  closeLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  open: boolean;
  /** The question being asked. */
  title: string;
}

/** Asks before an action that cannot be taken back, in the app's own voice rather than a browser popup. */
export default function ConfirmSheet({ busy, cancelLabel, closeLabel, confirmLabel, onCancel, onConfirm, open, title }: Props) {
  return (
    <Sheet closeLabel={closeLabel} onClose={onCancel} open={open} title={title}>
      <div className="flex flex-col gap-2 pt-1">
        <button className="btn-ink" disabled={busy} onClick={onConfirm} type="button">
          {confirmLabel}
        </button>
        <button className="btn-line" onClick={onCancel} type="button">
          {cancelLabel}
        </button>
      </div>
    </Sheet>
  );
}
