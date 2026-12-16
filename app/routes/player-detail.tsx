import { useState } from "react";
import { Link, useNavigate, useRevalidator } from "react-router";
import { BackLink } from "~/components/BackLink";
import type { Route } from "./+types/player-detail";
import { AlertList, Meter, Spark, Stat, WeekBars } from "~/components/Charts";
import { ImportSheet } from "~/components/ImportSheet";
import { SessionRow } from "~/components/SessionRow";
import { STATUS_LABEL, StatusBadge, TestResults } from "~/components/PlayerBits";
import { PlayerForm } from "~/components/TeamForms";
import { downloadCsv } from "~/lib/csv";
import { matchLine } from "~/lib/session-text";
import { gymProgress, loadSummary, playerAlerts, playerStats, sessionsFor } from "~/lib/stats";
import { getStore } from "~/lib/store";
import { fmtTest, testByKey } from "~/lib/tests";
import type { Player, PlayerStatus, TrainingSession, WorkoutLog } from "~/lib/types";
import { cx, formatDate, initials, todayLocal } from "~/lib/util";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [groups, players, sessions, logs, tests] = await Promise.all([store.listGroups(), store.listPlayers(), store.listSessions(), store.listLogs(), store.listTests()]);
  const player = players.find((p) => p.id === params.id);
  if (!player) throw new Response("No encontrado", { status: 404 });
  // Lo más reciente primero; lo que no tiene fecha, al final.
  const mine = sessionsFor(player, sessions).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return { player, groups, players, allSessions: sessions, sessions: mine, logs: logs.filter((l) => l.playerId === player.id), tests: tests.filter((t) => t.playerId === player.id) };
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
            className={cx("rounded-lg px-2 py-2 text-sm font-semibold", status === k ? (k === "injured" ? "bg-rival text-white" : k === "return" ? "bg-gold text-ink" : "bg-white shadow-sm") : "text-soft")}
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
  if (!l.done) return l.injured ? "Lesionado" : s.kind === "match" ? "No jugó" : l.source === "coach" ? "✗ Ausente" : "✗ No lo pudo hacer";
  const goals = s.kind === "match" && l.goals ? (l.goals === 1 ? "1 gol" : `${l.goals} goles`) : "";
  return [`✓ ${s.kind === "match" ? "Jugó" : "Presente"} ${formatDate(l.date)}`, l.minutes ? `${l.minutes} min` : "", goals, l.rpe ? `esfuerzo ${l.rpe}/10` : ""].filter(Boolean).join(" · ");
}

export default function PlayerDetail({ loaderData }: Route.ComponentProps) {
  const { player, groups, players, allSessions, sessions, logs, tests } = loaderData;
  const [all, setAll] = useState(false);
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const mine = groups.filter((g) => player.groupIds.includes(g.id));
  const today = todayLocal();
  const st = playerStats(player, allSessions, logs, today);
  const alerts = playerAlerts(st);
  const progress = gymProgress(player.id, allSessions, logs);
  const byLog = new Map(logs.map((l) => [l.sessionId, l]));
  const reload = async () => {
    await revalidate();
  };
  const shown = all ? sessions : sessions.slice(0, 8);

  const exportCsv = () => {
    const rows: (string | number | null)[][] = [["Fecha", "Tipo", "Sesión", "Presente", "Esfuerzo (1-10)", "Minutos", "Goles", "Gimnasio"]];
    for (const s of [...sessions].reverse()) {
      const l = byLog.get(s.id);
      if (!l) continue;
      rows.push([
        l.date,
        s.kind === "match" ? "Partido" : "Entrenamiento",
        s.kind === "match" ? matchLine(s) : s.title,
        l.done ? "Sí" : l.injured ? "Lesionado" : "No",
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

  return (
    <div className="flex flex-col gap-8">
      <div>
        <BackLink to="/app/grupos">Jugadores</BackLink>
        <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-full bg-ink font-display text-xl font-bold text-paper">{initials(player.name)}</span>
            <div>
              <p className="eyebrow">{player.position || "Jugador"}</p>
              <h1 className="text-4xl font-bold md:text-5xl">{player.name}</h1>
              <StatusBadge status={player.status} className="mt-2" />
            </div>
          </div>
          <div className="actions w-full sm:w-auto print:hidden">
            <button className="btn-ghost" onClick={() => setEditing((x) => !x)}>
              Editar
            </button>
            <Link viewTransition to={`/app/sesiones/nueva?tipo=gimnasio&jugador=${player.id}`} className="btn-accent">
              + Rutina individual
            </Link>
          </div>
        </header>
        <div className="mt-4 flex flex-wrap gap-2">
          {mine.map((g) => (
            <Link viewTransition key={g.id} to={`/app/grupos/${g.id}`} className="rounded-full px-3 py-1 text-sm font-semibold text-white" style={{ background: g.color }}>
              {g.name}
            </Link>
          ))}
        </div>
        {player.notes && <p className="mt-3 rounded-xl bg-gold/30 p-3">{player.notes}</p>}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm print:hidden">
          <button className="font-semibold text-rust" onClick={exportCsv}>
            Descargar Excel
          </button>
          <ImportSheet player={player} onDone={revalidate} />
          <button className="font-semibold text-rust" onClick={() => window.print()}>
            Imprimir o guardar PDF
          </button>
        </div>
      </div>

      {editing && (
        <div className="card">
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

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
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
          {st.matches.played > 0 && (
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat value={st.matches.played} label={st.matches.played === 1 ? "partido jugado" : "partidos jugados"} />
              <Stat value={st.matches.minutes} label="minutos en partidos" />
              <Stat value={st.matches.goals} label={st.matches.goals === 1 ? "gol" : "goles"} />
              <Stat value={Math.round(st.matches.minutes / st.matches.played)} label="minutos por partido" />
            </section>
          )}
          <section className="card">
            <WeekBars weeks={st.weeks} />
          </section>
        </div>
        <div className="flex flex-col gap-6 print:hidden">
          <StatusCard key={player.id} player={player} onSaved={reload} />
          <LinkCard player={player} onChange={reload} />
        </div>
      </div>

      {progress.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Progreso en el gimnasio</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
        </section>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-2xl font-bold">Tests físicos</h2>
          <Link viewTransition to="/app/tests" className="text-sm font-semibold text-rust print:hidden">
            Tomar un test
          </Link>
        </div>
        {tests.length ? <TestResults tests={tests} /> : <p className="rounded-2xl bg-white p-4 text-soft">Todavía no tiene tests. Salto, sprint o resistencia: se toman a todo el grupo de una.</p>}
      </section>

      <section>
        <h2 className="mb-1 text-2xl font-bold">Entrenamientos y partidos</h2>
        <p className="mb-3 text-sm text-soft">Lo que le asignaste a él y a sus grupos, con lo que confirmaste en la asistencia.</p>
        {sessions.length ? (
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
                      <span className="text-soft">Gimnasio:</span> {loadSummary(s, l)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-2xl bg-white p-4 text-soft">Todavía no tiene entrenamientos asignados.</p>
        )}
        {sessions.length > shown.length && (
          <button className="btn-ghost mt-4 print:hidden" onClick={() => setAll(true)}>
            Ver las {sessions.length - shown.length} anteriores
          </button>
        )}
      </section>
    </div>
  );
}
