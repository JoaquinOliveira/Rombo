import { Link } from "react-router";
import type { Route } from "./+types/dashboard";
import { useAppData } from "./app-layout";
import { Empty } from "~/components/bits";
import { SessionRow } from "~/components/SessionRow";
import { addDays, weekStart } from "~/lib/stats";
import { getStore } from "~/lib/store";
import { formatDate, todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [sessions, groups, players, logs, notices] = await Promise.all([store.listSessions(), store.listGroups(), store.listPlayers(), store.listLogs(), store.listNotices()]);
  const today = todayLocal();
  const taken = new Set(logs.filter((l) => l.date === today || l.source === "coach").map((l) => l.sessionId));
  const monday = weekStart(today);
  const thisWeek = sessions.filter((s) => s.date && s.date >= monday && s.date <= addDays(monday, 6));
  const nextMatch = sessions.filter((s) => s.kind === "match" && s.date && s.date >= today).sort((a, b) => a.date!.localeCompare(b.date!))[0] ?? null;
  // Sesiones de las últimas dos semanas que ya pasaron y no tienen asistencia cargada.
  const logged = new Set(logs.map((l) => l.sessionId));
  const from = addDays(today, -14);
  const pending = sessions
    .filter((s) => s.date && s.date < today && s.date >= from && (s.groupIds.length > 0 || s.playerIds.length > 0) && !logged.has(s.id))
    .sort((a, b) => b.date!.localeCompare(a.date!));
  const upcoming = sessions.filter((s) => s.date && s.date > today).sort((a, b) => a.date!.localeCompare(b.date!));
  return { sessions, upcoming, groups, players, notices: notices.slice(0, 2), todays: sessions.filter((s) => s.date === today), taken: [...taken], thisWeek: thisWeek.length, nextMatch, pending };
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { profile } = useAppData();
  const { sessions, upcoming, groups, players, notices, todays, taken, thisWeek, nextMatch, pending } = loaderData;
  const first = profile.fullName.split(" ")[0];
  const out = players.filter((p) => p.status === "injured").length;
  const stats = [
    { v: thisWeek, l: thisWeek === 1 ? "sesión esta semana" : "sesiones esta semana", to: "/app/sesiones" },
    { v: players.length, l: groups.length === 1 ? "jugadores en 1 grupo" : `jugadores en ${groups.length} grupos`, to: "/app/grupos" },
    { v: out, l: out === 1 ? "lesionado" : "lesionados", to: "/app/estadisticas" },
  ];
  return (
    <div className="flex flex-col gap-8">
      <section className="overflow-hidden rounded-3xl bg-ink p-6 text-paper md:p-10">
        <p className="eyebrow text-orange">{profile.club || profile.role}</p>
        <h1 className="mt-3 text-4xl font-bold md:text-6xl">Hola, {first}.</h1>
        <p className="mt-3 max-w-xl text-lg text-paper/80">¿Qué entrenamos hoy?</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/app/sesiones/nueva" className="btn-accent w-full sm:w-auto">
            Armar la sesión de hoy
          </Link>
          <Link to="/app/sesiones/nueva?tipo=gimnasio" className="btn w-full border border-white/25 text-paper hover:border-white/60 sm:w-auto">
            Armar una rutina de gimnasio
          </Link>
          <Link to="/app/partidos/nuevo" className="btn w-full border border-white/25 text-paper hover:border-white/60 sm:w-auto">
            Cargar un partido
          </Link>
        </div>
        {nextMatch && nextMatch.date !== todayLocal() && (
          <p className="mt-5 text-sm text-paper/70">
            Próximo partido:{" "}
            <Link to={`/app/partidos/${nextMatch.id}`} className="font-semibold text-paper underline-offset-4 hover:underline">
              vs {nextMatch.rival || "rival"}, {formatDate(nextMatch.date)}
            </Link>
          </p>
        )}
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
                    {s.kind === "match" ? (taken.includes(s.id) ? "Revisar convocados" : "Cargar convocados") : taken.includes(s.id) ? "Revisar asistencia" : "Tomar asistencia"}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {pending.length > 0 && (
        <section className="card border-2 border-orange/40">
          <h2 className="text-xl font-bold">{pending.length === 1 ? "Te falta cargar 1 asistencia" : `Te faltan cargar ${pending.length} asistencias`}</h2>
          <p className="mt-1 text-sm text-soft">Sin asistencia no se cuenta la carga ni el cumplimiento de esos días.</p>
          <ul className="mt-3 divide-y divide-sand">
            {pending.slice(0, 5).map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.kind === "match" ? `vs ${s.rival || "rival"}` : s.title || "Sesión"}</p>
                  <p className="text-sm text-soft">{formatDate(s.date)}</p>
                </div>
                <Link to={`/app/sesiones/${s.id}/asistencia`} className="btn-ghost min-h-10 flex-none px-4 text-sm">
                  {s.kind === "match" ? "Convocados" : "Cargar"}
                </Link>
              </li>
            ))}
          </ul>
          {pending.length > 5 && <p className="mt-2 text-sm text-soft">Y {pending.length - 5} más en Sesiones.</p>}
        </section>
      )}

      <section className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <Link key={s.l} to={s.to} className="card hover:ring-2 hover:ring-sand">
            <p className="font-display text-4xl font-bold">{s.v}</p>
            <p className="text-xs text-soft sm:text-sm">{s.l}</p>
          </Link>
        ))}
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-2xl font-bold">Próximas sesiones</h2>
          <Link to="/app/sesiones" className="text-sm font-semibold text-rust">
            Ver todas
          </Link>
        </div>
        {upcoming.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {upcoming.slice(0, 4).map((s) => (
              <li key={s.id}>
                <SessionRow s={s} groups={groups} players={players} />
              </li>
            ))}
          </ul>
        ) : sessions.length ? (
          <Empty title="No hay nada planificado para los próximos días">
            <Link to="/app/sesiones" className="font-semibold text-rust">
              Mirá la semana
            </Link>{" "}
            y armá lo que viene.
          </Empty>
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
            <p className="text-sm text-soft">Quién cumple, cómo viene la carga, partidos y lesionados.</p>
          </div>
          <span className="text-2xl" aria-hidden="true">→</span>
        </Link>
      </section>
    </div>
  );
}
