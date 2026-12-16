import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/attendance";
import { sessionMinutes } from "~/lib/stats";
import { getStore, type LogInput } from "~/lib/store";
import { cx, formatDate, initials, todayLocal } from "~/lib/util";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [session, players, groups, logs] = await Promise.all([store.getSession(params.id), store.listPlayers(), store.listGroups(), store.listLogs()]);
  if (!session) throw new Response("No encontrada", { status: 404 });
  const roster = players.filter((p) => session.playerIds.includes(p.id) || session.groupIds.some((g) => p.groupIds.includes(g)));
  return { session, roster, groups, logs: logs.filter((l) => l.sessionId === session.id) };
}

/**
 * Asistencia en la cancha: el entrenador marca quién vino y cuánto costó (un número para todos).
 * Así hay estadísticas aunque los jugadores nunca abran su link.
 */
export default function Attendance({ loaderData }: Route.ComponentProps) {
  const { session: s, roster, groups, logs } = loaderData;
  const navigate = useNavigate();
  const byPlayer = new Map(logs.map((l) => [l.playerId, l]));
  // Lo que cargó el propio jugador no se pisa.
  const own = (id: string) => byPlayer.get(id)?.source === "player";
  const [present, setPresent] = useState<Record<string, boolean>>(() => Object.fromEntries(roster.map((p) => [p.id, byPlayer.get(p.id)?.done ?? true])));
  const first = logs.find((l) => l.source === "coach" && l.done);
  const [rpe, setRpe] = useState<number>(first?.rpe ?? 6);
  const [minutes, setMinutes] = useState<number>(first?.minutes ?? (sessionMinutes(s) || 90));
  const [date, setDate] = useState<string>(first?.date ?? (s.date && s.date <= todayLocal() ? s.date : todayLocal()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = roster.filter((p) => present[p.id]).length;
  const gName = new Map(groups.map((g) => [g.id, g]));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const list: LogInput[] = roster
        .filter((p) => !own(p.id))
        .map((p) => {
          const prev = byPlayer.get(p.id);
          const here = !!present[p.id];
          return { id: prev?.id, sessionId: s.id, playerId: p.id, date, done: here, rpe: here ? rpe : null, minutes: here ? minutes : null, notes: prev?.notes ?? "", loads: prev?.loads ?? {} };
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
                const mine = own(p.id);
                const on = !!present[p.id];
                const g = p.groupIds.map((x) => gName.get(x)).find(Boolean);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={mine}
                      aria-pressed={on}
                      onClick={() => setPresent({ ...present, [p.id]: !on })}
                      className={cx("flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left", on ? "border-pitch bg-pitch/10" : "border-sand bg-white opacity-70", mine && "cursor-default")}
                    >
                      <span className={cx("grid size-10 flex-none place-items-center rounded-full font-display font-bold", on ? "bg-pitch text-paper" : "bg-paper-2 text-soft")}>{on ? "✓" : initials(p.name)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{p.name}</span>
                        <span className="block truncate text-xs text-soft">
                          {mine ? `Lo registró él · ${byPlayer.get(p.id)!.done ? `${byPlayer.get(p.id)!.rpe ?? "–"}/10` : "no lo hizo"}` : on ? "Presente" : "Ausente"}
                          {g && !mine ? ` · ${g.name}` : ""}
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
