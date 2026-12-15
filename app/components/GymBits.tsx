import { Link } from "react-router";
import { GYM_CATEGORIES } from "~/lib/gym";
import type { GymCategory } from "~/lib/types";

export function GymTag({ category }: { category: GymCategory }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-soft">
      <span className="size-2.5 rounded-full" style={{ background: GYM_CATEGORIES[category].color }} />
      {GYM_CATEGORIES[category].name}
    </span>
  );
}

/** Insignias que indican qué partes tiene un entrenamiento. */
export function KindBadges({ field, gym }: { field: boolean; gym: boolean }) {
  return (
    <span className="inline-flex gap-1.5">
      {field && <span className="rounded-full bg-pitch px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-paper">Cancha</span>}
      {gym && <span className="rounded-full bg-ink px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-paper">Gimnasio</span>}
    </span>
  );
}

/** Pestañas para pasar de la biblioteca de cancha a la de gimnasio. */
export function LibraryTabs({ active }: { active: "field" | "gym" }) {
  const cls = (on: boolean) => `rounded-lg px-4 py-2 font-semibold ${on ? "bg-white shadow-sm" : "text-soft hover:text-ink"}`;
  return (
    <nav className="mb-6 inline-flex rounded-xl bg-paper-2 p-1" aria-label="Bibliotecas">
      <Link to="/app/ejercicios" className={cls(active === "field")} aria-current={active === "field" ? "page" : undefined}>
        Cancha
      </Link>
      <Link to="/app/gimnasio" className={cls(active === "gym")} aria-current={active === "gym" ? "page" : undefined}>
        Gimnasio
      </Link>
    </nav>
  );
}
