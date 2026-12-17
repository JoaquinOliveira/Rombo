import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/stats";
import { Empty, PageHeader } from "~/components/bits";
import { AlertList, Meter, Stat, WeekBars } from "~/components/Charts";
import { StatusBadge } from "~/components/PlayerBits";
import { downloadCsv } from "~/lib/csv";
import { VENUES, matchOutcome } from "~/lib/session-text";
import { ABSENCE_LABEL, attendance, attendanceAlerts, reasonsText } from "~/lib/attendance";
import { PERIODS, PeriodPicker, type PeriodKey } from "~/components/AttendanceBits";
import { addDays, playerAlerts, playerStats, weeklyLoads } from "~/lib/stats";
import { scoped } from "~/lib/scope";
import { getStore } from "~/lib/store";
import { cx, formatDate, todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [s0, g0, p0, logs] = await Promise.all([store.listSessions(), store.listGroups(), store.listPlayers(), store.listLogs()]);
  // Los números de cada jugador cuentan todas sus sesiones, aunque las haya armado otro del club.
  const { groups, players } = await scoped({ groups: g0, players: p0 });
  const sessions = s0;
  return { sessions, groups, players, logs };
}

const nf = new Intl.NumberFormat("es-AR");

type SortKey = "alertas" | "nombre" | "cumplimiento" | "carga" | "ratio" | "esfuerzo" | "partidos" | "ultimo";
const SORTS: { k: SortKey; label: string; right?: boolean }[] = [
  { k: "nombre", label: "Jugador" },
  { k: "cumplimiento", label: "Cumplimiento" },
  { k: "carga", label: "Carga 7 días", right: true },
  { k: "ratio", label: "vs. promedio", right: true },
  { k: "esfuerzo", label: "Esfuerzo", right: true },
  { k: "partidos", label: "Partidos", right: true },
  { k: "ultimo", label: "Último registro" },
];

export default function Stats({ loaderData }: Route.ComponentProps) {
  const { sessions, groups, players, logs } = loaderData;
  const [group, setGroup] = useState("");
  const [sort, setSort] = useState<{ k: SortKey; desc: boolean }>({ k: "alertas", desc: true });
  const today = todayLocal();

  const team = group ? players.filter((p) => p.groupIds.includes(group)) : players;
  const ids = new Set(team.map((p) => p.id));
  const teamLogs = logs.filter((l) => ids.has(l.playerId));
  const rows = useMemo(
    () =>
      team
        .map((p) => {
          const st = playerStats(p, sessions, logs, today);
          return { p, st, alerts: [...attendanceAlerts(p, sessions, logs, today), ...playerAlerts(st)] };
        })
        .sort((a, b) => b.alerts.length - a.alerts.length || (a.st.adherence ?? 101) - (b.st.adherence ?? 101)),
    [team, sessions, logs, today],
  );
  const sorted = useMemo(() => {
    if (sort.k === "alertas") return rows;
    const val = ({ p, st }: (typeof rows)[number]): string | number | null =>
      ({
        nombre: p.name,
        cumplimiento: st.adherence,
        carga: st.acute,
        ratio: st.ratio,
        esfuerzo: st.avgRpe,
        partidos: st.matches.played,
        ultimo: st.lastLog?.date ?? null,
        alertas: null,
      })[sort.k];
    return [...rows].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      const c = typeof x === "string" ? x.localeCompare(String(y), "es") : x - (y as number);
      return sort.desc ? -c : c;
    });
  }, [rows, sort]);
  const sortBy = (k: SortKey) => setSort((x) => (x.k === k ? { k, desc: !x.desc } : { k, desc: k !== "nombre" }));
  const withAdh = rows.filter((r) => r.st.adherence !== null);
  const avgAdh = withAdh.length ? Math.round(withAdh.reduce((t, r) => t + r.st.adherence!, 0) / withAdh.length) : null;
  const week = teamLogs.filter((l) => l.done && l.date >= addDays(today, -6) && l.date <= today);
  const rpes = teamLogs.filter((l) => l.done && l.rpe && l.date >= addDays(today, -27)).map((l) => l.rpe!);
  const since = addDays(today, -13);
  const recent = new Set(logs.filter((l) => l.date >= since).map((l) => l.playerId));
  const active = team.filter((p) => recent.has(p.id) || (p.lastSeenAt && p.lastSeenAt.slice(0, 10) >= since)).length;
  const alerted = rows.filter((r) => r.alerts.length);
  const injured = team.filter((p) => p.status !== "ok");
  const matches = sessions
    .filter((s) => s.kind === "match" && s.date && s.date <= today && (group ? s.groupIds.includes(group) : s.groupIds.some((g) => groups.some((x) => x.id === g)) || s.playerIds.some((id) => ids.has(id))))
    .sort((a, b) => b.date!.localeCompare(a.date!));
  const outcomes = matches.map((m) => matchOutcome(m.result)).filter(Boolean);
  const gName = groups.find((g) => g.id === group)?.name;
  const [period, setPeriod] = useState<PeriodKey>("28");
  const periodFrom = period === "all" ? null : addDays(today, -(Number(period) - 1));
  const atts = useMemo(() => team.map((p) => ({ p, a: attendance(p, sessions, logs, today, periodFrom) })), [team, sessions, logs, today, periodFrom]);
  const teamAtt = atts.reduce(
    (t, { a }) => {
      t.present += a.present;
      t.absent += a.absent;
      t.excused += a.excused;
      for (const [k, n] of Object.entries(a.byReason)) t.by[k as keyof typeof t.by] = (t.by[k as keyof typeof t.by] ?? 0) + n;
      return t;
    },
    { present: 0, absent: 0, excused: 0, by: {} as Record<string, number> },
  );
  const teamPct = teamAtt.present + teamAtt.absent - teamAtt.excused ? Math.round((teamAtt.present / (teamAtt.present + teamAtt.absent - teamAtt.excused)) * 100) : null;
  const missers = atts
    .filter(({ a }) => a.absent - a.excused > 0)
    .sort((x, y) => y.a.absent - y.a.excused - (x.a.absent - x.a.excused) || (y.a.byReason.noshow ?? 0) - (x.a.byReason.noshow ?? 0))
    .slice(0, 6);

  const exportCsv = () => {
    downloadCsv(`Rombo - ${gName ?? "Plantel"} - ${today}`, [
      ["Jugador", "Puesto", "Estado", "Cumplimiento 28 días (%)", "Entrenamientos hechos", "Asignados", "Esfuerzo promedio", "Carga 7 días", "Carga vs. promedio", "Partidos jugados", "Minutos en partidos", "Goles"],
      ...rows.map(({ p, st }) => [
        p.name,
        p.position,
        p.status === "ok" ? "Disponible" : p.status === "injured" ? `Lesionado${p.statusNote ? `: ${p.statusNote}` : ""}` : "Vuelta progresiva",
        st.adherence,
        st.done,
        st.assigned,
        st.avgRpe,
        st.acute,
        st.ratio,
        st.matches.played,
        st.matches.minutes,
        st.matches.goals,
      ]),
    ]);
  };

  if (!players.length)
    return (
      <div>
        <PageHeader eyebrow="Seguimiento" title="Estadísticas" />
        <Empty title="Primero cargá tus jugadores">
          <Link viewTransition to="/app/grupos" className="font-semibold text-rust">
            Sumalos acá
          </Link>
          , asignales entrenamientos y tomá asistencia: presencia, esfuerzo y pesos.
        </Empty>
      </div>
    );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Seguimiento" title="Estadísticas">
        <Link viewTransition to={group ? `/app/tests?grupo=${group}` : "/app/tests"} className="btn-ghost">
          Tests físicos
        </Link>
        <button className="btn-ghost" onClick={exportCsv}>
          Descargar Excel
        </button>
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
        <Stat value={`${active}/${team.length}`} label="jugadores activos" hint="últimos 14 días" />
      </section>

      {!logs.length && (
        <p className="rounded-2xl bg-gold/30 p-4">
          Todavía no hay registros. Aparecen cuando <b>tomás asistencia</b> desde cada sesión: quién vino, cuánto costó y, en el gimnasio, cuánto levantó cada uno. Tus jugadores lo ven en su link personal.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="card">
          <WeekBars weeks={weeklyLoads(teamLogs, today, 8)} label={group ? "Carga semanal del grupo" : "Carga semanal del plantel"} />
        </section>
        <section className="card">
          <h2 className="mb-3 text-xl font-bold">Para mirar</h2>
          {alerted.length ? (
            <ul className="flex flex-col gap-3">
              {alerted.map(({ p, alerts }) => (
                <li key={p.id}>
                  <Link viewTransition to={`/app/jugadores/${p.id}`} className="font-semibold hover:underline">
                    {p.name}
                  </Link>
                  <AlertList alerts={alerts} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-soft">Nada raro por ahora: nadie con saltos de carga ni bajo cumplimiento.</p>
          )}
          {injured.length > 0 && (
            <div className="mt-4 border-t border-sand pt-3">
              <h3 className="mb-2 font-bold">Lesionados y en vuelta</h3>
              <ul className="flex flex-col gap-1.5 text-sm">
                {injured.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-2">
                    <Link viewTransition to={`/app/jugadores/${p.id}`} className="font-semibold hover:underline">
                      {p.name}
                    </Link>
                    <StatusBadge status={p.status} />
                    {p.statusNote && <span className="text-soft">{p.statusNote}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {teamAtt.present + teamAtt.absent > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Asistencia</h2>
              <p className="text-sm text-soft">Lesión y enfermedad no cuentan como falta.</p>
            </div>
            <PeriodPicker value={period} onChange={setPeriod} />
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.3fr]">
            <div className="card flex flex-col gap-3">
              <p className="flex items-end gap-3">
                <span className={cx("font-display text-5xl font-bold leading-none", teamPct !== null && teamPct < 70 ? "text-rust" : "text-pitch")}>{teamPct === null ? "–" : `${teamPct}%`}</span>
                <span className="pb-0.5 text-sm text-soft">
                  {teamAtt.present} presentes · {teamAtt.absent} {teamAtt.absent === 1 ? "falta" : "faltas"} {PERIODS.find((x) => x[0] === period)![2]}
                </span>
              </p>
              {teamAtt.absent > 0 && (
                <>
                  <p className="text-sm">Faltas: {reasonsText(teamAtt.by)}.</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(teamAtt.by)
                      .sort((a, b) => b[1] - a[1])
                      .map(([k, n]) => (
                        <span key={k} className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", k === "noshow" ? "bg-rust/15 text-rust" : "bg-paper-2 text-soft")}>
                          {k ? ABSENCE_LABEL[k as keyof typeof ABSENCE_LABEL] : "Sin motivo"} · {n}
                        </span>
                      ))}
                  </div>
                </>
              )}
            </div>
            <div className="card">
              <h3 className="mb-2 font-bold">Los que más faltan</h3>
              {missers.length ? (
                <ul className="flex flex-col divide-y divide-sand">
                  {missers.map(({ p, a }) => (
                    <li key={p.id}>
                      <Link viewTransition to={`/app/jugadores/${p.id}`} className="tap flex items-center gap-3 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{p.name}</span>
                          <span className="block truncate text-sm text-soft">
                            Vino a {a.present} de {a.recorded} · {reasonsText(a.byReason)}
                          </span>
                        </span>
                        <span className={cx("flex-none font-display text-lg font-bold", (a.pct ?? 100) < 70 ? "text-rust" : "text-ink")}>{a.pct === null ? "–" : `${a.pct}%`}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-soft">Nadie faltó sin una razón de salud. Bien ahí.</p>
              )}
            </div>
          </div>
        </section>
      )}

      {matches.length > 0 && (
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-2xl font-bold">Partidos</h2>
            <p className="text-sm text-soft">
              {outcomes.filter((o) => o === "G").length} ganados · {outcomes.filter((o) => o === "E").length} empatados · {outcomes.filter((o) => o === "P").length} perdidos
            </p>
          </div>
          <ul className="grid gap-2 md:grid-cols-2">
            {matches.slice(0, 6).map((m) => {
              const o = matchOutcome(m.result);
              return (
                <li key={m.id}>
                  <Link viewTransition to={`/app/partidos/${m.id}`} className="card flex items-center gap-3 p-3 hover:ring-2 hover:ring-sand">
                    <span
                      className={`grid size-9 flex-none place-items-center rounded-full font-display font-bold ${o === "G" ? "bg-pitch text-paper" : o === "P" ? "bg-rust text-paper" : "bg-paper-2 text-soft"}`}
                      aria-label={o === "G" ? "Ganado" : o === "P" ? "Perdido" : o === "E" ? "Empatado" : "Sin resultado"}
                    >
                      {o ?? "–"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">vs {m.rival || "rival a definir"}</span>
                      <span className="block truncate text-sm text-soft">{[formatDate(m.date), m.venue ? VENUES[m.venue as keyof typeof VENUES] : "", m.goal].filter(Boolean).join(" · ")}</span>
                    </span>
                    {m.result && <span className="flex-none font-display text-xl font-bold tabular-nums">{m.result}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">Jugadores</h2>
          <label className="flex items-center gap-2 text-sm text-soft md:hidden">
            Ordenar por
            <select className="field h-10 w-auto py-0 text-sm" id="stats-sort" value={sort.k} onChange={(e) => setSort({ k: e.target.value as SortKey, desc: e.target.value !== "nombre" })}>
              <option value="alertas">Para mirar</option>
              {SORTS.map((c) => (
                <option key={c.k} value={c.k}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ul className="flex flex-col gap-2 md:hidden">
          {sorted.map(({ p, st, alerts }) => (
            <li key={p.id}>
              <Link viewTransition to={`/app/jugadores/${p.id}`} className="card block p-3">
                <div className="flex items-center gap-2">
                  {alerts.length > 0 && (
                    <span className="text-rust" aria-label="Con alertas">
                      ▲
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-2">
                  <Meter value={st.adherence} />
                </div>
                <dl className="mt-2 grid grid-cols-4 gap-2 text-center">
                  {[
                    ["carga 7 d", nf.format(st.acute)],
                    ["vs. prom.", st.ratio === null ? "–" : `${st.ratio.toFixed(2).replace(".", ",")}x`],
                    ["esfuerzo", st.avgRpe === null ? "–" : String(st.avgRpe).replace(".", ",")],
                    ["partidos", st.matches.played ? String(st.matches.played) : "–"],
                  ].map(([l, v]) => (
                    <div key={l} className="rounded-lg bg-paper py-1.5">
                      <dt className="text-[11px] text-soft">{l}</dt>
                      <dd className={`font-display font-bold tabular-nums ${l === "vs. prom." && st.ratio !== null && st.ratio >= 1.5 ? "text-rival" : ""}`}>{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 text-xs text-soft">
                  Último registro: {st.lastLog ? formatDate(st.lastLog.date) : "ninguno"}
                  {!p.lastSeenAt ? " · no abrió su link" : ""}
                </p>
              </Link>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-2xl bg-white md:block">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-sand text-xs uppercase tracking-wider text-soft">
              <tr>
                {SORTS.map((c) => (
                  <th key={c.k} className={`p-0 font-semibold ${c.right ? "text-right" : ""}`} aria-sort={sort.k === c.k ? (sort.desc ? "descending" : "ascending") : undefined}>
                    <button className={`w-full p-3 uppercase tracking-wider hover:text-ink ${c.right ? "text-right" : "text-left"} ${sort.k === c.k ? "text-ink" : ""}`} onClick={() => sortBy(c.k)}>
                      {c.label}
                      {sort.k === c.k ? (sort.desc ? " ↓" : " ↑") : ""}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {sorted.map(({ p, st, alerts }) => (
                <tr key={p.id}>
                  <td className="min-w-[13rem] p-3">
                    <Link viewTransition to={`/app/jugadores/${p.id}`} className="whitespace-nowrap font-semibold hover:underline">
                      {alerts.length > 0 && (
                        <span className="mr-1 text-rust" aria-label="Con alertas">
                          ▲
                        </span>
                      )}
                      {p.name}
                    </Link>
                    <StatusBadge status={p.status} className="ml-2" />
                    {!p.lastSeenAt && <span className="block text-xs text-mute">no abrió su link</span>}
                  </td>
                  <td className="p-3">
                    <Meter value={st.adherence} />
                  </td>
                  <td className="p-3 text-right tabular-nums">{nf.format(st.acute)}</td>
                  <td className={`p-3 text-right tabular-nums ${st.ratio !== null && st.ratio >= 1.5 ? "font-bold text-rival" : ""}`}>{st.ratio === null ? "–" : `${st.ratio.toFixed(2).replace(".", ",")}x`}</td>
                  <td className="p-3 text-right tabular-nums">{st.avgRpe === null ? "–" : String(st.avgRpe).replace(".", ",")}</td>
                  <td className="p-3 text-right tabular-nums">{st.matches.played ? `${st.matches.played}${st.matches.goals ? ` · ${st.matches.goals} g` : ""}` : "–"}</td>
                  <td className="p-3 text-soft">{st.lastLog ? formatDate(st.lastLog.date) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-mute">“vs. promedio” compara la carga de los últimos 7 días con el promedio semanal del último mes. Un salto por encima de 1,5x conviene mirarlo y charlarlo: es una señal para ajustar, no un diagnóstico.</p>
      </section>

    </div>
  );
}
