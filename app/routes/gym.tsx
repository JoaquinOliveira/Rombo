import { useMemo, useState } from "react";
import { Link } from "react-router";
import { BodyMap } from "~/components/BodyMap";
import { Empty, PageHeader } from "~/components/bits";
import { GymTag, LibraryTabs } from "~/components/GymBits";
import { GYM_CATEGORIES, GYM_CATEGORY_KEYS, GYM_EXERCISES, GYM_TEMPLATES, ZONES } from "~/lib/gym";
import type { GymCategory } from "~/lib/types";
import { norm } from "~/lib/util";

export default function Gym() {
  const [cat, setCat] = useState<GymCategory | "">("");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const n = norm(q);
    return GYM_EXERCISES.filter((e) => (!cat || e.category === cat) && (!n || norm(`${e.title} ${e.zones.map((z) => ZONES[z]).join(" ")}`).includes(n)));
  }, [cat, q]);

  return (
    <div>
      <PageHeader eyebrow="Biblioteca" title="Gimnasio">
        <Link to="/app/sesiones/nueva?tipo=gimnasio" className="btn-accent">
          + Nueva rutina
        </Link>
      </PageHeader>
      <LibraryTabs active="gym" />

      <section className="mb-8">
        <h2 className="mb-3 text-xl font-bold">Empezar desde una plantilla</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {GYM_TEMPLATES.map((t) => (
            <Link key={t.key} to={`/app/sesiones/nueva?tipo=gimnasio&plantilla=${t.key}`} className="card hover:ring-2 hover:ring-sand">
              <p className="eyebrow">{t.period}</p>
              <p className="mt-1 font-display text-xl font-bold">{t.name}</p>
              <p className="text-sm text-soft">{t.items.length} ejercicios</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="mb-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button className="chip" aria-pressed={cat === ""} onClick={() => setCat("")}>
            Todos
          </button>
          {GYM_CATEGORY_KEYS.map((k) => (
            <button key={k} className="chip gap-2" aria-pressed={cat === k} onClick={() => setCat(k)}>
              <span className="size-2.5 rounded-full" style={{ background: GYM_CATEGORIES[k].color }} />
              {GYM_CATEGORIES[k].name}
            </button>
          ))}
          <input className="field ml-auto max-w-xs" type="search" id="gym-q" placeholder="Buscar: nórdico, core…" aria-label="Buscar ejercicio de gimnasio" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {list.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
          {list.map((e) => (
            <Link key={e.id} to={`/app/gimnasio/${e.id}`} className="card group flex gap-3 p-4 hover:ring-2 hover:ring-sand">
              <BodyMap counts={Object.fromEntries(e.zones.map((z) => [z, 3]))} className="h-28 w-auto flex-none" label={`Zonas que trabaja ${e.title}`} />
              <div className="min-w-0">
                <GymTag category={e.category} />
                <p className="mt-1 font-display text-lg font-bold leading-tight group-hover:underline">{e.title}</p>
                <p className="text-sm text-soft">
                  {e.sets} x {e.reps}
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty title="No hay ejercicios con ese filtro" />
      )}
      <p className="mt-8 text-sm text-soft">Series y cargas orientativas para jugadores sanos y con la técnica aprendida. Ajustalas con un preparador físico. RPE es el esfuerzo percibido, de 1 a 10.</p>
    </div>
  );
}
