import { Link } from "react-router";
import type { Route } from "./+types/dashboard";
import { CycleChip } from "~/components/ScheduleBits";
import { useAppData } from "./app-layout";
import { Empty } from "~/components/bits";
import { PENDING_CLUB } from "~/components/ClubCard";
import { getScope } from "~/lib/scope";
import { SessionRow } from "~/components/SessionRow";
import { cycleOf, newSessionHref, SLOT_KIND, slotsBetween } from "~/lib/schedule";
import { addDays, weekStart } from "~/lib/stats";
import { scoped } from "~/lib/scope";
import { getStore } from "~/lib/store";
import { formatDate, todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [all, logs, notices] = await Promise.all([Promise.all([store.listSessions(), store.listGroups(), store.listPlayers()]), store.listLogs(), store.listNotices()]);
  const { sessions, groups, players } = await scoped({ sessions: all[0], groups: all[1], players: all[2] });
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
  return { sessions, upcoming, groups, players, notices: notices.slice(0, 2), todays: sessions.filter((s) => s.date === today), taken: [...taken], thisWeek: thisWeek.length, nextMatch, pending, todaySlots: slotsBetween(groups, sessions, today, today), toBuild: slotsBetween(groups, sessions, addDays(today, 1), addDays(today, 6)).filter((x) => !x.session), hasSchedule: groups.some((g) => g.schedule.length > 0) };
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { profile, club, mode } = useAppData();
  const invited = mode === "supabase" && !club && typeof localStorage !== "undefined" && !!localStorage.getItem(PENDING_CLUB);
  const { sessions, upcoming, groups, players, notices, todays, taken, thisWeek, nextMatch, pending, todaySlots, toBuild, hasSchedule } = loaderData;
  const weekCycles = groups.flatMap((g) => {
    const c = cycleOf(g, weekStart(todayLocal()));
    return c ? [{ g, c }] : [];
  });
  const covered = new Set(todaySlots.map((x) => x.session?.id).filter(Boolean));
  const loose = todays.filter((s) => !covered.has(s.id));
  const attendBtn = (s: (typeof todays)[number]) =>
    (s.groupIds.length > 0 || s.playerIds.length > 0) && (
      <Link viewTransition to={`/app/sesiones/${s.id}/asistencia`} className={taken.includes(s.id) ? "btn-ghost" : "btn-primary"}>
        {s.kind === "match" ? (taken.includes(s.id) ? "Revisar convocados" : "Cargar convocados") : taken.includes(s.id) ? "Revisar asistencia" : "Tomar asistencia"}
      </Link>
    );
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
        <p className="eyebrow text-[var(--color-accent-light,var(--color-orange))]">{club?.name || profile.club || profile.role}</p>
        <h1 className="mt-3 text-4xl font-bold md:text-6xl">Hola, {first}.</h1>
        <p className="mt-3 max-w-xl text-lg text-paper/80">¿Qué entrenamos hoy?</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link viewTransition to="/app/sesiones/nueva" className="btn-accent w-full sm:w-auto">
            Armar la sesión de hoy
          </Link>
          <Link viewTransition to="/app/sesiones/nueva?tipo=gimnasio" className="btn w-full border border-white/25 text-paper hover:border-white/60 sm:w-auto">
            Armar una rutina de gimnasio
          </Link>
          <Link viewTransition to="/app/partidos/nuevo" className="btn w-full border border-white/25 text-paper hover:border-white/60 sm:w-auto">
            Cargar un partido
          </Link>
        </div>
        {weekCycles.length > 0 && (
          <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-paper/70">
            Esta semana:
            {weekCycles.map(({ g, c }) => (
              <Link viewTransition key={g.id} to={`/app/grupos/${g.id}#semanas`}>
                <CycleChip cycle={c} prefix={groups.length > 1 ? g.name : undefined} />
              </Link>
            ))}
          </p>
        )}
        {nextMatch && nextMatch.date !== todayLocal() && (
          <p className="mt-5 text-sm text-paper/70">
            Próximo partido:{" "}
            <Link viewTransition to={`/app/partidos/${nextMatch.id}`} className="font-semibold text-paper underline-offset-4 hover:underline">
              vs {nextMatch.rival || "rival"}, {formatDate(nextMatch.date)}
            </Link>
          </p>
        )}
      </section>


      {(todaySlots.length > 0 || loose.length > 0) && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Hoy te toca</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {todaySlots.map((x) => (
              <li key={`${x.group.id}-${x.slot.time}`} className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className="size-2.5 rounded-full" style={{ background: x.group.color }} />
                  {x.slot.time} · {x.group.name} · <span className="font-normal text-soft">{SLOT_KIND[x.slot.kind]}</span>
                </p>
                {x.session ? (
                  <>
                    <SessionRow s={x.session} groups={groups} players={players} />
                    {attendBtn(x.session)}
                  </>
                ) : (
                  <div className="flex flex-1 flex-col justify-between gap-3 rounded-2xl border-2 border-dashed border-sand p-4">
                    <p className="text-soft">Todavía no armaste esta sesión.</p>
                    <Link viewTransition to={newSessionHref(x)} className="btn-accent">
                      Armar la sesión de {x.group.name}
                    </Link>
                  </div>
                )}
              </li>
            ))}
            {loose.map((s) => (
              <li key={s.id} className="flex flex-col gap-2">
                <SessionRow s={s} groups={groups} players={players} />
                {attendBtn(s)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {toBuild.length > 0 && (
        <section className="card">
          <h2 className="text-xl font-bold">Por armar esta semana</h2>
          <p className="mt-1 text-sm text-soft">Según los horarios de tus grupos.</p>
          <ul className="mt-3 divide-y divide-sand">
            {toBuild.slice(0, 6).map((x) => (
              <li key={`${x.date}-${x.group.id}-${x.slot.time}`} className="flex items-center gap-3 py-2">
                <span className="size-2.5 flex-none rounded-full" style={{ background: x.group.color }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {x.group.name} · {SLOT_KIND[x.slot.kind]}
                  </p>
                  <p className="text-sm text-soft">
                    {formatDate(x.date)} · {x.slot.time}
                  </p>
                </div>
                <Link viewTransition to={newSessionHref(x)} className="btn-ghost min-h-10 flex-none px-4 text-sm">
                  Armar
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!hasSchedule && groups.length > 0 && (
        <Link viewTransition to={`/app/grupos/${groups[0]!.id}`} className="card flex items-center gap-4 hover:ring-2 hover:ring-sand">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Cargá los horarios de tus grupos</span>
            <span className="block text-sm text-soft">Así cada día te muestra qué sesión te toca armar y te la deja lista con el grupo y la fecha.</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      {club && players.length === 0 && getScope() === "mine" && (
        <p className="rounded-2xl bg-white p-4 text-soft">
          Todavía no tenés jugadores propios. Arriba, en <strong className="text-ink">Club</strong>, ves los de los otros entrenadores de {club.name} y podés tomar sus sesiones.
        </p>
      )}

      {invited && (
        <Link viewTransition to="/app/perfil#club" className="card flex items-center gap-4 border-2 border-orange/40 hover:ring-2 hover:ring-sand">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Te invitaron a un club</span>
            <span className="block text-sm text-soft">Sumate para compartir jugadores y sesiones con los otros entrenadores.</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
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
                <Link viewTransition to={`/app/sesiones/${s.id}/asistencia`} className="btn-ghost min-h-10 flex-none px-4 text-sm">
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
          <Link viewTransition key={s.l} to={s.to} className="card hover:ring-2 hover:ring-sand">
            <p className="font-display text-4xl font-bold">{s.v}</p>
            <p className="text-xs text-soft sm:text-sm">{s.l}</p>
          </Link>
        ))}
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-2xl font-bold">Próximas sesiones</h2>
          <Link viewTransition to="/app/sesiones" className="text-sm font-semibold text-rust">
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
            <Link viewTransition to="/app/sesiones" className="font-semibold text-rust">
              Mirá la semana
            </Link>{" "}
            y armá lo que viene.
          </Empty>
        ) : (
          <Empty title="Todavía no armaste ninguna sesión">
            <Link viewTransition to="/app/sesiones/nueva" className="font-semibold text-rust">
              Armá la primera
            </Link>{" "}
            con los ejercicios de la biblioteca.
          </Empty>
        )}
      </section>

      <section className="card flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold">Avisos</h2>
          <Link viewTransition to="/app/avisos" className="text-sm font-semibold text-rust">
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
        <Link viewTransition to="/app/gimnasio" className="card flex items-center justify-between gap-4 bg-ink text-paper hover:ring-2 hover:ring-orange">
          <div>
            <p className="eyebrow text-orange">Gimnasio</p>
            <p className="mt-1 font-display text-xl font-bold">Fuerza, potencia y prevención</p>
            <p className="text-sm text-paper/70">21 ejercicios, 3 plantillas y los tuyos propios.</p>
          </div>
          <span className="text-2xl" aria-hidden="true">→</span>
        </Link>
        <Link viewTransition to="/app/estadisticas" className="card flex items-center justify-between gap-4 hover:ring-2 hover:ring-sand">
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
