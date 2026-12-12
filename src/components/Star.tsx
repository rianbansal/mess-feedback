export default function Star({ filled, className = "" }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        d="M12 2.6c.4 0 .7.2.9.6l2.4 4.9 5.4.8c.8.1 1.1 1.1.5 1.7l-3.9 3.8.9 5.4c.1.8-.7 1.4-1.4 1L12 18.3l-4.8 2.5c-.7.4-1.5-.2-1.4-1l.9-5.4-3.9-3.8c-.6-.6-.3-1.6.5-1.7l5.4-.8 2.4-4.9c.2-.4.5-.6.9-.6z"
        className={filled ? "fill-sun stroke-[#e9a700]" : "fill-white stroke-[#d9d3c7]"}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
