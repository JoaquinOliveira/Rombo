import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";

/**
 * Volver a la pantalla de arriba. En la compu es el link chico de siempre; en
 * el celular se muda a la barra de arriba, como el "‹ Atrás" de una app.
 */
export function BackLink({ to, children }: { to: string; children: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById("mobile-back")), []);
  return (
    <>
      <Link to={to} viewTransition data-nav="back" className="hidden text-sm font-semibold text-soft hover:text-ink md:inline">
        ← {children}
      </Link>
      {slot &&
        createPortal(
          <Link to={to} viewTransition data-nav="back" className="tap -ml-2 flex min-h-11 min-w-0 items-center gap-1 rounded-lg pr-2 font-semibold text-ink">
            <svg viewBox="0 0 24 24" className="size-7 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            <span className="truncate">{children}</span>
          </Link>,
          slot,
        )}
    </>
  );
}
