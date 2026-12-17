import { useState } from "react";
import { Link, useNavigate, useRevalidator } from "react-router";
import { BackLink } from "~/components/BackLink";
import type { Route } from "./+types/player-detail";
import { AlertList, Meter, Spark, Stat, WeekBars } from "~/components/Charts";
import { ImportSheet } from "~/components/ImportSheet";
import { SessionRow } from "~/components/SessionRow";
import { ScheduleCard } from "~/components/ScheduleBits";
import { DAYS_SHORT, sortSlots } from "~/lib/schedule";
import { Block, SectionTabs, useSection, type Tab } from "~/components/Tabs";
import { STATUS_LABEL, StatusBadge, TestResults } from "~/components/PlayerBits";
import { PlayerForm } from "~/components/TeamForms";
import { downloadCsv } from "~/lib/csv";
import { matchLine } from "~/lib/session-text";
import { ABSENCE_LABEL, attendance, attendanceAlerts, progressReport } from "~/lib/attendance";
import { AttendanceCard, PERIODS, PeriodPicker, ProgressList, type PeriodKey } from "~/components/AttendanceBits";
import { addDays, gymProgress, loadSummary, playerAlerts, playerStats, sessionsFor } from "~/lib/stats";
import { getStore, myArea } from "~/lib/store";
import { fmtTest, testByKey } from "~/lib/tests";
import type { Player, PlayerStatus, TrainingSession, WorkoutLog } from "~/lib/types";
import { cx, formatDate, initials, todayLocal } from "~/lib/util";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [groups, players, sessions, logs, tests, area] = await Promise.all([store.listGroups(), store.listPlayers(), store.listSessions(), store.listLogs(), store.listTests(), myArea()]);
  const player = players.find((p) => p.id === params.id);
  if (!player) throw new Response("No encontrado", { status: 404 });
  // Lo más reciente primero; lo que no tiene fecha, al final.
  const mine = sessionsFor(player, sessions).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return { area, player, groups, players, allSessions: sessions, sessions: mine, logs: logs.filter((l) => l.playerId === player.id), tests: tests.filter((t) => t.playerId === player.id) };
}

/** "hoy", "ayer", "hace 5 días". */
function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return days <= 0 ? "hoy" : days === 1 ? "ayer" : `hace ${days} días`;
}

export function portalUrl(token: string) {
  return typeof window !== "undefined" ? `${window.location.origin}/p/${token}` : `/p/${token}`;
}

function LinkCard({ player, onChange }: { player: Route.ComponentProps["loaderData"]["player"]; onChange: () => Promise<void> }) {
  const [msg, setMsg] = useState<string | null>(null);
  const url = portalUrl(player.accessToken);
  const text = `Hola ${player.name.split(" ")[0]}! Este es tu link de Rombo: ahí ves tus entrenamientos, los avisos y cómo venís progresando. No necesitás cuenta. Es solo tuyo, no lo compartas: ${url}`;
  return (
    <section className="card flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Su link personal</h2>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${player.lastSeenAt ? "bg-pitch text-paper" : "bg-paper-2 text-soft"}`}>{player.lastSeenAt ? `Entró ${ago(player.lastSeenAt)}` : "Todavía no entró"}</span>
      </div>
      <p className="text-sm text-soft">Lo abre en el celular, sin crear cuenta, y ve su plan, tus avisos, su historial y su progreso. Solo mira: lo que queda registrado lo confirmás vos en la asistencia. Si es menor, mandáselo a la familia.</p>
      <div className="flex flex-wrap gap-2">
        <a className="btn-accent" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          Mandar por WhatsApp
        </a>
        <button
          className="btn-ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setMsg("Link copiado.");
            } catch {
              setMsg(url);
            }
          }}
        >
          Copiar link
        </button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link viewTransition to={`/app/jugadores/${player.id}/vista`} className="font-semibold text-rust">
          Ver lo que ve {player.name.split(" ")[0]}
        </Link>
        <button
          className="font-semibold text-soft hover:text-ink"
          onClick={async () => {
            if (!window.confirm?.("¿Cambiar el link? El anterior deja de andar y tenés que mandarle el nuevo.")) return;
            try {
              await getStore().renewAccessToken(player.id);
              setMsg("Link nuevo listo. El anterior ya no anda.");
              await onChange();
            } catch (e) {
              setMsg(e instanceof Error ? e.message : "No se pudo.");
            }
          }}
        >
          Cambiar link
        </button>
      </div>
      {msg && (
        <p className="break-all text-sm font-medium text-pitch" role="status">
          {msg}
        </p>
      )}
    </section>
  );
}

/** Disponible, lesionado o en vuelta progresiva, con una nota que ve el jugador. */
function StatusCard({ player, onSaved }: { player: Player; onSaved: () => Promise<void> }) {
  const [status, setStatus] = useState<PlayerStatus>(player.status);
  const [note, setNote] = useState(player.statusNote);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const changed = status !== player.status || note.trim() !== player.statusNote;
  const save = async () => {
    setBusy(true);
    try {
      await getStore().savePlayer({
        id: player.id,
        name: player.name,
        position: player.position,
        notes: player.notes,
        groupIds: player.groupIds,
        status,
        statusNote: status === "ok" ? "" : note.trim(),
        statusSince: status === "ok" ? null : status === player.status ? player.statusSince : todayLocal(),
      });
      if (status === "ok") setNote("");
      setMsg("Estado guardado.");
      await onSaved();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Estado</h2>
        {player.status !== "ok" && player.statusSince && <span className="text-sm text-soft">desde {formatDate(player.statusSince)}</span>}
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-paper-2 p-1" role="radiogroup" aria-label="Estado del jugador">
        {(Object.keys(STATUS_LABEL) as PlayerStatus[]).map((k) => (
          <button
            key={k}
            role="radio"
            aria-checked={status === k}
            className={cx("rounded-lg px-2 py-2 text-sm font-semibold", status === k ? (k === "injured" ? "bg-rival text-[#fff]" : k === "return" ? "bg-gold text-ink" : "seg-on shadow-sm") : "text-soft")}
            onClick={() => setStatus(k)}
          >
            {STATUS_LABEL[k]}
          </button>
        ))}
      </div>
      {status !== "ok" && (
        <label>
          <span className="label">Qué tiene (lo ve el jugador)</span>
          <input className="field" id="status-note" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Desgarro isquio derecho, vuelve en 3 semanas" />
        </label>
      )}
      <p className="text-sm text-soft">
        {status === "injured" ? "No cuenta como falta ni dispara alertas. En la asistencia aparece al final." : status === "return" ? "Entrena con el grupo; en la asistencia se marca para que lo tengas en cuenta." : "Entrena normal."}
      </p>
      {changed && (
        <button className="btn-primary self-start" onClick={save} disabled={busy}>
          {busy ? "Guardando…" : "Guardar estado"}
        </button>
      )}
      {msg && !changed && (
        <p className="text-sm font-medium text-pitch" role="status">
          {msg}
        </p>
      )}
    </section>
  );
}

/** Lo que quedó registrado de un jugador en una sesión, en una línea. */
function logLine(s: TrainingSession, l: WorkoutLog) {
  if (!l.done) return l.absence && s.kind !== "match" ? `✗ Faltó · ${ABSENCE_LABEL[l.absence]}` : l.injured ? "Lesionado" : s.kind === "match" ? "No jugó" : l.source === "coach" ? "✗ Ausente" : "✗ No lo pudo hacer";
  const goals = s.kind === "match" && l.goals ? (l.goals === 1 ? "1 gol" : `${l.goals} goles`) : "";
  return [`✓ ${s.kind === "match" ? "Jugó" : "Presente"} ${formatDate(l.date)}`, l.minutes ? `${l.minutes} min` : "", goals, l.rpe ? `esfuerzo ${l.rpe}/10` : ""].filter(Boolean).join(" · ");
}

type Key = "resumen" | "gimnasio" | "cancha" | "tests" | "estado";

export default function PlayerDetail({ loaderData }: Route.ComponentProps) {
  const { area, player, groups, players, allSessions, sessions, logs, tests } = loaderData;
  const [all, setAll] = useState(false);
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const mine = groups.filter((g) => player.groupIds.includes(g.id));
  const groupDays = sortSlots(mine.flatMap((g) => g.schedule))
    .map((x) => `${DAYS_SHORT[x.day - 1]} ${x.time}`)
    .filter((v, i, a) => a.indexOf(v) === i)
    .join(", ");
  const ownDays = sortSlots(player.schedule)
    .map((x) => `${DAYS_SHORT[x.day - 1]} ${x.time}`)
    .join(", ");
  const today = todayLocal();
  const st = playerStats(player, allSessions, logs, today);
  const alerts = [...attendanceAlerts(player, allSessions, logs, today), ...playerAlerts(st)];
  const [period, setPeriod] = useState<PeriodKey>("90");
  const periodText = PERIODS.find((x) => x[0] === period)![2];
  const att = attendance(player, allSessions, logs, today, period === "all" ? null : addDays(today, -(Number(period) - 1)));
  const report = progressReport(player, allSessions, logs, tests, today);
  const progress = gymProgress(player.id, allSessions, logs);
  const byLog = new Map(logs.map((l) => [l.sessionId, l]));
  const reload = async () => {
    await revalidate();
  };
  const gymSessions = sessions.filter((s) => s.kind !== "match" && s.gym.length > 0);
  const fieldSessions = sessions.filter((s) => s.kind === "match" || s.items.length > 0);
  const next = [...sessions].filter((s) => s.date && s.date >= today).sort((a, b) => a.date!.localeCompare(b.date!))[0];

  const tabs: Tab<Key>[] = [
    { key: "resumen", label: "Resumen" },
    ...(area !== "field" ? [{ key: "gimnasio" as const, label: "Gimnasio" }] : []),
    ...(area !== "gym" ? [{ key: "cancha" as const, label: "Cancha" }] : []),
    { key: "tests", label: "Tests", count: tests.length || undefined },
    { key: "estado", label: "Estado" },
  ];
  const tab = useSection(tabs);

  const exportCsv = () => {
    const rows: (string | number | null)[][] = [["Fecha", "Tipo", "Sesión", "Presente", "Esfuerzo (1-10)", "Minutos", "Goles", "Gimnasio"]];
    for (const s of [...sessions].reverse()) {
      const l = byLog.get(s.id);
      if (!l) continue;
      rows.push([
        l.date,
        s.kind === "match" ? "Partido" : "Entrenamiento",
        s.kind === "match" ? matchLine(s) : s.title,
        l.done ? "Sí" : l.absence ? `No (${ABSENCE_LABEL[l.absence]})` : l.injured ? "No (lesionado)" : "No",
        l.rpe,
        l.minutes,
        s.kind === "match" ? (l.goals ?? 0) : null,
        loadSummary(s, l),
      ]);
    }
    if (tests.length) {
      rows.push([], ["Tests físicos"], ["Fecha", "Test", "Resultado"]);
      for (const t of tests) rows.push([t.date, testByKey.get(t.test)?.name ?? t.test, fmtTest(t.test, t.value)]);
    }
    downloadCsv(`Rombo - ${player.name}`, rows);
  };

  /** Historial de sesiones con lo que quedó registrado en cada una. */
  const history = (list: TrainingSession[], empty: string) => {
    const shown = all ? list : list.slice(0, 6);
    return list.length ? (
      <>
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((s) => {
            const l = byLog.get(s.id);
            return (
              <li key={s.id} className="flex flex-col gap-1">
                <SessionRow s={s} groups={groups} players={players} />
                {l && (
                  <p className="px-2 text-sm text-soft">
                    {logLine(s, l)}
                    {l.notes && ` · “${l.notes}”`}
                  </p>
                )}
                {l && loadSummary(s, l) && (
                  <p className="px-2 text-sm">
                    <span className="text-soft">Cargas:</span> {loadSummary(s, l)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        {list.length > shown.length && (
          <button className="btn-ghost self-start print:hidden" onClick={() => setAll(true)}>
            Ver las {list.length - shown.length} anteriores
          </button>
        )}
      </>
    ) : (
      <p className="rounded-2xl bg-white p-4 text-soft">{empty}</p>
    );
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col">
      <BackLink to="/app/grupos">Plantel</BackLink>
      <header className="mt-3 mb-5 flex flex-wrap items-center gap-4">
        <span className="grid size-14 flex-none place-items-center rounded-full bg-ink font-display text-xl font-bold text-paper">{initials(player.name)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.75rem] font-bold leading-tight [overflow-wrap:anywhere] md:text-5xl">{player.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-soft">
            {player.position || "Jugador"}
            <StatusBadge status={player.status} />
            {mine.map((g) => (
              <Link viewTransition key={g.id} to={`/app/grupos/${g.id}`} className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-[#fff]" style={{ background: g.color }}>
                {g.name}
              </Link>
            ))}
          </p>
        </div>
        <button type="button" className="btn-ghost min-h-10 px-4 text-sm print:hidden" onClick={() => setEditing((x) => !x)} aria-expanded={editing}>
          {editing ? "Cerrar" : "Editar"}
        </button>
      </header>

      {editing && (
        <div className="card mb-6">
          <PlayerForm
            initial={player}
            groups={groups}
            onCancel={() => setEditing(false)}
            onSave={async (p) => {
              await getStore().savePlayer({ ...p, id: player.id });
              setEditing(false);
              await revalidate();
            }}
          />
          <button
            className="mt-4 text-sm font-semibold text-rival hover:underline"
            onClick={async () => {
              if (!window.confirm?.(`¿Borrar a ${player.name}? Se borran también sus registros.`)) return;
              await getStore().deletePlayer(player.id);
              navigate("/app/grupos");
            }}
          >
            Borrar jugador
          </button>
        </div>
      )}

      <SectionTabs tabs={tabs} current={tab} label={`Secciones de ${player.name}`} />

      {tab === "resumen" && (
        <div className="flex flex-col gap-8">
          {player.notes && <p className="rounded-xl bg-gold/30 p-3">{player.notes}</p>}
          <Link to="?ver=estado" replace preventScrollReset viewTransition data-nav="tab" className="card tap -mb-4 flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Entrena</span>
              <span className="block text-sm text-soft">
                {[groupDays && `${groupDays} con su grupo`, ownDays && `${ownDays} aparte`].filter(Boolean).join(" · ") || "Sin días fijos todavía"}
              </span>
            </span>
            <span className="flex-none text-sm font-semibold text-rust">{player.schedule.length ? "Cambiar" : "Sumar días"}</span>
          </Link>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat value={<Meter value={st.adherence} />} label="cumplimiento" hint={`${st.done} de ${st.assigned} · 28 días`} />
            <Stat value={st.avgRpe === null ? "–" : String(st.avgRpe).replace(".", ",")} label="esfuerzo promedio" />
            <Stat value={st.ratio === null ? "–" : `${st.ratio.toFixed(2).replace(".", ",")}x`} label="carga vs. promedio" />
            <Stat value={st.streak} label={st.streak === 1 ? "semana seguida" : "semanas seguidas"} />
          </section>
          {alerts.length > 0 && (
            <section className="card border-2 border-rust/30">
              <AlertList alerts={alerts} />
            </section>
          )}
          <Block title="Asistencia">
            <div className="self-start">
              <PeriodPicker value={period} onChange={setPeriod} />
            </div>
            <AttendanceCard att={att} period={periodText} />
          </Block>
          <Block title="Cómo viene" hint={report.length ? "Gimnasio y tests, del primer registro al último, y qué lo explica." : undefined}>
            {report.length ? (
              <ProgressList items={report} />
            ) : (
              <p className="rounded-2xl bg-white p-4 text-soft">Cuando tenga al menos dos registros de kilos en un ejercicio o dos tomas de un test, acá ves si progresa, si está estancado o si bajó, y por qué.</p>
            )}
          </Block>
          <section className="card">
            <WeekBars weeks={st.weeks} />
          </section>
          <Block title="Lo próximo">
            {next ? <SessionRow s={next} groups={groups} players={players} /> : <p className="rounded-2xl bg-white p-4 text-soft">No tiene nada planificado todavía.</p>}
          </Block>
          <LinkCard player={player} onChange={reload} />
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm print:hidden">
            <button className="font-semibold text-rust" onClick={exportCsv}>
              Descargar Excel
            </button>
            <ImportSheet player={player} onDone={revalidate} />
            <button className="font-semibold text-rust" onClick={() => window.print()}>
              Imprimir o guardar PDF
            </button>
          </div>
        </div>
      )}

      {tab === "gimnasio" && (
        <div className="flex flex-col gap-8">
          <div className="actions print:hidden">
            <Link viewTransition to={`/app/sesiones/nueva?tipo=gimnasio&jugador=${player.id}`} className="btn-accent">
              + Rutina individual
            </Link>
          </div>
          <Block title="Progreso de kilos" hint={progress.length ? "Del primer registro al último, por ejercicio." : undefined}>
            {progress.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {progress.map((g) => {
                  const first = g.points[0]!.kg;
                  const last = g.points[g.points.length - 1]!.kg;
                  return (
                    <li key={g.exerciseId} className="card flex items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <p className="font-semibold">{g.title}</p>
                        <p className="text-sm text-soft">
                          {first} → <b className="text-ink">{last} kg</b> {last > first && <span className="text-pitch">(+{Math.round((last - first) * 10) / 10})</span>}
                        </p>
                      </div>
                      <Spark points={g.points} />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="rounded-2xl bg-white p-4 text-soft">
                Cuando cargues los kilos en la asistencia, acá ves cómo progresa en cada ejercicio. ¿Tenés su historial en un Excel?{" "}
                <span className="inline-block">
                  <ImportSheet player={player} onDone={revalidate} />
                </span>
              </div>
            )}
          </Block>
          <Block title="Rutinas">{history(gymSessions, "Todavía no tiene rutinas de gimnasio.")}</Block>
        </div>
      )}

      {tab === "cancha" && (
        <div className="flex flex-col gap-8">
          {st.matches.played > 0 && (
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat value={st.matches.played} label={st.matches.played === 1 ? "partido jugado" : "partidos jugados"} />
              <Stat value={st.matches.minutes} label="minutos en partidos" />
              <Stat value={st.matches.goals} label={st.matches.goals === 1 ? "gol" : "goles"} />
              <Stat value={Math.round(st.matches.minutes / st.matches.played)} label="minutos por partido" />
            </section>
          )}
          <Block title="Entrenamientos y partidos" hint="Con lo que confirmaste en la asistencia.">
            {history(fieldSessions, "Todavía no tiene sesiones de cancha ni partidos.")}
          </Block>
        </div>
      )}

      {tab === "tests" && (
        <Block
          title="Tests físicos"
          action={
            <Link viewTransition to="/app/tests" className="text-sm font-semibold text-rust print:hidden">
              Tomar un test
            </Link>
          }
        >
          {tests.length ? <TestResults tests={tests} /> : <p className="rounded-2xl bg-white p-4 text-soft">Todavía no tiene tests. Salto, sprint o resistencia: se toman a todo el grupo de una.</p>}
        </Block>
      )}

      {tab === "estado" && (
        <div className="flex flex-col gap-6">
          <StatusCard key={player.id} player={player} onSaved={reload} />
          {player.statusSince && player.status !== "ok" && (
            <p className="text-sm text-soft">
              {STATUS_LABEL[player.status]} desde el {formatDate(player.statusSince)}.
            </p>
          )}
          <ScheduleCard
            title="Sus días propios"
            hint={`Si entrena aparte de su grupo (individual, recuperación, refuerzo), cargá sus días y horas: te aparecen en Hoy y en el Calendario para armarle la sesión.${groupDays ? ` Con su grupo ya entrena ${groupDays}.` : ""}`}
            empty="Solo entrena con su grupo."
            slots={player.schedule}
            onChange={async (schedule) => {
              await getStore().savePlayer({ id: player.id, name: player.name, position: player.position, notes: player.notes, groupIds: player.groupIds, schedule });
              await revalidate();
            }}
          />
        </div>
      )}
    </div>
  );
}
