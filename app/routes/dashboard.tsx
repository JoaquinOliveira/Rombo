import { Link } from "react-router";
import type { Route } from "./+types/dashboard";
import { CycleChip } from "~/components/ScheduleBits";
import { useAppData } from "./app-layout";
import { Fab, NewButtons, newActions } from "~/components/Fab";
import { PENDING_CLUB } from "~/components/ClubCard";
import { getScope } from "~/lib/scope";
import { SessionRow } from "~/components/SessionRow";
import { cycleOf, newSessionHref, SLOT_KIND, slotsBetween } from "~/lib/schedule";
import { addDays, weekStart } from "~/lib/stats";
import { inArea, scoped } from "~/lib/scope";
import { getStore } from "~/lib/store";
import { formatDate, todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [all, logs, notices] = await Promise.all([Promise.all([store.listSessions(), store.listGroups(), store.listPlayers()]), store.listLogs(), store.listNotices()]);
  const { sessions, groups, players, area } = await inArea(await scoped({ sessions: all[0], groups: all[1], players: all[2] }));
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
  return { area, sessions, upcoming, groups, players, notices: notices.slice(0, 2), todays: sessions.filter((s) => s.date === today), taken: [...taken], thisWeek: thisWeek.length, nextMatch, pending, todaySlots: slotsBetween(groups, sessions, today, today, players), toBuild: slotsBetween(groups, sessions, addDays(today, 1), addDays(today, 6), players).filter((x) => !x.session), hasSchedule: groups.some((g) => g.schedule.length > 0) || players.some((p) => p.schedule.length > 0) };
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { profile, club, mode } = useAppData();
  const invited = mode === "supabase" && !club && typeof localStorage !== "undefined" && !!localStorage.getItem(PENDING_CLUB);
  const { area, sessions, upcoming, groups, players, notices, todays, taken, thisWeek, nextMatch, pending, todaySlots, toBuild, hasSchedule } = loaderData;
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
  const today = todayLocal();
  const dateLabel = new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
  const tomorrow = addDays(today, 1);
  const tomorrowCount = upcoming.filter((s) => s.date === tomorrow).length;
  const nothingToday = todaySlots.length === 0 && loose.length === 0;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Fab label="Nuevo para hoy" actions={newActions(area, { fecha: today })} />
      <header>
        <p className="eyebrow first-letter:uppercase">{dateLabel}</p>
        <h1 className="mt-1 text-4xl font-bold md:text-5xl">Hola, {first}.</h1>
        {weekCycles.length > 0 && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-soft">
            Esta semana:
            {weekCycles.map(({ g, c }) => (
              <Link viewTransition key={g.id} to={`/app/grupos/${g.id}?ver=planificacion`}>
                <CycleChip cycle={c} prefix={groups.length > 1 ? g.name : undefined} />
              </Link>
            ))}
          </p>
        )}
        <NewButtons className="mt-5" actions={newActions(area, { fecha: today })} />
      </header>

      {invited && (
        <Link viewTransition to="/app/perfil#club" className="card tap flex items-center gap-4 border-2 border-orange/40">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Te invitaron a un club</span>
            <span className="block text-sm text-soft">Sumate para compartir jugadores y sesiones con los otros entrenadores.</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Hoy te toca</h2>
        {nothingToday ? (
          <div className="rounded-2xl bg-white p-5">
            <p className="font-semibold">Hoy no tenés nada armado.</p>
            <p className="mt-1 text-sm text-soft">{area === "gym" ? "Con el + de abajo armás una rutina de gimnasio para hoy." : area === "field" ? "Con el + de abajo armás una sesión de cancha o cargás un partido para hoy." : "Con el + de abajo armás una sesión, una rutina o cargás un partido para hoy."}</p>
            {!sessions.length && (
              <Link viewTransition to={area === "gym" ? "/app/sesiones/nueva?tipo=gimnasio" : "/app/sesiones/nueva"} className="btn-accent mt-4 w-full sm:w-auto">
                {area === "gym" ? "Armar mi primera rutina" : "Armar mi primera sesión"}
              </Link>
            )}
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {todaySlots.map((x) => (
              <li key={`${x.group.id}-${x.slot.time}`} className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className="size-2.5 rounded-full" style={{ background: x.group.color }} />
                  {x.slot.time} · {x.group.name} · <span className="font-normal text-soft">{x.group.player ? "Individual · " : ""}{SLOT_KIND[x.slot.kind]}</span>
                </p>
                {x.session ? (
                  <>
                    <SessionRow s={x.session} groups={groups} players={players} />
                    {attendBtn(x.session)}
                  </>
                ) : (
                  <div className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-sand p-4">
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
        )}
      </section>

      {pending.length > 0 && (
        <section className="card border-2 border-orange/40">
          <h2 className="text-xl font-bold">{pending.length === 1 ? "Te falta cargar 1 asistencia" : `Te faltan cargar ${pending.length} asistencias`}</h2>
          <p className="mt-1 text-sm text-soft">Sin asistencia no se cuenta la carga ni el cumplimiento de esos días.</p>
          <ul className="mt-3 divide-y divide-sand">
            {pending.slice(0, 3).map((s) => (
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
          {pending.length > 3 && (
            <Link viewTransition to="/app/sesiones?vista=lista" className="mt-2 inline-block text-sm font-semibold text-rust">
              Ver las {pending.length - 3} que faltan
            </Link>
          )}
        </section>
      )}

      {notices[0] && (
        <Link viewTransition to="/app/avisos" className="tap flex items-start gap-3 rounded-2xl border-l-4 border-orange bg-white p-4">
          <span className="min-w-0 flex-1">
            <span className="eyebrow">Último aviso</span>
            <span className="mt-1 line-clamp-2 block">{notices[0].body}</span>
          </span>
          <span aria-hidden="true" className="text-soft">›</span>
        </Link>
      )}

      <nav aria-label="Lo que viene" className="flex flex-col divide-y divide-sand overflow-hidden rounded-2xl bg-white">
        <Link viewTransition to={`/app/calendario?dia=${tomorrow}`} className="tap flex items-center gap-3 p-4">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Mañana</span>
            <span className="block text-sm text-soft">{tomorrowCount ? (tomorrowCount === 1 ? "1 cosa planificada" : `${tomorrowCount} cosas planificadas`) : "Nada planificado todavía"}</span>
          </span>
          <span aria-hidden="true" className="text-soft">›</span>
        </Link>
        {toBuild.length > 0 && (
          <Link viewTransition to="/app/calendario?vista=semana" className="tap flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Por armar esta semana</span>
              <span className="block text-sm text-soft">{toBuild.length === 1 ? "1 horario sin sesión" : `${toBuild.length} horarios sin sesión`}</span>
            </span>
            <span className="rounded-full bg-orange/15 px-2.5 py-0.5 text-sm font-bold text-rust">{toBuild.length}</span>
          </Link>
        )}
        {nextMatch && nextMatch.date !== today && (
          <Link viewTransition to={`/app/partidos/${nextMatch.id}`} className="tap flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Próximo partido</span>
              <span className="block text-sm text-soft">
                vs {nextMatch.rival || "rival"} · {formatDate(nextMatch.date)}
              </span>
            </span>
            <span aria-hidden="true" className="text-soft">›</span>
          </Link>
        )}
        {groups.length === 0 && players.length === 0 && (
          <Link viewTransition to="/app/empezar" className="tap flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Armá tu plantel</span>
              <span className="block text-sm text-soft">Cargá tu equipo o tus jugadores y qué días entrenan.</span>
            </span>
            <span aria-hidden="true" className="text-soft">›</span>
          </Link>
        )}
        {!hasSchedule && groups.length > 0 && (
          <Link viewTransition to={`/app/grupos/${groups[0]!.id}?ver=planificacion`} className="tap flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Cargá los horarios de tus grupos</span>
              <span className="block text-sm text-soft">Así cada día te muestra qué sesión te toca armar.</span>
            </span>
            <span aria-hidden="true" className="text-soft">›</span>
          </Link>
        )}
      </nav>

      {club && players.length === 0 && getScope() === "mine" && (
        <p className="rounded-2xl bg-white p-4 text-soft">
          Todavía no tenés jugadores propios. Arriba, en <strong className="text-ink">Club</strong>, ves los de los otros entrenadores de {club.name} y podés tomar sus sesiones.
        </p>
      )}
    </div>
  );
}
