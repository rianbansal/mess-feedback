"use client";

export default function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn-soft h-9 px-4 text-sm"
    >
      🖨️ {label}
    </button>
  );
}
