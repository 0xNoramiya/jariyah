"use client";

export default function PrintButton({ label }: { label: string }) {
  return (
    <button className="btn-ink no-print" onClick={() => window.print()} type="button">
      {label}
    </button>
  );
}
