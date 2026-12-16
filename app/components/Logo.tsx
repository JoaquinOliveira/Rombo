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

/** Marca de un club dentro de Rombo: su escudo y nombre, con "powered by Rombo" chiquito. */
export function ClubMark({ name, logo, dark = false }: { name: string; logo: string; dark?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2.5">
      {logo ? (
        <img src={logo} alt="" className="h-9 max-w-20 flex-none sm:max-w-24 rounded-lg bg-white object-contain p-0.5" />
      ) : (
        <span className="grid size-9 flex-none place-items-center rounded-lg bg-orange font-display font-bold text-[var(--color-on-accent,var(--color-ink))]">{name.slice(0, 1)}</span>
      )}
      <span className="min-w-0 leading-none">
        <span className={`max-w-40 truncate font-display text-lg font-bold tracking-tight sm:max-w-56 ${logo ? "hidden sm:block" : "block"}`}>{name}</span>
        <span className={`mt-0.5 flex flex-col gap-0.5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider sm:flex-row sm:items-center sm:gap-1 ${dark ? "text-paper/60" : "text-mute"}`}>
          <span>powered by</span>
          <span className="flex items-center gap-1">
            <Logo className="size-3" /> Rombo
          </span>
        </span>
      </span>
    </span>
  );
}
