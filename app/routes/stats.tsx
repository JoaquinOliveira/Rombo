import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/stats";
import { useAppData } from "./app-layout";
import { Empty, PageHeader } from "~/components/bits";
import { AlertList, Meter, Stat, WeekBars } from "~/components/Charts";
import { PLANS } from "~/lib/plans";
import { addDays, playerAlerts, playerStats, weeklyLoads } from "~/lib/stats";
import { getStore } from "~/lib/store";
import { formatDate, todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [sessions, groups, players, logs] = await Promise.all([store.listSessions(), store.listGroups(), store.listPlayers(), store.listLogs()]);
  return { sessions, groups, players, logs };
}

const nf = new Intl.NumberFormat("es-AR");

export default function Stats({ loaderData }: Route.ComponentProps) {
  const { sessions, groups, players, logs } = loaderData;
  const { profile } = useAppData();
  const [group, setGroup] = useState("");
  const today = todayLocal();

  const team = group ? players.filter((p) => p.groupIds.includes(group)) : players;
  const ids = new Set(team.map((p) => p.id));
  const teamLogs = logs.filter((l) => ids.has(l.playerId));
  const rows = useMemo(
    () =>
      team
        .map((p) => {
          const st = playerStats(p, sessions, logs, today);
          return { p, st, alerts: playerAlerts(st) };
        })
        .sort((a, b) => b.alerts.length - a.alerts.length || (a.st.adherence ?? 101) - (b.st.adherence ?? 101)),
    [team, sessions, logs, today],
  );
  const withAdh = rows.filter((r) => r.st.adherence !== null);
  const avgAdh = withAdh.length ? Math.round(withAdh.reduce((t, r) => t + r.st.adherence!, 0) / withAdh.length) : null;
  const week = teamLogs.filter((l) => l.done && l.date >= addDays(today, -6) && l.date <= today);
  const rpes = teamLogs.filter((l) => l.done && l.rpe && l.date >= addDays(today, -27)).map((l) => l.rpe!);
  const since = addDays(today, -13);
  const recent = new Set(logs.filter((l) => l.date >= since).map((l) => l.playerId));
  const active = team.filter((p) => recent.has(p.id) || (p.lastSeenAt && p.lastSeenAt.slice(0, 10) >= since)).length;
  const comments = teamLogs.filter((l) => l.notes.trim()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const pName = new Map(players.map((p) => [p.id, p.name]));
  const sTitle = new Map(sessions.map((s) => [s.id, s.title || "Entrenamiento"]));
  const alerted = rows.filter((r) => r.alerts.length);

  if (!players.length)
    return (
      <div>
        <PageHeader eyebrow="Seguimiento" title="Estadísticas" />
        <Empty title="Primero cargá tus jugadores">
          <Link to="/app/grupos" className="font-semibold text-rust">
            Sumalos acá
          </Link>
          , asignales entrenamientos y tomá asistencia o mandales su link para que registren lo que hacen.
        </Empty>
      </div>
    );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Seguimiento" title="Estadísticas">
        {groups.length > 0 && (
          <select className="field w-auto" id="stats-group" aria-label="Filtrar por grupo" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">Todo el plantel</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        )}
      </PageHeader>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={avgAdh === null ? "–" : `${avgAdh}%`} label="cumplimiento" hint="últimos 28 días" />
        <Stat value={week.length} label="entrenamientos hechos" hint="últimos 7 días" />
        <Stat value={rpes.length ? (rpes.reduce((a, b) => a + b, 0) / rpes.length).toFixed(1).replace(".", ",") : "–"} label="esfuerzo promedio" hint="de 1 a 10" />
        <Link to="/app/plan" className="block">
          <Stat value={`${active}/${team.length}`} label="jugadores activos" hint={`últimos 14 días · plan ${PLANS[profile.plan].name}`} />
        </Link>
      </section>

      {!logs.length && (
        <p className="rounded-2xl bg-gold/30 p-4">
          Todavía no hay registros. Hay dos formas de que aparezcan: <b>tomá asistencia</b> desde cada sesión (en la cancha, 20 segundos), o mandale a cada jugador su <b>link personal</b> desde su ficha para que marque lo que hizo.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="card">
          <WeekBars weeks={weeklyLoads(teamLogs, today, 8)} label={group ? "Carga semanal del grupo" : "Carga semanal del plantel"} />
        </section>
        <section className="card">
          <h2 className="mb-3 text-xl font-bold">Para mirar</h2>
          {alerted.length ? (
            <ul className="flex flex-col gap-3">
              {alerted.map(({ p, alerts }) => (
                <li key={p.id}>
                  <Link to={`/app/jugadores/${p.id}`} className="font-semibold hover:underline">
                    {p.name}
                  </Link>
                  <AlertList alerts={alerts} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-soft">Nada raro por ahora: nadie con saltos de carga ni bajo cumplimiento.</p>
          )}
        </section>
      </div>

      <section>
        <h2 className="mb-3 text-2xl font-bold">Jugadores</h2>
        <div className="overflow-x-auto rounded-2xl bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-sand text-xs uppercase tracking-wider text-soft">
              <tr>
                <th className="p-3 font-semibold">Jugador</th>
                <th className="p-3 font-semibold">Cumplimiento</th>
                <th className="p-3 text-right font-semibold">Carga 7 días</th>
                <th className="p-3 text-right font-semibold">vs. promedio</th>
                <th className="p-3 text-right font-semibold">Esfuerzo</th>
                <th className="p-3 font-semibold">Último registro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {rows.map(({ p, st, alerts }) => (
                <tr key={p.id}>
                  <td className="p-3">
                    <Link to={`/app/jugadores/${p.id}`} className="font-semibold hover:underline">
                      {alerts.length > 0 && (
                        <span className="mr-1 text-rust" aria-label="Con alertas">
                          ▲
                        </span>
                      )}
                      {p.name}
                    </Link>
                    {!p.lastSeenAt && <span className="ml-2 text-xs text-mute">no abrió su link</span>}
                  </td>
                  <td className="p-3">
                    <Meter value={st.adherence} />
                  </td>
                  <td className="p-3 text-right tabular-nums">{nf.format(st.acute)}</td>
                  <td className={`p-3 text-right tabular-nums ${st.ratio !== null && st.ratio >= 1.5 ? "font-bold text-rival" : ""}`}>{st.ratio === null ? "–" : `${st.ratio.toFixed(2).replace(".", ",")}x`}</td>
                  <td className="p-3 text-right tabular-nums">{st.avgRpe === null ? "–" : String(st.avgRpe).replace(".", ",")}</td>
                  <td className="p-3 text-soft">{st.lastLog ? formatDate(st.lastLog.date) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-mute">“vs. promedio” compara la carga de los últimos 7 días con el promedio semanal del último mes. Un salto por encima de 1,5x conviene mirarlo y charlarlo: es una señal para ajustar, no un diagnóstico.</p>
      </section>

      {comments.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Comentarios de los jugadores</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {comments.map((l) => (
              <li key={l.id} className="card p-4">
                <p>“{l.notes}”</p>
                <p className="mt-1 text-sm text-soft">
                  {pName.get(l.playerId)} · {sTitle.get(l.sessionId)} · {formatDate(l.date)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
