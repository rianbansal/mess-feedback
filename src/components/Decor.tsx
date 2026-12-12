// Small decorative pieces drawn with CSS/SVG only: no images to download,
// so they cost nothing on slow mess Wi-Fi. All are hidden from screen readers.

import Link from "next/link";

/** Four-point sparkle ✦ */
export function Sparkle({ className = "", color = "currentColor" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 0c.9 6.6 4.9 10.6 12 12-7.1 1.4-11.1 5.4-12 12-.9-6.6-4.9-10.6-12-12C7.1 10.6 11.1 6.6 12 0z" fill={color} />
    </svg>
  );
}

/** App mark: a plate (circle) with a speech-bubble tail, i.e. "food + feedback". */
export function Logo({ href = "/", label = "messfeedback" }: { href?: string; label?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-display text-[17px] font-bold tracking-tight text-ink">
      <span aria-hidden className="relative inline-block h-7 w-7">
        <span className="absolute inset-0 rounded-full bg-sky" />
        <span className="absolute inset-[7px] rounded-full bg-white/90" />
        <span className="absolute -bottom-0.5 left-1 h-2.5 w-2.5 rotate-45 rounded-[2px] bg-sky" />
      </span>
      {label}
    </Link>
  );
}

/**
 * A cluster of flat geometric shapes (circle, half-circle, triangle, pill),
 * in the spirit of the reference designs. `tone` picks the lead colour.
 */
export function Shapes({ tone = "leaf", className = "" }: { tone?: "leaf" | "sun" | "grape" | "sky" | "coral"; className?: string }) {
  const lead = { leaf: "bg-leaf", sun: "bg-sun", grape: "bg-grape", sky: "bg-sky", coral: "bg-coral" }[tone];
  return (
    <div aria-hidden className={`pointer-events-none grid grid-cols-2 gap-1.5 ${className}`}>
      <span className={`aspect-square rounded-t-full ${lead}`} />
      <span className="aspect-square rounded-full bg-sky" />
      <span className="aspect-square bg-coral [clip-path:polygon(0_0,100%_100%,0_100%)]" />
      <span className="aspect-square rounded-l-full bg-sun" />
    </div>
  );
}
