import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/attendance";
import { gymById } from "~/lib/gym";
import { lastLoads, loadInputValue, normalizeLoad, sessionMinutes } from "~/lib/stats";
import { getStore, type LogInput } from "~/lib/store";
import { cx, formatDate, initials, todayLocal } from "~/lib/util";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [sessions, players, groups, logs] = await Promise.all([store.listSessions(), store.listPlayers(), store.listGroups(), store.listLogs()]);
  const session = sessions.find((x) => x.id === params.id);
  if (!session) throw new Response("No encontrada", { status: 404 });
  const roster = players.filter((p) => session.playerIds.includes(p.id) || session.groupIds.some((g) => p.groupIds.includes(g)));
  // Lo último que levantó cada uno en cada ejercicio, como referencia.
  const last = Object.fromEntries(roster.map((p) => [p.id, Object.fromEntries(lastLoads(p.id, sessions, logs, session.id))]));
  return { session, roster, groups, logs: logs.filter((l) => l.sessionId === session.id), last };
}

/**
 * Asistencia en la cancha: el entrenador marca quién vino y cuánto costó (un número para todos).
 * El entrenador es el único que confirma: presencia, esfuerzo y pesos. El jugador lo ve en su link.
 */
export default function Attendance({ loaderData }: Route.ComponentProps) {
  const { session: s, roster, groups, logs, last } = loaderData;
  const navigate = useNavigate();
  const byPlayer = new Map(logs.map((l) => [l.playerId, l]));
  const [present, setPresent] = useState<Record<string, boolean>>(() => Object.fromEntries(roster.map((p) => [p.id, byPlayer.get(p.id)?.done ?? true])));
  const first = logs.find((l) => l.done);
  const [rpe, setRpe] = useState<number>(first?.rpe ?? 6);
  const [minutes, setMinutes] = useState<number>(first?.minutes ?? (sessionMinutes(s) || 90));
  const [date, setDate] = useState<string>(first?.date ?? (s.date && s.date <= todayLocal() ? s.date : todayLocal()));
  // Pesos por jugador y por ejercicio de la rutina (clave: uid del ítem).
  const [loads, setLoads] = useState<Record<string, Record<string, string>>>(() =>
    Object.fromEntries(roster.map((p) => [p.id, Object.fromEntries(Object.entries(byPlayer.get(p.id)?.loads ?? {}).map(([k, v]) => [k, loadInputValue(v)]))])),
  );
  const setLoad = (pid: string, uid: string, v: string) => setLoads((x) => ({ ...x, [pid]: { ...x[pid], [uid]: v } }));
  const repeatLast = (pid: string) => {
    const next: Record<string, string> = { ...loads[pid] };
    for (const it of s.gym) {
      const l = last[pid]?.[it.exerciseId];
      if (l && !next[it.uid]) next[it.uid] = loadInputValue(l.load);
    }
    setLoads((x) => ({ ...x, [pid]: next }));
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = roster.filter((p) => present[p.id]).length;
  const gName = new Map(groups.map((g) => [g.id, g]));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const cleanLoads = (pid: string) =>
        Object.fromEntries(
          Object.entries(loads[pid] ?? {})
            .map(([k, v]) => [k, normalizeLoad(v)] as const)
            .filter(([, v]) => v),
        );
      const list: LogInput[] = roster.map((p) => {
          const prev = byPlayer.get(p.id);
          const here = !!present[p.id];
          return { id: prev?.id, sessionId: s.id, playerId: p.id, date, done: here, rpe: here ? rpe : null, minutes: here ? minutes : null, notes: prev?.notes ?? "", loads: here ? cleanLoads(p.id) : {} };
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
          <section className="card flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">
                Vinieron {count} de {roster.length}
              </h2>
              <div className="flex gap-2 text-sm">
                <button className="font-semibold text-rust" onClick={() => setPresent(Object.fromEntries(roster.map((p) => [p.id, true])))}>
                  Todos
                </button>
                <button className="font-semibold text-soft" onClick={() => setPresent(Object.fromEntries(roster.map((p) => [p.id, false])))}>
                  Ninguno
                </button>
              </div>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {roster.map((p) => {
                const on = !!present[p.id];
                const g = p.groupIds.map((x) => gName.get(x)).find(Boolean);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPresent({ ...present, [p.id]: !on })}
                      className={cx("flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left", on ? "border-pitch bg-pitch/10" : "border-sand bg-white opacity-70")}
                    >
                      <span className={cx("grid size-10 flex-none place-items-center rounded-full font-display font-bold", on ? "bg-pitch text-paper" : "bg-paper-2 text-soft")}>{on ? "✓" : initials(p.name)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{p.name}</span>
                        <span className="block truncate text-xs text-soft">
                          {on ? "Presente" : "Ausente"}
                          {g ? ` · ${g.name}` : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card flex flex-col gap-4">
            <fieldset>
              <legend className="label">¿Cuánto costó la práctica? (1 = muy suave, 10 = al máximo)</legend>
              <div className="grid grid-cols-10 gap-1">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button key={n} type="button" aria-pressed={rpe === n} onClick={() => setRpe(n)} className={cx("h-11 rounded-lg font-display text-lg font-bold", rpe === n ? "bg-ink text-paper" : "bg-paper-2 hover:bg-sand")}>
                    {n}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-soft">Lo ideal es preguntarle a 2 o 3 jugadores y promediar. Se usa para la carga de todos los presentes.</p>
            </fieldset>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-3">
                <span className="label mb-0">Minutos</span>
                <input className="field w-24 text-center" type="number" inputMode="numeric" id="att-min" min={0} max={600} value={minutes} onChange={(e) => setMinutes(Math.max(0, Math.min(600, Number(e.target.value) || 0)))} />
              </label>
              <label className="flex items-center gap-3">
                <span className="label mb-0">Fecha</span>
                <input className="field w-auto" type="date" id="att-date" max={todayLocal()} value={date} onChange={(e) => setDate(e.target.value || todayLocal())} />
              </label>
            </div>
          </section>

          {s.gym.length > 0 && (
            <section className="card flex flex-col gap-4">
              <div>
                <h2 className="text-xl font-bold">Pesos del gimnasio</h2>
                <p className="text-sm text-soft">Lo que levantó cada uno. Queda en su registro y en su progreso. En gris, lo que hizo la vez anterior.</p>
              </div>
              <ul className="flex flex-col gap-4">
                {roster
                  .filter((p) => present[p.id])
                  .map((p) => {
                    const hasLast = s.gym.some((it) => last[p.id]?.[it.exerciseId]);
                    return (
                      <li key={p.id} className="rounded-xl bg-paper p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="font-semibold">{p.name}</p>
                          {hasLast && (
                            <button type="button" className="text-sm font-semibold text-rust" onClick={() => repeatLast(p.id)}>
                              Igual que la vez pasada
                            </button>
                          )}
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {s.gym.map((it) => {
                            const e = gymById.get(it.exerciseId);
                            const prev = last[p.id]?.[it.exerciseId];
                            return (
                              <label key={it.uid} className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-2 text-sm">
                                <span className="min-w-0">
                                  <span className="block truncate font-medium">{e?.title ?? "Ejercicio"}</span>
                                  <span className="block text-xs text-soft">
                                    {it.sets} x {it.reps}
                                    {prev ? ` · antes ${prev.load}` : ""}
                                  </span>
                                </span>
                                <span className="relative">
                                  <input
                                    className="field pr-8 text-right"
                                    id={`kg-${p.id}-${it.uid}`}
                                    inputMode="decimal"
                                    aria-label={`Peso de ${p.name} en ${e?.title ?? "el ejercicio"}`}
                                    value={loads[p.id]?.[it.uid] ?? ""}
                                    placeholder={prev ? loadInputValue(prev.load) : "–"}
                                    onChange={(ev) => setLoad(p.id, it.uid, ev.target.value)}
                                  />
                                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-mute">kg</span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </section>
          )}

          {error && (
            <p className="text-sm font-medium text-rival" role="alert">
              {error}
            </p>
          )}
          <button className="btn-accent w-full" disabled={busy} onClick={save}>
            {busy ? "Guardando…" : "Guardar asistencia"}
          </button>
        </>
      )}
    </div>
  );
}
