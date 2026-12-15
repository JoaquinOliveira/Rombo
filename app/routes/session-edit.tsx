import { useMemo, useState } from "react";
import { Link, useLoaderData, useNavigate, type ClientLoaderFunctionArgs } from "react-router";
import { useAppData } from "./app-layout";
import { PhaseTag } from "~/components/bits";
import { BASE_EXERCISES } from "~/lib/base-exercises";
import { CATEGORIES, PHASE_KEYS, PHASES } from "~/lib/catalog";
import { sessionText } from "~/lib/session-text";
import { getStore, type SessionInput } from "~/lib/store";
import type { Exercise, Phase, SessionItem } from "~/lib/types";
import { cx, norm, todayLocal, uid } from "~/lib/util";

export async function clientLoader({ params, request }: ClientLoaderFunctionArgs) {
  const store = getStore();
  const mine = await store.listMyExercises();
  const exercises = [...mine, ...BASE_EXERCISES];
  if (params.id) {
    const s = await store.getSession(params.id);
    if (!s) throw new Response("No encontrada", { status: 404 });
    const { ownerId, createdAt, updatedAt, ...input } = s;
    return { input: input as SessionInput, exercises, editing: true };
  }
  const add = new URL(request.url).searchParams.get("agregar");
  const first = add ? exercises.find((e) => e.id === add) : undefined;
  const input: SessionInput = {
    title: "",
    category: "",
    goal: "",
    date: todayLocal(),
    items: first ? [{ uid: uid(), exerciseId: first.id, minutes: first.minutes }] : [],
  };
  return { input, exercises, editing: false };
}

export default function SessionEdit() {
  const { input, exercises, editing } = useLoaderData<typeof clientLoader>();
  const { profile } = useAppData();
  const navigate = useNavigate();
  const byId = useMemo(() => new Map<string, Exercise>(exercises.map((e) => [e.id, e])), [exercises]);
  const [s, setS] = useState<SessionInput>(input);
  const [q, setQ] = useState("");
  const [phase, setPhase] = useState<Phase | "">("");
  const [msg, setMsg] = useState<string | null>(null);
  const [copyText, setCopyText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof SessionInput>(k: K, v: SessionInput[K]) => setS((x) => ({ ...x, [k]: v }));
  const setItems = (items: SessionItem[]) => set("items", items);

  const total = s.items.reduce((t, i) => t + i.minutes, 0);
  const cats = [...new Set([...profile.categories, ...CATEGORIES])];
  const n = norm(q);
  const options = exercises.filter((e) => (!phase || e.phase === phase) && (!n || norm(e.title).includes(n)));

  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg((x) => (x === m ? null : x)), 4000);
  };

  const add = (e: Exercise) => {
    setItems([...s.items, { uid: uid(), exerciseId: e.id, minutes: e.minutes }]);
    flash(`Agregado: ${e.title}`);
  };
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= s.items.length) return;
    const next = [...s.items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setItems(next);
  };

  const save = async () => {
    setBusy(true);
    try {
      const saved = await getStore().saveSession(s);
      setS((x) => ({ ...x, id: saved.id }));
      flash("Sesión guardada.");
      if (!editing) navigate(`/app/sesiones/${saved.id}`, { replace: true });
    } catch (e) {
      flash(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const t = sessionText(s, byId);
    try {
      await navigator.clipboard.writeText(t);
      setCopyText(null);
      flash("Copiado. Pegalo en el grupo de WhatsApp.");
    } catch {
      setCopyText(t);
    }
  };

  return (
    <div>
      <Link to="/app/sesiones" className="text-sm font-semibold text-soft hover:text-ink">
        ← Sesiones
      </Link>
      <div className="mt-3 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">{editing ? "Sesión" : "Nueva sesión"}</p>
          <h1 className="text-4xl font-bold md:text-5xl">{s.title || "Sesión del día"}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={copy} disabled={!s.items.length}>
            Copiar para WhatsApp
          </button>
          <button className="btn-accent" onClick={save} disabled={busy}>
            {busy ? "Guardando…" : "Guardar sesión"}
          </button>
        </div>
      </div>
      <p className="mb-4 min-h-6 text-sm font-medium text-pitch" role="status">
        {msg}
      </p>
      {copyText && (
        <div className="card mb-6">
          <p className="mb-2 text-sm text-soft">No se pudo copiar solo. Seleccioná el texto y copialo:</p>
          <textarea readOnly className="field min-h-48 py-2 font-mono text-sm" value={copyText} onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <section className="order-2 lg:order-1">
          <h2 className="mb-3 text-2xl font-bold">Sumar ejercicios</h2>
          <input className="field" type="search" id="ses-q" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="chip" aria-pressed={phase === ""} onClick={() => setPhase("")}>
              Todos
            </button>
            {PHASE_KEYS.map((k) => (
              <button key={k} className="chip" aria-pressed={phase === k} onClick={() => setPhase(k)}>
                {PHASES[k].name}
              </button>
            ))}
          </div>
          <ul className="mt-4 divide-y divide-sand rounded-2xl bg-white">
            {options.map((e) => (
              <li key={e.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <Link to={`/app/ejercicios/${e.id}`} className="font-semibold hover:underline">
                    {e.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-2 text-sm text-soft">
                    <PhaseTag phase={e.phase} /> · {e.minutes} min {e.ownerId ? "· Mío" : ""}
                  </div>
                </div>
                <button className="btn-icon text-xl" onClick={() => add(e)} aria-label={`Agregar ${e.title}`}>
                  +
                </button>
              </li>
            ))}
            {!options.length && <li className="p-4 text-soft">No hay ejercicios con ese filtro.</li>}
          </ul>
        </section>

        <section className="order-1 lg:order-2">
          <div className="card flex flex-col gap-4">
            <label>
              <span className="label">Nombre</span>
              <input className="field" id="ses-title" value={s.title} onChange={(e) => set("title", e.target.value)} placeholder="Ej.: Martes · Sub-12" />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label>
                <span className="label">Categoría</span>
                <select className="field" id="ses-cat" value={s.category} onChange={(e) => set("category", e.target.value)}>
                  <option value="">Sin categoría</option>
                  {cats.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label">Fecha</span>
                <input className="field" id="ses-date" type="date" value={s.date ?? ""} onChange={(e) => set("date", e.target.value || null)} />
              </label>
              <label>
                <span className="label">Objetivo</span>
                <input className="field" id="ses-goal" value={s.goal} onChange={(e) => set("goal", e.target.value)} placeholder="Pase y desmarque" />
              </label>
            </div>

            <div>
              <div className="flex h-10 overflow-hidden rounded-lg bg-paper-2" aria-hidden="true">
                {s.items.map((it) => {
                  const e = byId.get(it.exerciseId);
                  const p = e ? PHASES[e.phase] : { color: "#999", text: "#fff" };
                  const w = total ? (it.minutes / total) * 100 : 0;
                  return (
                    <span key={it.uid} className="flex items-center justify-center border-r-2 border-white font-mono text-xs font-bold last:border-0" style={{ width: `${w}%`, background: p.color, color: p.text }}>
                      {w > 8 ? it.minutes : ""}
                    </span>
                  );
                })}
              </div>
              <p className="mt-2 flex items-baseline justify-between text-soft">
                <span>
                  <b className="font-display text-4xl text-ink">{total}</b> min
                </span>
                <span>{s.items.length === 1 ? "1 ejercicio" : `${s.items.length} ejercicios`}</span>
              </p>
            </div>

            <ol className="divide-y divide-sand border-t border-sand">
              {s.items.map((it, i) => {
                const e = byId.get(it.exerciseId);
                return (
                  <li key={it.uid} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="size-3 flex-none rounded-full" style={{ background: e ? PHASES[e.phase].color : "#999" }} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-tight">{e?.title ?? "Ejercicio borrado"}</p>
                      {e && <p className="text-sm text-soft">{PHASES[e.phase].name}</p>}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-soft">
                      <input
                        className="field w-20 text-center"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={120}
                        id={`min-${it.uid}`}
                        aria-label={`Minutos de ${e?.title ?? "ejercicio"}`}
                        value={it.minutes}
                        onChange={(ev) => setItems(s.items.map((x) => (x.uid === it.uid ? { ...x, minutes: Math.max(0, Math.min(120, Number(ev.target.value) || 0)) } : x)))}
                      />
                      min
                    </label>
                    <div className="flex gap-1">
                      <button className="btn-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir">
                        ↑
                      </button>
                      <button className="btn-icon" onClick={() => move(i, 1)} disabled={i === s.items.length - 1} aria-label="Bajar">
                        ↓
                      </button>
                      <button className="btn-icon" onClick={() => setItems(s.items.filter((x) => x.uid !== it.uid))} aria-label={`Quitar ${e?.title ?? "ejercicio"}`}>
                        ✕
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
            {!s.items.length && <p className={cx("rounded-xl bg-paper p-4 text-soft")}>Sumá ejercicios desde la lista con el botón +.</p>}

            {editing && (
              <button
                className="self-start text-sm font-semibold text-rival hover:underline"
                onClick={async () => {
                  if (!s.id || !window.confirm?.("¿Borrar esta sesión?")) return;
                  await getStore().deleteSession(s.id);
                  navigate("/app/sesiones");
                }}
              >
                Borrar sesión
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
