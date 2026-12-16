import { useState } from "react";
import { SessionBadges } from "./GymBits";
import { Spark, Stat, WeekBars } from "./Charts";
import { TestResults } from "./PlayerBits";
import { matchLine } from "~/lib/session-text";
import { PHASES } from "~/lib/catalog";
import { gymById } from "~/lib/gym";
import {
  gymProgress,
  loadSummary,
  playerStats,
  sessionMinutes,
  sessionsFor,
  weeklyLoads,
} from "~/lib/stats";
import type {
  Exercise,
  FitnessTest,
  Notice,
  Player,
  TrainingSession,
  WorkoutLog,
} from "~/lib/types";
import { cx, formatDate, todayLocal } from "~/lib/util";

function HowTo({ steps, keys }: { steps: string[]; keys: string[] }) {
  return (
    <details className="mt-0.5">
      <summary className="cursor-pointer text-xs font-semibold text-rust">
        Cómo se hace
      </summary>
      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-soft">
        {steps.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
      {keys.length > 0 && (
        <p className="mt-1 text-xs text-soft">Claves: {keys.join(" · ")}</p>
      )}
    </details>
  );
}

export function NoticeList({ notices }: { notices: Notice[] }) {
  if (!notices.length) return null;
  return (
    <section aria-label="Avisos" className="flex flex-col gap-2">
      {notices.slice(0, 3).map((n) => (
        <div
          key={n.id}
          className="rounded-2xl border-l-4 border-orange bg-white p-4"
        >
          <p className="eyebrow mb-1">
            Aviso · {formatDate(n.createdAt.slice(0, 10))}
          </p>
          <p className="whitespace-pre-line">{n.body}</p>
        </div>
      ))}
    </section>
  );
}

function SessionCard({
  s,
  log,
  exercises,
}: {
  s: TrainingSession;
  log?: WorkoutLog;
  exercises: Map<string, Exercise>;
}) {
  const [show, setShow] = useState(false);
  const loads = log ? loadSummary(s, log) : "";
  const match = s.kind === "match";
  const chip = !log
    ? null
    : log.done
      ? match
        ? [
            `Jugó ${log.minutes ?? 0}'`,
            log.goals ? (log.goals === 1 ? "1 gol" : `${log.goals} goles`) : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : `Presente${log.rpe ? ` · ${log.rpe}/10` : ""}`
      : log.injured
        ? "Lesionado"
        : match
          ? "No jugó"
          : "Ausente";
  return (
    <li className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <SessionBadges s={s} />
          <p className="mt-1.5 font-display text-xl font-bold leading-tight">
            {match ? matchLine(s) : s.title || "Entrenamiento"}
          </p>
          <p className="text-sm text-soft">
            {(match
              ? [formatDate(s.date), s.goal]
              : [
                  formatDate(log?.date ?? s.date),
                  `${log?.minutes ?? sessionMinutes(s)} min`,
                  s.goal,
                ]
            )
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {chip && (
          <span
            className={cx(
              "rounded-full px-3 py-1 text-sm font-semibold",
              log!.done ? "bg-pitch text-paper" : "bg-paper-2 text-soft",
            )}
          >
            {chip}
          </span>
        )}
      </div>
      {loads && (
        <p className="mt-3 rounded-lg bg-paper p-2 text-sm">
          <b>Gimnasio:</b> {loads}
        </p>
      )}
      {log?.notes && (
        <p className="mt-2 rounded-lg bg-paper p-2 text-sm">
          Nota del profe: “{log.notes}”
        </p>
      )}
      {!match && (
        <button
          className="mt-2 text-sm font-semibold text-rust"
          onClick={() => setShow((x) => !x)}
          aria-expanded={show}
        >
          {show ? "Ocultar detalle" : "Ver detalle"}
        </button>
      )}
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
                      {e?.title ?? "Ejercicio"} · {it.minutes} min{" "}
                      {e && (
                        <span className="text-soft">
                          ({PHASES[e.phase].name})
                        </span>
                      )}
                      {e && e.steps.length > 0 && (
                        <HowTo steps={e.steps} keys={e.keys} />
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          {s.gym.length > 0 && (
            <div>
              <p className="eyebrow mb-1">
                Gimnasio{s.period && ` · ${s.period}`}
              </p>
              <ol className="list-decimal space-y-0.5 pl-5">
                {s.gym.map((it) => {
                  const e = gymById.get(it.exerciseId);
                  return (
                    <li key={it.uid}>
                      <b>{e?.title ?? "Ejercicio"}</b>: {it.sets} x {it.reps}
                      {it.load && it.load !== "—" ? ` · ${it.load}` : ""}
                      {e && (
                        <span className="text-soft"> · pausa {e.rest} s</span>
                      )}
                      {e && e.steps.length > 0 && (
                        <HowTo steps={e.steps} keys={e.keys} />
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** Lo que ve el jugador: su plan, lo que confirmó el entrenador y su progreso. Solo lectura. */
export function AthleteHome({
  player,
  coachName,
  sessions,
  logs,
  exercises,
  notices = [],
  tests = [],
}: {
  player: Player;
  coachName: string;
  sessions: TrainingSession[];
  logs: WorkoutLog[];
  exercises: Map<string, Exercise>;
  notices?: Notice[];
  tests?: FitnessTest[];
}) {
  const [all, setAll] = useState(false);
  const today = todayLocal();
  const mine = sessionsFor(player, sessions);
  const myLogs = logs.filter((l) => l.playerId === player.id);
  const byLog = new Map(myLogs.map((l) => [l.sessionId, l]));
  const st = playerStats(player, sessions, logs, today);
  const next = mine
    .filter((s) => !byLog.has(s.id) && (!s.date || s.date >= today))
    .sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
  const past = mine
    .filter((s) => byLog.has(s.id))
    .sort((a, b) => byLog.get(b.id)!.date.localeCompare(byLog.get(a.id)!.date));
  const monthDone = myLogs.filter(
    (l) => l.done && l.date.slice(0, 7) === today.slice(0, 7),
  ).length;
  const progress = gymProgress(player.id, sessions, logs);
  const first = next[0];
  return (
    <div className="flex flex-col gap-8">
      <section className="rounded-3xl bg-ink p-6 text-paper md:p-8">
        <p className="eyebrow text-orange">Plan de {coachName}</p>
        <h1 className="mt-2 text-4xl font-bold md:text-5xl">
          Hola, {player.name.split(" ")[0]}.
        </h1>
        <p className="mt-2 text-paper/80">
          {first
            ? `Próximo: ${first.kind === "match" ? `partido vs ${first.rival || "rival"}` : first.title || "entrenamiento"}${first.date ? `, ${formatDate(first.date)}` : ""}.`
            : "No tenés entrenamientos próximos."}
        </p>
        {player.status !== "ok" && (
          <p
            className={cx(
              "mt-4 rounded-xl p-3 text-sm font-medium",
              player.status === "injured"
                ? "bg-rival text-[#fff]"
                : "bg-gold text-ink",
            )}
          >
            {player.status === "injured"
              ? "Estás en recuperación"
              : "Estás en vuelta progresiva"}
            {player.statusNote ? `: ${player.statusNote}` : "."} Seguí lo que te
            indique tu entrenador.
          </p>
        )}
      </section>
      <NoticeList notices={notices} />
      <section className="grid grid-cols-3 gap-3">
        <Stat
          value={st.adherence === null ? "–" : `${st.adherence}%`}
          label="asistencia"
          hint="últimos 28 días"
        />
        <Stat value={monthDone} label="entrenamientos este mes" />
        <Stat
          value={st.streak}
          label={st.streak === 1 ? "semana seguida" : "semanas seguidas"}
        />
        {st.matches.played > 0 && (
          <>
            <Stat
              value={st.matches.played}
              label={
                st.matches.played === 1 ? "partido jugado" : "partidos jugados"
              }
            />
            <Stat value={st.matches.minutes} label="minutos en partidos" />
            <Stat
              value={st.matches.goals}
              label={st.matches.goals === 1 ? "gol" : "goles"}
            />
          </>
        )}
      </section>
      {next.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Próximos</h2>
          <ul className="flex flex-col gap-3">
            {next.map((s) => (
              <SessionCard key={s.id} s={s} exercises={exercises} />
            ))}
          </ul>
        </section>
      )}
      {progress.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">
            Tu progreso en el gimnasio
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {progress.map((g) => {
              const a = g.points[0]!.kg;
              const z = g.points[g.points.length - 1]!.kg;
              return (
                <li
                  key={g.exerciseId}
                  className="card flex items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{g.title}</p>
                    <p className="text-sm text-soft">
                      {g.points.length > 1 ? `${a} → ` : ""}
                      <b className="text-ink">{z} kg</b>{" "}
                      {z > a && (
                        <span className="text-pitch">
                          (+{Math.round((z - a) * 10) / 10})
                        </span>
                      )}
                    </p>
                  </div>
                  <Spark points={g.points} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {tests.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Tus tests</h2>
          <TestResults tests={tests} narrow />
        </section>
      )}
      <section className="card">
        <WeekBars
          weeks={weeklyLoads(myLogs, today, 8)}
          label="Tu carga por semana"
        />
      </section>
      {past.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Historial</h2>
          <ul className="flex flex-col gap-3">
            {past.slice(0, all ? undefined : 5).map((s) => (
              <SessionCard
                key={s.id}
                s={s}
                log={byLog.get(s.id)}
                exercises={exercises}
              />
            ))}
          </ul>
          {past.length > 5 && !all && (
            <button
              className="btn-ghost mt-3 w-full"
              onClick={() => setAll(true)}
            >
              Ver anteriores ({past.length - 5})
            </button>
          )}
        </section>
      )}
      <p className="text-xs text-mute">
        Lo carga tu entrenador. Si algo te duele, avisale. Las cargas son
        orientativas: no reemplazan el control médico.
      </p>
    </div>
  );
}
