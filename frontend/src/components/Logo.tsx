export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-brand-700" />
      <rect x="7" y="7" width="18" height="11" rx="2" fill="none" stroke="white" strokeWidth="2" />
      <path d="M12 18v3h8v-3" fill="none" stroke="white" strokeWidth="2" />
      <rect x="8" y="22" width="16" height="3" rx="1.5" className="fill-accent-400" />
    </svg>
  );
}
