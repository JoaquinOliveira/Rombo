import { Link, useRouteLoaderData } from "react-router";
import { GYM_CATEGORIES } from "~/lib/gym";
import type { GymCategory, TrainingSession } from "~/lib/types";

export function GymTag({ category }: { category: GymCategory }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-soft">
      <span className="size-2.5 rounded-full" style={{ background: GYM_CATEGORIES[category].color }} />
      {GYM_CATEGORIES[category].name}
    </span>
  );
}

const badge = "rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider";

/** Insignias de una sesión: partido, o qué partes tiene el entrenamiento. */
export function SessionBadges({ s }: { s: Pick<TrainingSession, "kind" | "items" | "gym"> }) {
  if (s.kind === "match") return <span className={`${badge} bg-orange text-ink`}>Partido</span>;
  return <KindBadges field={s.items.length > 0} gym={s.gym.length > 0} />;
}

/** Insignias que indican qué partes tiene un entrenamiento. */
export function KindBadges({ field, gym }: { field: boolean; gym: boolean }) {
  return (
    <span className="inline-flex gap-1.5">
      {field && <span className={`${badge} bg-pitch text-paper`}>Cancha</span>}
      {gym && <span className={`${badge} bg-ink text-paper`}>Gimnasio</span>}
    </span>
  );
}

/** Pestañas para pasar de la biblioteca de cancha a la de gimnasio. */
export function LibraryTabs({ active }: { active: "field" | "gym" }) {
  // Quien trabaja solo cancha o solo gimnasio ve únicamente su biblioteca.
  const app = useRouteLoaderData("routes/app-layout") as { club?: { area?: string } | null; profile?: { area?: string } } | undefined;
  const area = app?.club ? app.club.area : app?.profile?.area;
  if (area === "gym" || area === "field") return null;
  const cls = (on: boolean) => `tap rounded-lg px-4 py-2 text-center font-semibold ${on ? "seg-on shadow-sm" : "text-soft hover:text-ink"}`;
  return (
    <nav className="mb-6 grid grid-cols-2 rounded-xl bg-paper-2 p-1 sm:inline-grid sm:min-w-72" aria-label="Bibliotecas">
      <Link viewTransition replace data-nav="tab" to="/app/ejercicios" className={cls(active === "field")} aria-current={active === "field" ? "page" : undefined}>
        Cancha
      </Link>
      <Link viewTransition replace data-nav="tab" to="/app/gimnasio" className={cls(active === "gym")} aria-current={active === "gym" ? "page" : undefined}>
        Gimnasio
      </Link>
    </nav>
  );
}
