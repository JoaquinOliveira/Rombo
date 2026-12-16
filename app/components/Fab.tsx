import { useEffect, useState } from "react";
import { Link } from "react-router";

import type { Area } from "~/lib/store";

export type FabAction = { to: string; label: string; hint?: string };

/** Lo que se puede crear para un día, según el área del entrenador (cancha, gimnasio o ambos). */
export function newActions(area: Area, opts: { fecha?: string; grupo?: string } = {}): FabAction[] {
  const q = (base: string) => {
    const p = new URLSearchParams(base);
    if (opts.fecha) p.set("fecha", opts.fecha);
    if (opts.grupo) p.set("grupo", opts.grupo);
    const s = p.toString();
    return s ? `?${s}` : "";
  };
  return [
    ...(area !== "gym" ? [{ to: `/app/sesiones/nueva${q("")}`, label: "Sesión de cancha", hint: "Ejercicios, minutos y objetivo" }] : []),
    ...(area !== "field" ? [{ to: `/app/sesiones/nueva${q("tipo=gimnasio")}`, label: "Rutina de gimnasio", hint: "Series, repeticiones y carga" }] : []),
    ...(area !== "gym" ? [{ to: `/app/partidos/nuevo${opts.fecha ? `?fecha=${opts.fecha}` : ""}`, label: "Partido", hint: "Rival, convocados y resultado" }] : []),
  ];
}

/**
 * El "+" flotante del celular: abre una hoja desde abajo con lo que se puede
 * crear en esta pantalla. En la compu no aparece (ahí están los botones del título).
 */
export function Fab({ actions, label = "Crear" }: { actions: FabAction[]; label?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  const single = actions.length === 1 ? actions[0] : null;
  const button = "tap fixed right-4 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-2xl bg-orange text-[var(--color-on-accent,var(--color-ink))] shadow-lg shadow-ink/25 md:hidden print:hidden";
  const plus = (
    <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
  if (single)
    return (
      <Link viewTransition to={single.to} className={button} aria-label={single.label}>
        {plus}
      </Link>
    );
  return (
    <>
      <button type="button" className={button} aria-label={label} aria-expanded={open} onClick={() => setOpen(true)}>
        {plus}
      </button>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label={label}>
          <button type="button" className="sheet-backdrop absolute inset-0 bg-ink/40" aria-label="Cerrar" onClick={() => setOpen(false)} />
          <div className="sheet absolute inset-x-0 bottom-0 rounded-t-3xl bg-white px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-sand" aria-hidden="true" />
            <p className="eyebrow mb-2 px-2">{label}</p>
            <ul className="flex flex-col">
              {actions.map((a) => (
                <li key={a.to}>
                  <Link viewTransition to={a.to} className="tap flex min-h-14 flex-col justify-center rounded-xl px-3 py-2 active:bg-paper" onClick={() => setOpen(false)}>
                    <span className="text-lg font-semibold">{a.label}</span>
                    {a.hint && <span className="text-sm text-soft">{a.hint}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

/** En la compu, lo mismo que el "+" del celular pero como botones (el primero, destacado). */
export function NewButtons({ actions, className = "" }: { actions: FabAction[]; className?: string }) {
  if (!actions.length) return null;
  return (
    <div className={`hidden flex-wrap items-center gap-2 md:flex print:hidden ${className}`}>
      {actions.map((a, i) => (
        <Link key={a.to} viewTransition to={a.to} className={`${i === 0 ? "btn-accent" : "btn-ghost"} min-h-10 px-4 text-sm`}>
          + {a.label}
        </Link>
      ))}
    </div>
  );
}
