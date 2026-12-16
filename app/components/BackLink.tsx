import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router";
import { previousScreen } from "~/lib/crumbs";

/**
 * Volver a la pantalla de arriba. En la compu es el link chico de siempre; en
 * el celular se muda a la barra de arriba, como el "‹ Atrás" de una app.
 */
export function BackLink({ to, children }: { to: string; children: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const loc = useLocation();
  const navigate = useNavigate();
  // Si vino de otra pantalla de la app, volver lleva ahí (como en una app), con su nombre.
  const [prev, setPrev] = useState<ReturnType<typeof previousScreen>>(null);
  useEffect(() => {
    setSlot(document.getElementById("mobile-back"));
    setPrev(previousScreen(loc.pathname));
  }, [loc.pathname]);
  const label = prev?.title ?? children;
  const goBack = (e: React.MouseEvent) => {
    if (!prev || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    document.documentElement.dataset.nav = "back";
    navigate(-1);
  };
  return (
    <>
      <Link to={prev?.path ?? to} onClick={goBack} viewTransition data-nav="back" className="hidden text-sm font-semibold text-soft hover:text-ink md:inline">
        ← {label}
      </Link>
      {slot &&
        createPortal(
          <Link to={prev?.path ?? to} onClick={goBack} viewTransition data-nav="back" className="tap -ml-2 flex min-h-11 min-w-0 items-center gap-1 rounded-lg pr-2 font-semibold text-ink">
            <svg viewBox="0 0 24 24" className="size-7 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            <span className="truncate">{label}</span>
          </Link>,
          slot,
        )}
    </>
  );
}
