export default function Star({ filled, className = "" }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
        className={filled ? "fill-amber-400 stroke-amber-500" : "fill-none stroke-stone-300"}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
