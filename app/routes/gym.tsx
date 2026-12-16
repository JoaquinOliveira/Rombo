import { useMemo, useState } from "react";
import { Link, redirect } from "react-router";
import { myArea } from "~/lib/store";
import { Fab } from "~/components/Fab";
import { BodyMap } from "~/components/BodyMap";
import { Empty, PageHeader } from "~/components/bits";
import { GymTag, LibraryTabs } from "~/components/GymBits";
import { allGymExercises, GYM_CATEGORIES, GYM_CATEGORY_KEYS, GYM_TEMPLATES, isCustomGym, ZONES } from "~/lib/gym";
import type { GymCategory } from "~/lib/types";
import { norm } from "~/lib/util";

export async function clientLoader() {
  if ((await myArea()) === "field") throw redirect("/app/ejercicios");
  return null;
}

export default function Gym() {
  const [cat, setCat] = useState<GymCategory | "">("");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const n = norm(q);
    return allGymExercises().filter((e) => (!cat || e.category === cat) && (!n || norm(`${e.title} ${e.zones.map((z) => ZONES[z]).join(" ")}`).includes(n)));
  }, [cat, q]);

  return (
    <div>
      <Fab label="Nuevo" actions={[{ to: "/app/sesiones/nueva?tipo=gimnasio", label: "Rutina de gimnasio", hint: "Para un grupo o un jugador" }, { to: "/app/gimnasio/nuevo", label: "Ejercicio propio", hint: "Para sumar a tu biblioteca de gimnasio" }]} />
      <PageHeader title="Biblioteca" fab>
        <Link viewTransition to="/app/gimnasio/nuevo" className="btn-ghost">
          + Ejercicio propio
        </Link>
        <Link viewTransition to="/app/sesiones/nueva?tipo=gimnasio" className="btn-accent">
          + Nueva rutina
        </Link>
      </PageHeader>
      <LibraryTabs active="gym" />

      <section className="mb-8">
        <h2 className="mb-3 text-xl font-bold">Empezar desde una plantilla</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {GYM_TEMPLATES.map((t) => (
            <Link viewTransition key={t.key} to={`/app/sesiones/nueva?tipo=gimnasio&plantilla=${t.key}`} className="card hover:ring-2 hover:ring-sand">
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
          <input className="field w-full sm:ml-auto sm:max-w-xs" type="search" id="gym-q" placeholder="Buscar: nórdico, core…" aria-label="Buscar ejercicio de gimnasio" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {list.length ? (
        <div className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(250px,1fr))] sm:gap-4">
          {list.map((e) => (
            <Link viewTransition key={e.id} to={`/app/gimnasio/${e.id}`} className="card group flex items-center gap-3 p-3 hover:ring-2 hover:ring-sand sm:items-start sm:p-4">
              <BodyMap counts={Object.fromEntries(e.zones.map((z) => [z, 3]))} className="h-20 w-[77px] flex-none sm:h-28 sm:w-[107px]" label={`Zonas que trabaja ${e.title}`} />
              <div className="min-w-0">
                <GymTag category={e.category} />
                {isCustomGym(e.id) && <span className="ml-2 rounded-full bg-orange/20 px-2 py-0.5 text-xs font-semibold">Mío</span>}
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
      <p className="mt-8 text-sm text-soft">Series y cargas orientativas para jugadores sanos, mayores de 15 años y con la técnica aprendida. No reemplazan a un preparador físico ni el apto médico. Con chicos más chicos, priorizá técnica, peso corporal y juego. RPE es el esfuerzo percibido, de 1 a 10.</p>
    </div>
  );
}
