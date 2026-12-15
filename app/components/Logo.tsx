export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 30" className={className} aria-hidden="true">
      <path d="M15 3L27 15L15 27L3 15Z" fill="#1F6B45" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="15" cy="3.5" r="2.6" fill="#FF5A1F" />
      <circle cx="26.5" cy="15" r="2.6" fill="#FF5A1F" />
      <circle cx="15" cy="26.5" r="2.6" fill="#FF5A1F" />
      <circle cx="3.5" cy="15" r="2.6" fill="#FF5A1F" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-2xl font-bold tracking-tight ${className}`}>
      <Logo className="size-7" />
      Rombo
    </span>
  );
}
