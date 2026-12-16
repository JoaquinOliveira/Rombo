import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { cx } from "~/lib/util";

export type Tab<K extends string> = { key: K; label: string; count?: number };

/** La sección abierta de una página con secciones (?ver=gimnasio). */
export function useSection<K extends string>(tabs: Tab<K>[]): K {
  const [sp] = useSearchParams();
  const v = sp.get("ver");
  return (tabs.find((t) => t.key === v) ?? tabs[0]!).key;
}

/**
 * Secciones de una página, como las pestañas de arriba de una app. Cambiar de
 * sección no suma pasos al "atrás" y no mueve el scroll de arriba.
 */
export function SectionTabs<K extends string>({ tabs, current, label }: { tabs: Tab<K>[]; current: K; label: string }) {
  const nav = useRef<HTMLElement>(null);
  // La pestaña abierta siempre a la vista, aunque esté al final de la fila.
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const box = nav.current;
    if (el && box) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [current]);
  return (
    <nav ref={nav} className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0" aria-label={label}>
      <ul className="flex w-max min-w-full gap-1 rounded-2xl bg-paper-2 p-1 md:min-w-0">
        {tabs.map((t) => (
          <li key={t.key} className="flex-1 md:flex-none">
            <Link
              to={t.key === tabs[0]!.key ? "?" : `?ver=${t.key}`}
              replace
              preventScrollReset
              viewTransition
              data-nav="tab"
              aria-current={t.key === current ? "page" : undefined}
              className={cx("tap flex min-h-10 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2 text-[13px] font-semibold transition-colors md:gap-1.5 md:px-4 md:text-sm", t.key === current ? "seg-on text-ink shadow-sm" : "text-soft hover:text-ink")}
            >
              {t.label}
              {t.count !== undefined && <span className={cx("rounded-full px-1.5 text-xs max-sm:hidden", t.key === current ? "bg-paper-2" : "bg-paper")}>{t.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Un bloque con título, para que cada pantalla quede ordenada por partes. */
export function Block({ title, hint, action, children, className, id }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section className={cx("flex flex-col gap-3", className)} id={id}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold leading-tight">{title}</h2>
          {hint && <p className="text-sm text-soft">{hint}</p>}
        </div>
        {action && <div className="flex-none">{action}</div>}
      </div>
      {children}
    </section>
  );
}
