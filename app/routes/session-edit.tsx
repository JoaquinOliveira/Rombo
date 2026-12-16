import { useMemo, useState } from "react";
import { Link, redirect, useLoaderData, useNavigate, type ClientLoaderFunctionArgs } from "react-router";
import { BackLink } from "~/components/BackLink";
import { useAppData, useOwnerName } from "./app-layout";
import { AssignPicker } from "~/components/AssignPicker";
import { PhaseTag } from "~/components/bits";
import { BodyMap } from "~/components/BodyMap";
import { GymTag } from "~/components/GymBits";
import { BASE_EXERCISES } from "~/lib/base-exercises";
import { CATEGORIES, PHASE_KEYS, PHASES } from "~/lib/catalog";
import { GYM_CATEGORIES, GYM_CATEGORY_KEYS, allGymExercises, GYM_TEMPLATES, gymById, KEY_ZONES, routineMinutes, SEASON_PERIODS, ZONE_KEYS, ZONES } from "~/lib/gym";
import { sessionText } from "~/lib/session-text";
import { ensureGym, getStore, myArea, type SessionInput } from "~/lib/store";
import type { Exercise, GymCategory, GymExercise, Phase, RoutineItem, SessionItem, Zone } from "~/lib/types";
import { addDays } from "~/lib/stats";
import { cx, norm, todayLocal, uid } from "~/lib/util";

type Part = "field" | "gym";

export async function clientLoader({ params, request }: ClientLoaderFunctionArgs) {
  const store = getStore();
  const [mine, groups, players, all, , area] = await Promise.all([store.listMyExercises(), store.listGroups(), store.listPlayers(), store.listSessions(), ensureGym(), myArea()]);
  // Cuántas veces usaste cada ejercicio: los más usados van primero al sumar.
  const usage: Record<string, number> = {};
  for (const x of all) for (const id of [...x.items.map((i) => i.exerciseId), ...x.gym.map((i) => i.exerciseId)]) usage[id] = (usage[id] ?? 0) + 1;
  const exercises = [...mine, ...BASE_EXERCISES];
  if (params.id) {
    const s = await store.getSession(params.id);
    if (!s) throw new Response("No encontrada", { status: 404 });
    if (s.kind === "match") throw redirect(`/app/partidos/${s.id}`);
    const { createdAt, updatedAt, ...input } = s;
    const parts = { field: input.items.length > 0 || !input.gym.length, gym: input.gym.length > 0 };
    return { input: input as SessionInput, exercises, groups, players, parts, editing: true, copied: false, usage, area };
  }
  const sp = new URL(request.url).searchParams;
  // Duplicar: misma sesión, una semana después (o hoy si eso ya pasó).
  const from = sp.get("copiar") ? await store.getSession(sp.get("copiar")!) : null;
  if (from && from.kind !== "match") {
    const { id, ownerId, createdAt, updatedAt, ...rest } = from;
    const next = from.date ? addDays(from.date, 7) : todayLocal();
    const input: SessionInput = {
      ...rest,
      date: next < todayLocal() ? todayLocal() : next,
      items: rest.items.map((i) => ({ ...i, uid: uid() })),
      gym: rest.gym.map((i) => ({ ...i, uid: uid() })),
    };
    return { input, exercises, groups, players, parts: { field: input.items.length > 0 || !input.gym.length, gym: input.gym.length > 0 }, editing: false, copied: true, usage, area };
  }
  // El de gimnasio arranca en gimnasio sin tener que elegirlo.
  const tipo = sp.get("tipo") ?? (area === "gym" ? "gimnasio" : null); // cancha | gimnasio | ambos
  const add = sp.get("agregar");
  const tpl = GYM_TEMPLATES.find((t) => t.key === sp.get("plantilla"));
  const fieldFirst = add ? exercises.find((e) => e.id === add) : undefined;
  const gymFirst = add ? gymById.get(add) : undefined;
  const group = sp.get("grupo");
  const player = sp.get("jugador");
  const input: SessionInput = {
    title: tpl?.name ?? "",
    category: groups.find((g) => g.id === group)?.category ?? "",
    goal: "",
    date: /^\d{4}-\d{2}-\d{2}$/.test(sp.get("fecha") ?? "") ? sp.get("fecha") : todayLocal(),
    items: fieldFirst ? [{ uid: uid(), exerciseId: fieldFirst.id, minutes: fieldFirst.minutes }] : [],
    gym: tpl ? tpl.items.map((i) => ({ uid: uid(), ...i })) : gymFirst ? [routineItem(gymFirst)] : [],
    period: tpl?.period ?? "",
    groupIds: group && groups.some((g) => g.id === group) ? [group] : [],
    playerIds: player && players.some((p) => p.id === player) ? [player] : [],
    kind: "training",
    rival: "",
    venue: "",
    result: "",
  };
  const gym = tipo === "gimnasio" || tipo === "ambos" || input.gym.length > 0;
  const parts = { field: tipo === "ambos" || (!gym && tipo !== "gimnasio") || input.items.length > 0, gym };
  return { input, exercises, groups, players, parts, editing: false, copied: false, usage, area };
}

const s0Owner = (x: SessionInput) => (x as { ownerId?: string }).ownerId;

const routineItem = (e: GymExercise): RoutineItem => ({ uid: uid(), exerciseId: e.id, sets: e.sets, reps: e.reps, load: e.load });

function move<T>(list: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

function RowButtons({ i, len, onMove, onRemove, name }: { i: number; len: number; onMove: (d: number) => void; onRemove: () => void; name: string }) {
  return (
    <div className="flex gap-1">
      <button className="btn-icon" onClick={() => onMove(-1)} disabled={i === 0} aria-label={`Subir ${name}`}>
        ↑
      </button>
      <button className="btn-icon" onClick={() => onMove(1)} disabled={i === len - 1} aria-label={`Bajar ${name}`}>
        ↓
      </button>
      <button className="btn-icon" onClick={onRemove} aria-label={`Quitar ${name}`}>
        ✕
      </button>
    </div>
  );
}

export default function SessionEdit() {
  const { input, exercises, groups, players, parts: initialParts, editing, copied, usage, area } = useLoaderData<typeof clientLoader>();
  const { profile } = useAppData();
  const by = useOwnerName()(s0Owner(input));
  const navigate = useNavigate();
  const byId = useMemo(() => new Map<string, Exercise>(exercises.map((e) => [e.id, e])), [exercises]);
  const [s, setS] = useState<SessionInput>(input);
  const [parts, setParts] = useState(initialParts);
  const [tab, setTab] = useState<Part>(initialParts.field ? "field" : "gym");
  const [q, setQ] = useState("");
  const [phase, setPhase] = useState<Phase | "">("");
  const [gcat, setGcat] = useState<GymCategory | "">("");
  const [msg, setMsg] = useState<string | null>(null);
  const [copyText, setCopyText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof SessionInput>(k: K, v: SessionInput[K]) => setS((x) => ({ ...x, [k]: v }));
  const setItems = (items: SessionItem[]) => set("items", items);
  const setGym = (gym: RoutineItem[]) => set("gym", gym);

  // Lo que se guarda: solo las partes elegidas.
  const out: SessionInput = { ...s, items: parts.field ? s.items : [], gym: parts.gym ? s.gym : [] };
  const fieldMin = out.items.reduce((t, i) => t + i.minutes, 0);
  const gymMin = routineMinutes(out.gym);
  const empty = !out.items.length && !out.gym.length;
  const cats = [...new Set([...profile.categories, ...CATEGORIES])];
  const activeTab: Part = parts[tab] ? tab : parts.field ? "field" : "gym";
  const n = norm(q);
  const byUse = <T extends { id: string }>(list: T[]) => list.map((e, i) => ({ e, i })).sort((a, b) => (usage[b.e.id] ?? 0) - (usage[a.e.id] ?? 0) || a.i - b.i).map((x) => x.e);
  const fieldOptions = byUse(exercises.filter((e) => (!phase || e.phase === phase) && (!n || norm(e.title).includes(n))));
  const gymOptions = byUse(allGymExercises().filter((e) => (!gcat || e.category === gcat) && (!n || norm(`${e.title} ${e.zones.map((z) => ZONES[z]).join(" ")}`).includes(n))));
  const inField = new Set(s.items.map((i) => i.exerciseId));
  const inGym = new Set(s.gym.map((i) => i.exerciseId));
  const used = (id: string) => (usage[id] ? ` · usado ${usage[id] === 1 ? "1 vez" : `${usage[id]} veces`}` : "");

  const counts = useMemo(() => {
    const c: Partial<Record<Zone, number>> = {};
    for (const it of s.gym) for (const z of gymById.get(it.exerciseId)?.zones ?? []) c[z] = (c[z] ?? 0) + 1;
    return c;
  }, [s.gym]);
  const missing = KEY_ZONES.filter((z) => !counts[z]);
  // Gimnasio con cargas para chicos: avisar.
  const youth = parts.gym && s.gym.length > 0 && groups.some((g) => s.groupIds.includes(g.id) && /sub-?\s?(6|8|10|12|14)\b|infantil|escuelita|baby/i.test(`${g.category} ${g.name}`));

  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg((x) => (x === m ? null : x)), 4000);
  };

  const togglePart = (p: Part) => {
    const next = { ...parts, [p]: !parts[p] };
    if (!next.field && !next.gym) return flash("El entrenamiento necesita al menos una parte.");
    setParts(next);
    if (next[p]) setTab(p);
  };

  const loadTemplate = (key: string) => {
    const t = GYM_TEMPLATES.find((x) => x.key === key);
    if (!t) return;
    if (s.gym.length && !window.confirm?.("¿Reemplazar la rutina actual por la plantilla?")) return;
    setS((x) => ({ ...x, gym: t.items.map((i) => ({ uid: uid(), ...i })), period: t.period, title: x.title || t.name }));
    flash(`Plantilla cargada: ${t.name}`);
  };

  const save = async () => {
    setBusy(true);
    try {
      const saved = await getStore().saveSession(out);
      setS((x) => ({ ...x, id: saved.id }));
      flash("Entrenamiento guardado.");
      if (!editing) navigate(`/app/sesiones/${saved.id}`, { replace: true });
    } catch (e) {
      flash(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const t = sessionText(out, byId, groups, players);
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
      <BackLink to="/app/sesiones">Sesiones</BackLink>
      <div className="mt-3 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">{editing ? (by ? `Entrenamiento de ${by}` : "Entrenamiento") : copied ? "Copia · revisá la fecha y guardá" : "Nuevo entrenamiento"}</p>
          <h1 className="text-4xl font-bold md:text-5xl">{s.title || "Sesión del día"}</h1>
        </div>
        <div className="actions w-full sm:w-auto">
          {editing && s.id && (
            <Link viewTransition to={`/app/sesiones/${s.id}/asistencia`} className="btn-primary">
              Tomar asistencia
            </Link>
          )}
          <button className="btn-ghost whitespace-nowrap" onClick={copy} disabled={empty}>
            <span className="sm:hidden">Copiar texto</span>
            <span className="hidden sm:inline">Copiar para WhatsApp</span>
          </button>
          <button className="btn-accent" onClick={save} disabled={busy}>
            {busy ? "Guardando…" : "Guardar"}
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
        {/* ------------------------------------------------ biblioteca --- */}
        <section className="order-2 lg:order-1">
          <h2 className="mb-3 text-2xl font-bold">Sumar ejercicios</h2>
          {parts.field && parts.gym && (
            <div className="mb-3 grid grid-cols-2 rounded-xl bg-paper-2 p-1" role="tablist" aria-label="Biblioteca">
              {(["field", "gym"] as Part[]).map((p) => (
                <button key={p} role="tab" aria-selected={activeTab === p} className={cx("rounded-lg py-2 font-semibold", activeTab === p ? "seg-on shadow-sm" : "text-soft")} onClick={() => setTab(p)}>
                  {p === "field" ? "Cancha" : "Gimnasio"}
                </button>
              ))}
            </div>
          )}
          <input className="field" type="search" id="ses-q" placeholder={activeTab === "gym" ? "Buscar: nórdico, core…" : "Buscar ejercicio"} aria-label="Buscar ejercicio" value={q} onChange={(e) => setQ(e.target.value)} />

          {activeTab === "field" ? (
            <>
              <div className="chip-row mt-3">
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
                {fieldOptions.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <Link viewTransition to={`/app/ejercicios/${e.id}`} className="font-semibold hover:underline">
                        {e.title}
                      </Link>
                      <div className="flex flex-wrap items-center gap-x-2 text-sm text-soft">
                        <PhaseTag phase={e.phase} /> · {e.minutes} min{e.ownerId ? " · Mío" : ""}{used(e.id)}
                      </div>
                    </div>
                    <button
                      className={cx("btn-icon text-xl", inField.has(e.id) && "border-pitch bg-pitch text-paper hover:border-pitch")}
                      onClick={() => {
                        setItems([...s.items, { uid: uid(), exerciseId: e.id, minutes: e.minutes }]);
                        flash(`Agregado: ${e.title}`);
                      }}
                      aria-label={inField.has(e.id) ? `${e.title} ya está; agregar otra vez` : `Agregar ${e.title}`}
                    >
                      {inField.has(e.id) ? "✓" : "+"}
                    </button>
                  </li>
                ))}
                {!fieldOptions.length && <li className="p-4 text-soft">No hay ejercicios con ese filtro.</li>}
              </ul>
            </>
          ) : (
            <>
              <div className="chip-row mt-3">
                <button className="chip" aria-pressed={gcat === ""} onClick={() => setGcat("")}>
                  Todos
                </button>
                {GYM_CATEGORY_KEYS.map((k) => (
                  <button key={k} className="chip gap-2" aria-pressed={gcat === k} onClick={() => setGcat(k)}>
                    <span className="size-2.5 rounded-full" style={{ background: GYM_CATEGORIES[k].color }} />
                    {GYM_CATEGORIES[k].name}
                  </button>
                ))}
              </div>
              <ul className="mt-4 divide-y divide-sand rounded-2xl bg-white">
                {gymOptions.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <Link viewTransition to={`/app/gimnasio/${e.id}`} className="font-semibold hover:underline">
                        {e.title}
                      </Link>
                      <div className="flex flex-wrap items-center gap-x-2 text-sm text-soft">
                        <GymTag category={e.category} /> · {e.sets} x {e.reps}{used(e.id)}
                      </div>
                    </div>
                    <button
                      className={cx("btn-icon text-xl", inGym.has(e.id) && "border-pitch bg-pitch text-paper hover:border-pitch")}
                      onClick={() => {
                        setGym([...s.gym, routineItem(e)]);
                        flash(`Agregado: ${e.title}`);
                      }}
                      aria-label={inGym.has(e.id) ? `${e.title} ya está; agregar otra vez` : `Agregar ${e.title}`}
                    >
                      {inGym.has(e.id) ? "✓" : "+"}
                    </button>
                  </li>
                ))}
                {!gymOptions.length && <li className="p-4 text-soft">No hay ejercicios con ese filtro.</li>}
              </ul>
            </>
          )}
        </section>

        {/* --------------------------------------------- entrenamiento --- */}
        <section className="order-1 flex flex-col gap-6 lg:order-2">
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
            {/* Elegir partes solo tiene sentido para quien hace cancha y gimnasio (o si la sesión ya trae las dos). */}
            {(area === "both" || (parts.field && parts.gym)) && (
            <div>
              <span className="label">Incluye</span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Partes del entrenamiento">
                <button className="chip" aria-pressed={parts.field} onClick={() => togglePart("field")}>
                  Cancha
                </button>
                <button className="chip" aria-pressed={parts.gym} onClick={() => togglePart("gym")}>
                  Gimnasio
                </button>
              </div>
            </div>
            )}
            <div>
              <span className="label">Para quién</span>
              <AssignPicker groups={groups} players={players} groupIds={s.groupIds} playerIds={s.playerIds} onChange={(v) => setS((x) => ({ ...x, ...v }))} />
              {youth && (
                <p className="mt-2 rounded-lg bg-gold/30 p-2 text-sm" role="note">
                  Ojo: asignás gimnasio a un grupo de chicos. Antes de los 15 priorizá técnica, peso corporal y juego, sin cargas máximas, y con supervisión.
                </p>
              )}
            </div>
          </div>

          {parts.field && (
            <div className="card flex flex-col gap-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-2xl font-bold">Cancha</h2>
                <span className="text-soft">
                  <b className="font-display text-3xl text-ink">{fieldMin}</b> min
                </span>
              </div>
              <div className="flex h-10 overflow-hidden rounded-lg bg-paper-2" aria-hidden="true">
                {s.items.map((it) => {
                  const e = byId.get(it.exerciseId);
                  const p = e ? PHASES[e.phase] : { color: "#999", text: "#fff" };
                  const w = fieldMin ? (it.minutes / fieldMin) * 100 : 0;
                  return (
                    <span key={it.uid} className="flex items-center justify-center border-r-2 border-white font-mono text-xs font-bold last:border-0" style={{ width: `${w}%`, background: p.color, color: p.text }}>
                      {w > 8 ? it.minutes : ""}
                    </span>
                  );
                })}
              </div>
              <ol className="divide-y divide-sand border-t border-sand">
                {s.items.map((it, i) => {
                  const e = byId.get(it.exerciseId);
                  const name = e?.title ?? "ejercicio";
                  return (
                    <li key={it.uid} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="size-3 flex-none rounded-full" style={{ background: e ? PHASES[e.phase].color : "#999" }} />
                      <div className="min-w-[11rem] flex-1">
                        <p className="font-semibold leading-tight">{e?.title ?? "Ejercicio borrado"}</p>
                        {e && <p className="text-sm text-soft">{PHASES[e.phase].name}</p>}
                      </div>
                      <label className="ml-6 flex items-center gap-2 text-sm text-soft sm:ml-0">
                        <input
                          className="field w-20 text-center"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={120}
                          id={`min-${it.uid}`}
                          aria-label={`Minutos de ${name}`}
                          value={it.minutes}
                          onChange={(ev) => setItems(s.items.map((x) => (x.uid === it.uid ? { ...x, minutes: Math.max(0, Math.min(120, Number(ev.target.value) || 0)) } : x)))}
                        />
                        min
                      </label>
                      <RowButtons i={i} len={s.items.length} name={name} onMove={(d) => setItems(move(s.items, i, d))} onRemove={() => setItems(s.items.filter((x) => x.uid !== it.uid))} />
                    </li>
                  );
                })}
              </ol>
              {!s.items.length && <p className="rounded-xl bg-paper p-4 text-soft">Sumá ejercicios de cancha desde la lista con el botón +.</p>}
            </div>
          )}

          {parts.gym && (
            <div className="card flex flex-col gap-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-2xl font-bold">Gimnasio</h2>
                <span className="text-soft">
                  ~<b className="font-display text-3xl text-ink">{gymMin}</b> min
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className="label">Momento de la temporada</span>
                  <select className="field" id="ses-period" value={s.period} onChange={(e) => set("period", e.target.value)}>
                    <option value="">Sin definir</option>
                    {SEASON_PERIODS.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="label">Cargar plantilla</span>
                  <select className="field" id="ses-tpl" value="" onChange={(e) => loadTemplate(e.target.value)}>
                    <option value="">Elegir…</option>
                    {GYM_TEMPLATES.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <ol className="divide-y divide-sand border-t border-sand">
                {s.gym.map((it, i) => {
                  const e = gymById.get(it.exerciseId);
                  const name = e?.title ?? "ejercicio";
                  const upd = (patch: Partial<RoutineItem>) => setGym(s.gym.map((x) => (x.uid === it.uid ? { ...x, ...patch } : x)));
                  return (
                    <li key={it.uid} className="flex flex-col gap-2 py-3">
                      <div className="flex items-center gap-3">
                        <span className="size-3 flex-none rounded-full" style={{ background: e ? GYM_CATEGORIES[e.category].color : "#999" }} />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold leading-tight">{e?.title ?? "Ejercicio borrado"}</p>
                          {e && <p className="text-sm text-soft">{GYM_CATEGORIES[e.category].name} · pausa {e.rest} s</p>}
                        </div>
                        <RowButtons i={i} len={s.gym.length} name={name} onMove={(d) => setGym(move(s.gym, i, d))} onRemove={() => setGym(s.gym.filter((x) => x.uid !== it.uid))} />
                      </div>
                      <div className="grid grid-cols-3 gap-2 pl-6">
                        <label>
                          <span className="sr-only">Series de {name}</span>
                          <input className="field px-2 text-center" type="number" inputMode="numeric" min={1} max={10} id={`sets-${it.uid}`} value={it.sets} onChange={(ev) => upd({ sets: Math.max(1, Math.min(10, Number(ev.target.value) || 1)) })} />
                        </label>
                        <label>
                          <span className="sr-only">Repeticiones de {name}</span>
                          <input className="field px-2 text-center" id={`reps-${it.uid}`} value={it.reps} onChange={(ev) => upd({ reps: ev.target.value })} placeholder="8 c/pierna" />
                        </label>
                        <label>
                          <span className="sr-only">Carga de {name}</span>
                          <input className="field px-2 text-center" id={`load-${it.uid}`} value={it.load} onChange={(ev) => upd({ load: ev.target.value })} placeholder="RPE 7" />
                        </label>
                      </div>
                      <p className="-mt-1 grid grid-cols-3 gap-2 pl-6 text-center text-[11px] text-mute" aria-hidden="true">
                        <span>series</span>
                        <span>repeticiones</span>
                        <span>carga</span>
                      </p>
                    </li>
                  );
                })}
              </ol>
                            {!s.gym.length && <p className="rounded-xl bg-paper p-4 text-soft">Sumá ejercicios de gimnasio desde la lista o cargá una plantilla.</p>}
              {s.gym.length > 0 && (
                <div className="grid items-center gap-4 rounded-xl bg-paper p-4 sm:grid-cols-[minmax(0,180px)_1fr]">
                  <BodyMap counts={counts} className="mx-auto h-auto w-full max-w-[180px]" label="Zonas que trabaja la rutina" />
                  <div className="flex flex-col gap-1.5 text-sm">
                    {ZONE_KEYS.filter((z) => counts[z]).map((z) => (
                      <div key={z} className="flex items-center gap-2">
                        <span className="w-24 flex-none">{ZONES[z]}</span>
                        <span className="h-2 rounded-full bg-orange" style={{ width: `${Math.min(100, counts[z]! * 25)}%` }} />
                        <span className="text-soft">{counts[z]}</span>
                      </div>
                    ))}
                    {missing.length > 0 && <p className="mt-2 font-medium text-rust">Falta trabajar: {missing.map((z) => ZONES[z].toLowerCase()).join(", ")}. Son zonas clave para prevenir lesiones en el futbolista.</p>}
                  </div>
                </div>
              )}
            </div>
          )}

          {editing && s.id && (
            <Link viewTransition to={`/app/sesiones/nueva?copiar=${s.id}`} className="btn-ghost self-start">
              Duplicar para otro día
            </Link>
          )}
          {editing && (
            <button
              className="self-start text-sm font-semibold text-rival hover:underline"
              onClick={async () => {
                if (!s.id || !window.confirm?.("¿Borrar este entrenamiento?")) return;
                await getStore().deleteSession(s.id);
                navigate("/app/sesiones");
              }}
            >
              Borrar entrenamiento
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
