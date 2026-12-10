"use client";

export default function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100"
    >
      🖨️ {label}
    </button>
  );
}
