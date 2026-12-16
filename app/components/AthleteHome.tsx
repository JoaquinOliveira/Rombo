import { useState } from "react";
import { KindBadges } from "./GymBits";
import { Stat, WeekBars } from "./Charts";
import { PHASES } from "~/lib/catalog";
import { gymById } from "~/lib/gym";
import { sessionMinutes, sessionsFor, weeklyLoads, playerStats } from "~/lib/stats";
import type { LogInput } from "~/lib/store";
import type { Exercise, Notice, Player, TrainingSession, WorkoutLog } from "~/lib/types";
import { cx, formatDate, todayLocal } from "~/lib/util";

const RPE_TEXT = ["", "Muy suave", "Suave", "Suave", "Moderado", "Moderado", "Exigente", "Exigente", "Muy exigente", "Muy exigente", "Al máximo"];

function LogForm({ s, player, log, onSave, onCancel }: { s: TrainingSession; player: Player; log?: WorkoutLog; onSave: (l: LogInput) => Promise<void>; onCancel: () => void }) {
  const [rpe, setRpe] = useState<number | null>(log?.rpe ?? null);
  const [minutes, setMinutes] = useState<number>(log?.minutes ?? sessionMinutes(s));
  const [notes, setNotes] = useState(log?.notes ?? "");
  const [loads, setLoads] = useState<Record<string, string>>(log?.loads ?? {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (done: boolean) => {
    if (done && !rpe) return setError("Marcá cuánto te costó, del 1 al 10.");
    setBusy(true);
    setError(null);
    try {
      await onSave({ id: log?.id, sessionId: s.id, playerId: player.id, date: log?.date ?? (s.date && s.date <= todayLocal() ? s.date : todayLocal()), done, rpe: done ? rpe : null, minutes: done ? minutes : null, notes, loads });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 flex flex-col gap-4 border-t border-sand pt-4">
      <fieldset>
        <legend className="label">¿Cuánto te costó? (1 = nada, 10 = al máximo)</legend>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" aria-pressed={rpe === n} onClick={() => setRpe(n)} className={cx("h-11 rounded-lg font-display text-lg font-bold", rpe === n ? "bg-ink text-paper" : "bg-paper-2 hover:bg-sand")}>
              {n}
            </button>
          ))}
        </div>
        <p className="mt-1 h-5 text-sm text-soft">{rpe ? RPE_TEXT[rpe] : ""}</p>
      </fieldset>
      <label className="flex items-center gap-3">
        <span className="label mb-0">Minutos</span>
        <input className="field w-24 text-center" type="number" inputMode="numeric" min={0} max={600} id={`log-min-${s.id}`} value={minutes} onChange={(e) => setMinutes(Math.max(0, Math.min(600, Number(e.target.value) || 0)))} />
      </label>
      {s.gym.length > 0 && (
        <div>
          <p className="label">Peso que usaste (opcional)</p>
          <div className="flex flex-col gap-2">
            {s.gym.map((it) => {
              const e = gymById.get(it.exerciseId);
              return (
                <label key={it.uid} className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-2 text-sm">
                  <span>
                    {e?.title ?? "Ejercicio"} <span className="text-soft">· {it.sets} x {it.reps}</span>
                  </span>
                  <input className="field" id={`load-${s.id}-${it.uid}`} value={loads[it.uid] ?? ""} onChange={(ev) => setLoads({ ...loads, [it.uid]: ev.target.value })} placeholder="Ej.: 60 kg" />
                </label>
              );
            })}
          </div>
        </div>
      )}
      <label>
        <span className="label">Comentario para el profe (opcional)</span>
        <input className="field" id={`log-notes-${s.id}`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: me molestó el isquio derecho" />
      </label>
      {error && (
        <p className="text-sm font-medium text-rival" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="btn-accent" disabled={busy} onClick={() => save(true)}>
          {busy ? "Guardando…" : "Listo, lo hice"}
        </button>
        <button className="btn-ghost" disabled={busy} onClick={() => save(false)}>
          No lo pude hacer
        </button>
        <button className="btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function HowTo({ steps, keys }: { steps: string[]; keys: string[] }) {
  return (
    <details className="mt-0.5">
      <summary className="cursor-pointer text-xs font-semibold text-rust">Cómo se hace</summary>
      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-soft">
        {steps.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
      {keys.length > 0 && <p className="mt-1 text-xs text-soft">Claves: {keys.join(" · ")}</p>}
    </details>
  );
}

export function NoticeList({ notices }: { notices: Notice[] }) {
  if (!notices.length) return null;
  return (
    <section aria-label="Avisos" className="flex flex-col gap-2">
      {notices.slice(0, 3).map((n) => (
        <div key={n.id} className="rounded-2xl border-l-4 border-orange bg-white p-4">
          <p className="eyebrow mb-1">Aviso · {formatDate(n.createdAt.slice(0, 10))}</p>
          <p className="whitespace-pre-line">{n.body}</p>
        </div>
      ))}
    </section>
  );
}

function SessionCard({ s, player, log, exercises, onSave }: { s: TrainingSession; player: Player; log?: WorkoutLog; exercises: Map<string, Exercise>; onSave: (l: LogInput) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(!log);
  return (
    <li className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <KindBadges field={s.items.length > 0} gym={s.gym.length > 0} />
          <p className="mt-1.5 font-display text-xl font-bold leading-tight">{s.title || "Entrenamiento"}</p>
          <p className="text-sm text-soft">{[formatDate(s.date), `${sessionMinutes(s)} min`, s.goal].filter(Boolean).join(" · ")}</p>
        </div>
        {log ? (
          <span className={cx("rounded-full px-3 py-1 text-sm font-semibold", log.done ? "bg-pitch text-paper" : "bg-paper-2 text-soft")}>{log.done ? `Hecho · ${log.rpe}/10` : "No lo hizo"}</span>
        ) : null}
      </div>
      <button className="mt-2 text-sm font-semibold text-rust" onClick={() => setShow((x) => !x)} aria-expanded={show}>
        {show ? "Ocultar detalle" : "Ver detalle"}
      </button>
      {show && (
        <div className="mt-3 flex flex-col gap-3 text-sm">
          {s.items.length > 0 && (
            <div>
              <p className="eyebrow mb-1">Cancha</p>
              <ol className="list-decimal space-y-0.5 pl-5">
                {s.items.map((it) => {
                  const e = exercises.get(it.exerciseId);
                  return (
                    <li key={it.uid}>
                      {e?.title ?? "Ejercicio"} · {it.minutes} min {e && <span className="text-soft">({PHASES[e.phase].name})</span>}
                      {e && e.steps.length > 0 && <HowTo steps={e.steps} keys={e.keys} />}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          {s.gym.length > 0 && (
            <div>
              <p className="eyebrow mb-1">Gimnasio{s.period && ` · ${s.period}`}</p>
              <ol className="list-decimal space-y-0.5 pl-5">
                {s.gym.map((it) => {
                  const e = gymById.get(it.exerciseId);
                  return (
                    <li key={it.uid}>
                      <b>{e?.title ?? "Ejercicio"}</b>: {it.sets} x {it.reps}
                      {it.load && it.load !== "—" ? ` · ${it.load}` : ""}
                      {e && <span className="text-soft"> · pausa {e.rest} s</span>}
                      {e && e.steps.length > 0 && <HowTo steps={e.steps} keys={e.keys} />}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          {log?.notes && <p className="rounded-lg bg-paper p-2">“{log.notes}”</p>}
        </div>
      )}
      {open ? (
        <LogForm
          s={s}
          player={player}
          log={log}
          onCancel={() => setOpen(false)}
          onSave={async (l) => {
            await onSave(l);
            setOpen(false);
            setShow(false);
          }}
        />
      ) : (
        <button className={cx("mt-4 w-full", log ? "btn-ghost" : "btn-primary")} onClick={() => setOpen(true)}>
          {log ? "Editar registro" : "Registrar entrenamiento"}
        </button>
      )}
    </li>
  );
}

/** Lo que ve el jugador: su plan, registrar lo que hizo y sus números. */
export function AthleteHome({
  player,
  coachName,
  sessions,
  logs,
  exercises,
  notices = [],
  onSave,
}: {
  player: Player;
  coachName: string;
  sessions: TrainingSession[];
  logs: WorkoutLog[];
  exercises: Map<string, Exercise>;
  notices?: Notice[];
  onSave: (l: LogInput) => Promise<void>;
}) {
  const [all, setAll] = useState(false);
  const today = todayLocal();
  const mine = sessionsFor(player, sessions).sort((a, b) => (b.date ?? "9").localeCompare(a.date ?? "9"));
  const byLog = new Map(logs.filter((l) => l.playerId === player.id).map((l) => [l.sessionId, l]));
  const st = playerStats(player, sessions, logs, today);
  const todo = mine.filter((s) => !byLog.has(s.id)).sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
  const past = mine.filter((s) => byLog.has(s.id));
  const monthDone = logs.filter((l) => l.playerId === player.id && l.done && l.date.slice(0, 7) === today.slice(0, 7)).length;
  return (
    <div className="flex flex-col gap-8">
      <section className="rounded-3xl bg-ink p-6 text-paper md:p-8">
        <p className="eyebrow text-orange">Plan de {coachName}</p>
        <h1 className="mt-2 text-4xl font-bold md:text-5xl">Hola, {player.name.split(" ")[0]}.</h1>
        <p className="mt-2 text-paper/80">{todo.length ? (todo.length === 1 ? "Tenés 1 entrenamiento para hacer." : `Tenés ${todo.length} entrenamientos para hacer.`) : "Estás al día."}</p>
      </section>
      <NoticeList notices={notices} />
      <section className="grid grid-cols-3 gap-3">
        <Stat value={st.streak} label={st.streak === 1 ? "semana seguida" : "semanas seguidas"} />
        <Stat value={monthDone} label="hechos este mes" />
        <Stat value={st.adherence === null ? "–" : `${st.adherence}%`} label="cumplimiento" hint="últimos 28 días" />
      </section>
      <section>
        <h2 className="mb-3 text-2xl font-bold">Para hacer</h2>
        {todo.length ? (
          <ul className="flex flex-col gap-3">
            {todo.map((s) => (
              <SessionCard key={s.id} s={s} player={player} exercises={exercises} onSave={onSave} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-white p-4 text-soft">No tenés nada pendiente. Cuando tu entrenador te asigne algo, aparece acá.</p>
        )}
      </section>
      <section className="card">
        <WeekBars weeks={weeklyLoads(logs.filter((l) => l.playerId === player.id), today, 8)} label="Tu carga por semana" />
      </section>
      {past.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Registrados</h2>
          <ul className="flex flex-col gap-3">
            {past.slice(0, all ? undefined : 5).map((s) => (
              <SessionCard key={s.id} s={s} player={player} log={byLog.get(s.id)} exercises={exercises} onSave={onSave} />
            ))}
          </ul>
          {past.length > 5 && !all && (
            <button className="btn-ghost mt-3 w-full" onClick={() => setAll(true)}>
              Ver anteriores ({past.length - 5})
            </button>
          )}
        </section>
      )}
      <p className="text-xs text-mute">Si algo te duele, pará y avisale a tu entrenador. Las cargas son orientativas: no reemplazan el control médico.</p>
    </div>
  );
}
