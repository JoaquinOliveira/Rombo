import { useCallback, useState } from "react";
import { Link, useLoaderData, useNavigate, type ClientLoaderFunctionArgs } from "react-router";
import { emptyDiagram, PitchEditor } from "~/components/PitchEditor";
import { AGE_KEYS, AGES, PHASE_KEYS, PHASES } from "~/lib/catalog";
import { getStore, type ExerciseInput } from "~/lib/store";
import type { Diagram } from "~/lib/types";

export async function clientLoader({ params, request }: ClientLoaderFunctionArgs) {
  const store = getStore();
  if (params.id) {
    const ex = await store.getExercise(params.id);
    if (!ex || !ex.ownerId) throw new Response("No encontrado", { status: 404 });
    const { ownerId, createdAt, updatedAt, ...input } = ex;
    return { input: input as ExerciseInput, editing: true };
  }
  const from = new URL(request.url).searchParams.get("desde");
  const src = from ? await store.getExercise(from) : null;
  const input: ExerciseInput = src
    ? {
        title: `${src.title} (mi versión)`,
        phase: src.phase,
        minutes: src.minutes,
        players: src.players,
        ages: [...src.ages],
        materials: src.materials,
        steps: [...src.steps],
        keys: [...src.keys],
        variant: src.variant,
        diagram: structuredClone(src.diagram),
      }
    : { title: "", phase: "tec", minutes: 15, players: "", ages: ["i", "j", "a"], materials: "", steps: [], keys: [], variant: "", diagram: emptyDiagram() };
  return { input, editing: false };
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export default function ExerciseEdit() {
  const { input, editing } = useLoaderData<typeof clientLoader>();
  const navigate = useNavigate();
  const [f, setF] = useState(input);
  const [steps, setSteps] = useState(input.steps.join("\n"));
  const [keys, setKeys] = useState(input.keys.join("\n"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof ExerciseInput>(k: K, v: ExerciseInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const onDiagram = useCallback((d: Diagram) => setF((x) => ({ ...x, diagram: d })), []);

  const save = async () => {
    if (!f.title.trim()) {
      setError("Ponele un nombre al ejercicio.");
      document.getElementById("ex-title")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await getStore().saveExercise({ ...f, title: f.title.trim(), steps: lines(steps), keys: lines(keys) });
      navigate(`/app/ejercicios/${saved.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
      setBusy(false);
    }
  };

  return (
    <div>
      <Link to={editing ? `/app/ejercicios/${input.id}` : "/app/ejercicios"} className="text-sm font-semibold text-soft hover:text-ink">
        ← {editing ? "Volver al ejercicio" : "Ejercicios"}
      </Link>
      <div className="mt-3 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">{editing ? "Editar" : "Nuevo ejercicio"}</p>
          <h1 className="text-4xl font-bold md:text-5xl">Pizarra</h1>
        </div>
        <button className="btn-accent" onClick={save} disabled={busy}>
          {busy ? "Guardando…" : "Guardar ejercicio"}
        </button>
      </div>
      {error && (
        <p className="mb-4 rounded-xl bg-rival/10 p-3 font-medium text-rival" role="alert">
          {error}
        </p>
      )}

      <div className="grid gap-8 xl:grid-cols-[1.6fr_1fr]">
        <PitchEditor value={input.diagram} onChange={onDiagram} />

        <div className="flex flex-col gap-4">
          <label>
            <span className="label">Nombre</span>
            <input className="field" id="ex-title" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Ej.: Rondo 4 contra 2 con transición" />
          </label>
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
            <label>
              <span className="label">Bloque</span>
              <select className="field" id="ex-phase" value={f.phase} onChange={(e) => set("phase", e.target.value as ExerciseInput["phase"])}>
                {PHASE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {PHASES[k].name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Minutos</span>
              <input className="field" id="ex-min" type="number" inputMode="numeric" min={1} max={120} value={f.minutes} onChange={(e) => set("minutes", Math.max(1, Math.min(120, Number(e.target.value) || 1)))} />
            </label>
          </div>
          <label>
            <span className="label">Jugadores</span>
            <input className="field" id="ex-players" value={f.players} onChange={(e) => set("players", e.target.value)} placeholder="Ej.: 6 por grupo" />
          </label>
          <fieldset>
            <legend className="label">Edades</legend>
            <div className="flex flex-wrap gap-2">
              {AGE_KEYS.map((a) => (
                <button key={a} type="button" className="chip" aria-pressed={f.ages.includes(a)} onClick={() => set("ages", f.ages.includes(a) ? f.ages.filter((x) => x !== a) : [...f.ages, a])}>
                  {AGES[a]}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            <span className="label">Cómo se hace (un paso por renglón)</span>
            <textarea className="field min-h-32 py-2" id="ex-steps" value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={"Cuadrado de 15 x 15 m.\nCinco afuera y dos adentro.\n…"} />
          </label>
          <label>
            <span className="label">Claves para corregir (una por renglón)</span>
            <textarea className="field min-h-24 py-2" id="ex-keys" value={keys} onChange={(e) => setKeys(e.target.value)} />
          </label>
          <label>
            <span className="label">Variante</span>
            <input className="field" id="ex-variant" value={f.variant} onChange={(e) => set("variant", e.target.value)} />
          </label>
          <label>
            <span className="label">Materiales</span>
            <input className="field" id="ex-mat" value={f.materials} onChange={(e) => set("materials", e.target.value)} placeholder="Ej.: 4 conos, pecheras, 1 pelota" />
          </label>
        </div>
      </div>
    </div>
  );
}
