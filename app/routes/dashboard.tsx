import { Link } from "react-router";
import type { Route } from "./+types/dashboard";
import { useAppData } from "./app-layout";
import { Empty } from "~/components/bits";
import { SessionRow } from "~/components/SessionRow";
import { getStore } from "~/lib/store";
import { todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [exercises, sessions, groups, players, logs, notices] = await Promise.all([store.listMyExercises(), store.listSessions(), store.listGroups(), store.listPlayers(), store.listLogs(), store.listNotices()]);
  const today = todayLocal();
  const taken = new Set(logs.filter((l) => l.date === today || l.source === "coach").map((l) => l.sessionId));
  return { exerciseCount: exercises.length, sessions, groups, players, notices: notices.slice(0, 2), todays: sessions.filter((s) => s.date === today), taken: [...taken] };
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { profile } = useAppData();
  const { exerciseCount, sessions, groups, players, notices, todays, taken } = loaderData;
  const first = profile.fullName.split(" ")[0];
  const stats = [
    { v: exerciseCount, l: "ejercicios propios" },
    { v: sessions.length, l: "sesiones armadas" },
    { v: players.length, l: groups.length === 1 ? "jugadores en 1 grupo" : `jugadores en ${groups.length} grupos` },
  ];
  return (
    <div className="flex flex-col gap-8">
      <section className="overflow-hidden rounded-3xl bg-ink p-6 text-paper md:p-10">
        <p className="eyebrow text-orange">{profile.club || profile.role}</p>
        <h1 className="mt-3 text-4xl font-bold md:text-6xl">Hola, {first}.</h1>
        <p className="mt-3 max-w-xl text-lg text-paper/80">¿Qué entrenamos hoy?</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/app/sesiones/nueva" className="btn-accent">
            Armar la sesión de hoy
          </Link>
          <Link to="/app/sesiones/nueva?tipo=gimnasio" className="btn border border-white/25 text-paper hover:border-white/60">
            Armar una rutina de gimnasio
          </Link>
        </div>
      </section>

      {todays.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Hoy</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {todays.map((s) => (
              <li key={s.id} className="flex flex-col gap-2">
                <SessionRow s={s} groups={groups} players={players} />
                {(s.groupIds.length > 0 || s.playerIds.length > 0) && (
                  <Link to={`/app/sesiones/${s.id}/asistencia`} className={taken.includes(s.id) ? "btn-ghost" : "btn-primary"}>
                    {taken.includes(s.id) ? "Revisar asistencia" : "Tomar asistencia"}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.l} className="card">
            <p className="font-display text-4xl font-bold">{s.v}</p>
            <p className="text-sm text-soft">{s.l}</p>
          </div>
        ))}
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-2xl font-bold">Últimas sesiones</h2>
          <Link to="/app/sesiones" className="text-sm font-semibold text-rust">
            Ver todas
          </Link>
        </div>
        {sessions.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {sessions.slice(0, 4).map((s) => (
              <li key={s.id}>
                <SessionRow s={s} groups={groups} players={players} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Todavía no armaste ninguna sesión">
            <Link to="/app/sesiones/nueva" className="font-semibold text-rust">
              Armá la primera
            </Link>{" "}
            con los ejercicios de la biblioteca.
          </Empty>
        )}
      </section>

      <section className="card flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold">Avisos</h2>
          <Link to="/app/avisos" className="text-sm font-semibold text-rust">
            {notices.length ? "Ver todos" : "Mandar uno"}
          </Link>
        </div>
        {notices.length ? (
          notices.map((n) => (
            <p key={n.id} className="rounded-xl border-l-4 border-orange bg-paper p-3">
              {n.body}
            </p>
          ))
        ) : (
          <p className="text-soft">“Se suspende por lluvia”, “cambia el horario”: publicalo una vez y les aparece a todos en su link.</p>
        )}
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <Link to="/app/gimnasio" className="card flex items-center justify-between gap-4 bg-ink text-paper hover:ring-2 hover:ring-orange">
          <div>
            <p className="eyebrow text-orange">Gimnasio</p>
            <p className="mt-1 font-display text-xl font-bold">Fuerza, potencia y prevención</p>
            <p className="text-sm text-paper/70">21 ejercicios, 3 plantillas y los tuyos propios.</p>
          </div>
          <span className="text-2xl" aria-hidden="true">→</span>
        </Link>
        <Link to="/app/estadisticas" className="card flex items-center justify-between gap-4 hover:ring-2 hover:ring-sand">
          <div>
            <p className="eyebrow">Seguimiento</p>
            <p className="mt-1 font-display text-xl font-bold">Estadísticas del plantel</p>
            <p className="text-sm text-soft">Quién cumple, cómo viene la carga y qué te comentan.</p>
          </div>
          <span className="text-2xl" aria-hidden="true">→</span>
        </Link>
      </section>
    </div>
  );
}
