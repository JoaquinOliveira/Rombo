import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/attendance";
import { gymById } from "~/lib/gym";
import { lastLoads, loadInputValue, normalizeLoad, sessionMinutes, setsText } from "~/lib/stats";
import { getStore, type LogInput } from "~/lib/store";
import { cx, formatDate, initials, todayLocal } from "~/lib/util";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [sessions, players, groups, logs] = await Promise.all([store.listSessions(), store.listPlayers(), store.listGroups(), store.listLogs()]);
  const session = sessions.find((x) => x.id === params.id);
  if (!session) throw new Response("No encontrada", { status: 404 });
  const roster = players.filter((p) => session.playerIds.includes(p.id) || session.groupIds.some((g) => p.groupIds.includes(g)));
  // Lo último que hizo cada uno en cada ejercicio, como referencia.
  const last = Object.fromEntries(roster.map((p) => [p.id, Object.fromEntries(lastLoads(p.id, sessions, logs, session.id))]));
  return { session, roster, groups, logs: logs.filter((l) => l.sessionId === session.id), last };
}

/** Lo que el entrenador anota de cada jugador en esta sesión. */
interface Row {
  here: boolean;
  rpe: number | null;
  minutes: number;
  /** Por ítem de la rutina: series, repeticiones y kilos reales. */
  gym: Record<string, { sets: string; reps: string; kg: string }>;
}

const RPE_HINT = ["", "muy suave", "suave", "suave", "moderado", "moderado", "exigente", "exigente", "muy exigente", "muy exigente", "al máximo"];

/**
 * Asistencia: el entrenador confirma, jugador por jugador, si vino, cuánto le costó,
 * cuántos minutos hizo y, en el gimnasio, series, repeticiones y kilos. Es el único que registra;
 * el jugador lo ve en su link.
 */
export default function Attendance({ loaderData }: Route.ComponentProps) {
  const { session: s, roster, groups, logs, last } = loaderData;
  const navigate = useNavigate();
  const byPlayer = new Map(logs.map((l) => [l.playerId, l]));
  const planned = sessionMinutes(s) || 90;
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      roster.map((p) => {
        const l = byPlayer.get(p.id);
        const gym = Object.fromEntries(
          s.gym.map((it) => {
            const w = l?.work?.[it.uid];
            return [it.uid, { sets: String(w?.sets ?? it.sets), reps: w?.reps ?? it.reps, kg: loadInputValue(l?.loads[it.uid] ?? "") }];
          }),
        );
        return [p.id, { here: l?.done ?? true, rpe: l?.rpe ?? null, minutes: l?.minutes ?? planned, gym }];
      }),
    ),
  );
  const [date, setDate] = useState<string>(logs[0]?.date ?? (s.date && s.date <= todayLocal() ? s.date : todayLocal()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(roster[0]?.id ?? null);
  const gName = new Map(groups.map((g) => [g.id, g]));
  const here = roster.filter((p) => rows[p.id]!.here);
  const missing = here.filter((p) => !rows[p.id]!.rpe);

  const upd = (pid: string, patch: Partial<Row>) => setRows((x) => ({ ...x, [pid]: { ...x[pid]!, ...patch } }));
  const updGym = (pid: string, uid: string, patch: Partial<Row["gym"][string]>) =>
    setRows((x) => ({ ...x, [pid]: { ...x[pid]!, gym: { ...x[pid]!.gym, [uid]: { ...x[pid]!.gym[uid]!, ...patch } } } }));
  const allTo = (patch: Partial<Row>) => setRows((x) => Object.fromEntries(Object.entries(x).map(([k, r]) => [k, r.here || "here" in patch ? { ...r, ...patch } : r])));
  const repeatLast = (pid: string) => {
    const g = { ...rows[pid]!.gym };
    for (const it of s.gym) {
      const l = last[pid]?.[it.exerciseId];
      if (!l) continue;
      g[it.uid] = { sets: l.sets ? String(l.sets) : g[it.uid]!.sets, reps: l.reps || g[it.uid]!.reps, kg: g[it.uid]!.kg || loadInputValue(l.load) };
    }
    upd(pid, { gym: g });
  };

  const save = async () => {
    if (missing.length) {
      setError(`Falta el esfuerzo de ${missing.map((p) => p.name.split(" ")[0]).join(", ")}.`);
      setOpen(missing[0]!.id);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const list: LogInput[] = roster.map((p) => {
        const r = rows[p.id]!;
        const prev = byPlayer.get(p.id);
        const loads: Record<string, string> = {};
        const work: LogInput["work"] = {};
        if (r.here)
          for (const it of s.gym) {
            const g = r.gym[it.uid]!;
            const kg = normalizeLoad(g.kg);
            if (kg) loads[it.uid] = kg;
            const sets = Number(g.sets) || null;
            if (sets || g.reps.trim()) work[it.uid] = { sets, reps: g.reps.trim() };
          }
        return { id: prev?.id, sessionId: s.id, playerId: p.id, date, done: r.here, rpe: r.here ? r.rpe : null, minutes: r.here ? r.minutes : null, notes: prev?.notes ?? "", loads, work };
      });
      await getStore().saveLogs(list);
      navigate("/app/estadisticas");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <Link to={`/app/sesiones/${s.id}`} className="text-sm font-semibold text-soft hover:text-ink">
          ← Volver a la sesión
        </Link>
        <p className="eyebrow mt-3">Asistencia</p>
        <h1 className="text-4xl font-bold">{s.title || "Entrenamiento"}</h1>
        <p className="text-soft">{[formatDate(s.date), s.goal].filter(Boolean).join(" · ")}</p>
      </div>

      {!roster.length ? (
        <p className="rounded-2xl bg-white p-4 text-soft">
          Esta sesión no está asignada a nadie.{" "}
          <Link to={`/app/sesiones/${s.id}`} className="font-semibold text-rust">
            Asignala a un grupo
          </Link>{" "}
          para tomar asistencia.
        </p>
      ) : (
        <>
          <section className="card flex flex-wrap items-end gap-4">
            <p className="w-full font-display text-xl font-bold">
              Vinieron {here.length} de {roster.length}
            </p>
            <label className="flex items-center gap-2">
              <span className="label mb-0">Fecha</span>
              <input className="field w-auto" type="date" id="att-date" max={todayLocal()} value={date} onChange={(e) => setDate(e.target.value || todayLocal())} />
            </label>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <button className="font-semibold text-rust" onClick={() => allTo({ here: true })}>
                Vinieron todos
              </button>
              <label className="flex items-center gap-2 font-semibold text-soft">
                Esfuerzo de todos
                <select className="field h-9 w-20 py-0" id="att-rpe-all" value="" onChange={(e) => e.target.value && allTo({ rpe: Number(e.target.value) })}>
                  <option value="">–</option>
                  {Array.from({ length: 10 }, (_, i) => (
                    <option key={i + 1}>{i + 1}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="w-full text-xs text-soft">Después ajustá a cada uno: el esfuerzo es lo que cada jugador te dice que le costó, de 1 a 10.</p>
          </section>

          <ul className="flex flex-col gap-3">
            {roster.map((p) => {
              const r = rows[p.id]!;
              const g = p.groupIds.map((x) => gName.get(x)).find(Boolean);
              const isOpen = open === p.id && r.here;
              const hasLast = s.gym.some((it) => last[p.id]?.[it.exerciseId]);
              return (
                <li key={p.id} className={cx("card p-3", !r.here && "opacity-70")} data-player={p.id}>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-pressed={r.here}
                      aria-label={`${p.name}: ${r.here ? "presente" : "ausente"}`}
                      onClick={() => upd(p.id, { here: !r.here })}
                      className={cx("grid size-11 flex-none place-items-center rounded-full font-display font-bold", r.here ? "bg-pitch text-paper" : "bg-paper-2 text-soft")}
                    >
                      {r.here ? "✓" : initials(p.name)}
                    </button>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : p.id)} disabled={!r.here} aria-expanded={isOpen}>
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="block truncate text-xs text-soft">
                        {r.here ? [r.rpe ? `esfuerzo ${r.rpe}/10` : "falta el esfuerzo", `${r.minutes} min`].join(" · ") : "Ausente"}
                        {g ? ` · ${g.name}` : ""}
                      </span>
                    </button>
                    {r.here && (
                      <span className={cx("flex-none text-sm font-semibold", r.rpe ? "text-soft" : "text-rust")} aria-hidden="true">
                        {isOpen ? "▲" : "▼"}
                      </span>
                    )}
                  </div>

                  {isOpen && (
                    <div className="mt-3 flex flex-col gap-4 border-t border-sand pt-3">
                      <fieldset>
                        <legend className="label">¿Cuánto le costó? {r.rpe ? <span className="font-normal text-soft">({RPE_HINT[r.rpe]})</span> : null}</legend>
                        <div className="grid grid-cols-10 gap-1">
                          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                            <button key={n} type="button" aria-pressed={r.rpe === n} onClick={() => upd(p.id, { rpe: n })} className={cx("h-10 rounded-lg font-display font-bold", r.rpe === n ? "bg-ink text-paper" : "bg-paper-2 hover:bg-sand")}>
                              {n}
                            </button>
                          ))}
                        </div>
                      </fieldset>
                      <label className="flex items-center gap-3">
                        <span className="label mb-0">Minutos</span>
                        <input className="field w-24 text-center" type="number" inputMode="numeric" id={`min-${p.id}`} min={0} max={600} value={r.minutes} onChange={(e) => upd(p.id, { minutes: Math.max(0, Math.min(600, Number(e.target.value) || 0)) })} />
                      </label>
                      {s.gym.length > 0 && (
                        <div>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="label mb-0">Gimnasio</p>
                            {hasLast && (
                              <button type="button" className="text-sm font-semibold text-rust" onClick={() => repeatLast(p.id)}>
                                Igual que la vez pasada
                              </button>
                            )}
                          </div>
                          <div className="flex flex-col gap-2">
                            {s.gym.map((it) => {
                              const e = gymById.get(it.exerciseId);
                              const prev = last[p.id]?.[it.exerciseId];
                              const v = r.gym[it.uid]!;
                              const name = e?.title ?? "el ejercicio";
                              return (
                                <div key={it.uid} className="rounded-xl bg-paper p-2">
                                  <p className="text-sm font-medium">
                                    {e?.title ?? "Ejercicio"}{" "}
                                    <span className="text-xs font-normal text-soft">
                                      plan {it.sets} x {it.reps}
                                      {prev ? ` · antes ${[setsText(prev.sets, prev.reps), prev.load].filter(Boolean).join(" · ")}` : ""}
                                    </span>
                                  </p>
                                  <div className="mt-1 grid grid-cols-[4rem_minmax(0,1fr)_6rem] items-center gap-2">
                                    <input className="field px-2 text-center" inputMode="numeric" id={`sets-${p.id}-${it.uid}`} aria-label={`Series de ${p.name} en ${name}`} value={v.sets} onChange={(ev) => updGym(p.id, it.uid, { sets: ev.target.value.replace(/\D/g, "").slice(0, 2) })} />
                                    <input className="field px-2" id={`reps-${p.id}-${it.uid}`} aria-label={`Repeticiones de ${p.name} en ${name}`} value={v.reps} onChange={(ev) => updGym(p.id, it.uid, { reps: ev.target.value.slice(0, 40) })} placeholder="reps" />
                                    <span className="relative">
                                      <input className="field pr-8 text-right" inputMode="decimal" id={`kg-${p.id}-${it.uid}`} aria-label={`Kilos de ${p.name} en ${name}`} value={v.kg} placeholder={prev?.load ? loadInputValue(prev.load) : "–"} onChange={(ev) => updGym(p.id, it.uid, { kg: ev.target.value })} />
                                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-mute">kg</span>
                                    </span>
                                  </div>
                                  <p className="mt-0.5 grid grid-cols-[4rem_minmax(0,1fr)_6rem] gap-2 text-[11px] text-mute" aria-hidden="true">
                                    <span className="text-center">series</span>
                                    <span>repeticiones</span>
                                    <span className="text-right">kilos</span>
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {roster.indexOf(p) < roster.length - 1 && (
                        <button
                          type="button"
                          className="btn-ghost self-end"
                          onClick={() => {
                            const nextP = roster.slice(roster.indexOf(p) + 1).find((x) => rows[x.id]!.here);
                            setOpen(nextP?.id ?? null);
                          }}
                        >
                          Siguiente jugador →
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {error && (
            <p className="text-sm font-medium text-rival" role="alert">
              {error}
            </p>
          )}
          <button className="btn-accent sticky bottom-20 w-full md:bottom-4" disabled={busy} onClick={save}>
            {busy ? "Guardando…" : "Guardar asistencia"}
          </button>
        </>
      )}
    </div>
  );
}
