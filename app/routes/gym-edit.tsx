import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/gym-edit";
import { BodyMap } from "~/components/BodyMap";
import { GYM_CATEGORIES, GYM_CATEGORY_KEYS, gymById, isCustomGym, ZONE_KEYS, ZONES } from "~/lib/gym";
import { ensureGym, getStore, type GymExerciseInput } from "~/lib/store";
import type { GymCategory, Zone } from "~/lib/types";
import { cx } from "~/lib/util";

export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  await ensureGym();
  if (params.id) {
    const ex = gymById.get(params.id);
    if (!ex || !isCustomGym(ex.id)) throw new Response("No encontrado", { status: 404 });
    const { ownerId: _o, ...input } = ex;
    return { input: input as GymExerciseInput, editing: true };
  }
  const from = new URL(request.url).searchParams.get("desde");
  const src = from ? gymById.get(from) : undefined;
  const input: GymExerciseInput = src
    ? { title: `${src.title} (mi versión)`, category: src.category, zones: [...src.zones], sets: src.sets, reps: src.reps, load: src.load, rest: src.rest, materials: src.materials, steps: [...src.steps], keys: [...src.keys], use: src.use }
    : { title: "", category: "fue", zones: [], sets: 3, reps: "10", load: "", rest: 60, materials: "", steps: [], keys: [], use: "" };
  return { input, editing: false };
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

/** Crear o editar un ejercicio de gimnasio propio. */
export default function GymEdit({ loaderData }: Route.ComponentProps) {
  const { input, editing } = loaderData;
  const navigate = useNavigate();
  const [f, setF] = useState(input);
  const [steps, setSteps] = useState(input.steps.join("\n"));
  const [keys, setKeys] = useState(input.keys.join("\n"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof GymExerciseInput>(k: K, v: GymExerciseInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const toggleZone = (z: Zone) => set("zones", f.zones.includes(z) ? f.zones.filter((x) => x !== z) : [...f.zones, z]);

  const save = async () => {
    if (!f.title.trim()) {
      setError("Ponele un nombre al ejercicio.");
      document.getElementById("gx-title")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await getStore().saveGymExercise({ ...f, title: f.title.trim(), steps: lines(steps), keys: lines(keys) });
      navigate(`/app/gimnasio/${saved.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to="/app/gimnasio" className="text-sm font-semibold text-soft hover:text-ink">
          ← Biblioteca
        </Link>
        <h1 className="mt-3 text-4xl font-bold">{editing ? "Editar ejercicio" : "Nuevo ejercicio de gimnasio"}</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,320px)]">
        <div className="card flex flex-col gap-5">
          <label>
            <span className="label">Nombre</span>
            <input className="field" id="gx-title" maxLength={120} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Ej.: Sentadilla goblet" />
          </label>
          <div>
            <p className="label">Tipo</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de ejercicio">
              {GYM_CATEGORY_KEYS.map((k) => (
                <button key={k} type="button" className="chip gap-2" aria-pressed={f.category === k} onClick={() => set("category", k as GymCategory)}>
                  <span className="size-2.5 rounded-full" style={{ background: GYM_CATEGORIES[k].color }} />
                  {GYM_CATEGORIES[k].name}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label>
              <span className="label">Series</span>
              <input className="field" type="number" id="gx-sets" min={1} max={20} value={f.sets} onChange={(e) => set("sets", Math.max(1, Math.min(20, Number(e.target.value) || 1)))} />
            </label>
            <label>
              <span className="label">Repeticiones</span>
              <input className="field" id="gx-reps" maxLength={40} value={f.reps} onChange={(e) => set("reps", e.target.value)} placeholder="8 c/pierna" />
            </label>
            <label>
              <span className="label">Carga</span>
              <input className="field" id="gx-load" maxLength={40} value={f.load} onChange={(e) => set("load", e.target.value)} placeholder="RPE 7" />
            </label>
            <label>
              <span className="label">Pausa (s)</span>
              <input className="field" type="number" id="gx-rest" min={0} max={900} step={15} value={f.rest} onChange={(e) => set("rest", Math.max(0, Math.min(900, Number(e.target.value) || 0)))} />
            </label>
          </div>
          <label>
            <span className="label">Cómo se hace (un paso por renglón)</span>
            <textarea className="field min-h-28" id="gx-steps" value={steps} onChange={(e) => setSteps(e.target.value)} />
          </label>
          <label>
            <span className="label">Claves (una por renglón)</span>
            <textarea className="field min-h-20" id="gx-keys" value={keys} onChange={(e) => setKeys(e.target.value)} />
          </label>
          <label>
            <span className="label">Para qué le sirve al futbolista</span>
            <input className="field" id="gx-use" value={f.use} onChange={(e) => set("use", e.target.value)} />
          </label>
          <label>
            <span className="label">Materiales</span>
            <input className="field" id="gx-mat" value={f.materials} onChange={(e) => set("materials", e.target.value)} />
          </label>
        </div>
        <div className="card flex flex-col gap-3 self-start">
          <p className="label">Zonas que trabaja</p>
          <BodyMap counts={Object.fromEntries(f.zones.map((z) => [z, 3]))} className="mx-auto block h-auto w-full max-w-60" label="Zonas elegidas" />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Zonas">
            {ZONE_KEYS.map((z) => (
              <button key={z} type="button" className={cx("chip text-xs")} aria-pressed={f.zones.includes(z)} onClick={() => toggleZone(z)}>
                {ZONES[z]}
              </button>
            ))}
          </div>
        </div>
      </div>
      {error && (
        <p className="text-sm font-medium text-rival" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button className="btn-accent" disabled={busy} onClick={save}>
          {busy ? "Guardando…" : "Guardar ejercicio"}
        </button>
        <Link to="/app/gimnasio" className="btn-ghost">
          Cancelar
        </Link>
      </div>
    </div>
  );
}
