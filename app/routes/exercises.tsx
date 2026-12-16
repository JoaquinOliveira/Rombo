import { useMemo, useState } from "react";
import { Link, redirect } from "react-router";
import { Fab } from "~/components/Fab";
import type { Route } from "./+types/exercises";
import { Empty, PageHeader } from "~/components/bits";
import { LibraryTabs } from "~/components/GymBits";
import { ExerciseCard } from "~/components/ExerciseCard";
import { BASE_EXERCISES } from "~/lib/base-exercises";
import { AGE_KEYS, AGES, PHASE_KEYS, PHASES } from "~/lib/catalog";
import { getStore, myArea } from "~/lib/store";
import type { Age, Phase } from "~/lib/types";
import { norm } from "~/lib/util";

export async function clientLoader() {
  if ((await myArea()) === "gym") throw redirect("/app/gimnasio");
  return { mine: await getStore().listMyExercises() };
}

type Source = "all" | "mine" | "base";

export default function Exercises({ loaderData }: Route.ComponentProps) {
  const { mine } = loaderData;
  const [source, setSource] = useState<Source>("all");
  const [phase, setPhase] = useState<Phase | "">("");
  const [age, setAge] = useState<Age | "">("");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const pool = source === "mine" ? mine : source === "base" ? BASE_EXERCISES : [...mine, ...BASE_EXERCISES];
    const n = norm(q);
    return pool.filter((e) => (!phase || e.phase === phase) && (!age || e.ages.includes(age)) && (!n || norm(`${e.title} ${PHASES[e.phase].name} ${e.materials}`).includes(n)));
  }, [mine, source, phase, age, q]);

  return (
    <div>
      <Fab actions={[{ to: "/app/ejercicios/nuevo", label: "Crear ejercicio" }]} />
      <PageHeader title="Biblioteca" fab>
        <Link viewTransition to="/app/ejercicios/nuevo" className="btn-accent">
          + Crear ejercicio
        </Link>
      </PageHeader>
      <LibraryTabs active="field" />

      <div className="mb-6 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Origen">
          {(
            [
              ["all", "Todos"],
              ["mine", `Míos (${mine.length})`],
              ["base", "Base de Rombo"],
            ] as [Source, string][]
          ).map(([k, n]) => (
            <button key={k} className="chip" aria-pressed={source === k} onClick={() => setSource(k)}>
              {n}
            </button>
          ))}
          <input className="field w-full sm:ml-auto sm:max-w-xs" type="search" id="ex-q" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Bloque">
          <button className="chip" aria-pressed={phase === ""} onClick={() => setPhase("")}>
            Todos los bloques
          </button>
          {PHASE_KEYS.map((k) => (
            <button key={k} className="chip gap-2" aria-pressed={phase === k} onClick={() => setPhase(k)}>
              <span className="size-2.5 rounded-full" style={{ background: PHASES[k].color }} />
              {PHASES[k].name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Edad">
          <button className="chip" aria-pressed={age === ""} onClick={() => setAge("")}>
            Todas las edades
          </button>
          {AGE_KEYS.map((k) => (
            <button key={k} className="chip" aria-pressed={age === k} onClick={() => setAge(k)}>
              {AGES[k]}
            </button>
          ))}
        </div>
      </div>

      {list.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-4">
          {list.map((e) => (
            <ExerciseCard key={e.id} ex={e} />
          ))}
        </div>
      ) : source === "mine" && !mine.length ? (
        <Empty title="Todavía no creaste ejercicios">
          <Link viewTransition to="/app/ejercicios/nuevo" className="font-semibold text-rust">
            Creá el primero en la pizarra
          </Link>{" "}
          o copiá uno de la base para adaptarlo.
        </Empty>
      ) : (
        <Empty title="No hay ejercicios con esos filtros" />
      )}
    </div>
  );
}
