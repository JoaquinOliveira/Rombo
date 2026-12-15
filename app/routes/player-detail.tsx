import { useState } from "react";
import { Link, useNavigate, useRevalidator } from "react-router";
import type { Route } from "./+types/player-detail";
import { useAppData } from "./app-layout";
import { AlertList, Meter, Spark, Stat, WeekBars } from "~/components/Charts";
import { SessionRow } from "~/components/SessionRow";
import { PlayerForm } from "~/components/TeamForms";
import { PLANS } from "~/lib/plans";
import { gymProgress, playerAlerts, playerStats, sessionsFor } from "~/lib/stats";
import { getStore } from "~/lib/store";
import { formatDate, initials, todayLocal } from "~/lib/util";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [groups, players, sessions, logs] = await Promise.all([store.listGroups(), store.listPlayers(), store.listSessions(), store.listLogs()]);
  const player = players.find((p) => p.id === params.id);
  if (!player) throw new Response("No encontrado", { status: 404 });
  return { player, groups, players, allSessions: sessions, sessions: sessionsFor(player, sessions), logs: logs.filter((l) => l.playerId === player.id), mode: store.mode };
}

function LinkCard({ player, mode, onChange }: { player: Route.ComponentProps["loaderData"]["player"]; mode: "demo" | "supabase"; onChange: () => Promise<void> }) {
  const { profile } = useAppData();
  const [msg, setMsg] = useState<string | null>(null);
  const url = typeof window !== "undefined" ? `${window.location.origin}/unirme/${player.inviteCode}` : `/unirme/${player.inviteCode}`;
  const text = `Hola ${player.name.split(" ")[0]}! Te sumé a Rombo para que veas tus entrenamientos y registres lo que hacés. Entrá acá: ${url}`;
  const act = async (f: () => Promise<unknown>, ok: string) => {
    try {
      await f();
      setMsg(ok);
      await onChange();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo.");
    }
  };
  return (
    <section className="card flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Su cuenta</h2>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${player.linkedUserId ? "bg-pitch text-paper" : "bg-paper-2 text-soft"}`}>{player.linkedUserId ? "Vinculado" : "Sin vincular"}</span>
      </div>
      {player.linkedUserId ? (
        <p className="text-sm text-soft">Ve su plan en el celular y registra lo que hace. Cuenta para el tope de tu plan {PLANS[profile.plan].name}.</p>
      ) : (
        <>
          <p className="text-sm text-soft">Mandale este link. Entra con su Google o su mail y queda vinculado a vos.</p>
          <p className="rounded-xl bg-paper p-3 text-center font-mono text-2xl font-bold tracking-[0.3em]">{player.inviteCode}</p>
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
        </>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link to={`/app/jugadores/${player.id}/vista`} className="font-semibold text-rust">
          Ver la app como {player.name.split(" ")[0]}
        </Link>
        {mode === "demo" && !player.linkedUserId && (
          <button className="font-semibold text-soft hover:text-ink" onClick={() => act(() => getStore().simulateLink(player.id), "Vinculado (simulado).")}>
            Simular que se vinculó
          </button>
        )}
        {player.linkedUserId ? (
          <button className="font-semibold text-soft hover:text-ink" onClick={() => window.confirm?.(`¿Desvincular a ${player.name}? Deja de ver su plan; sus registros quedan.`) && act(() => getStore().unlinkPlayer(player.id), "Desvinculado.")}>
            Desvincular
          </button>
        ) : (
          <button className="font-semibold text-soft hover:text-ink" onClick={() => act(() => getStore().renewInviteCode(player.id), "Código nuevo generado. El anterior ya no sirve.")}>
            Generar otro código
          </button>
        )}
      </div>
      {msg && (
        <p className="text-sm font-medium text-pitch" role="status">
          {msg}
        </p>
      )}
    </section>
  );
}

export default function PlayerDetail({ loaderData }: Route.ComponentProps) {
  const { player, groups, players, allSessions, sessions, logs, mode } = loaderData;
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

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link to="/app/grupos" className="text-sm font-semibold text-soft hover:text-ink">
          ← Jugadores
        </Link>
        <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-full bg-ink font-display text-xl font-bold text-paper">{initials(player.name)}</span>
            <div>
              <p className="eyebrow">{player.position || "Jugador"}</p>
              <h1 className="text-4xl font-bold md:text-5xl">{player.name}</h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => setEditing((x) => !x)}>
              Editar
            </button>
            <Link to={`/app/sesiones/nueva?tipo=gimnasio&jugador=${player.id}`} className="btn-accent">
              + Rutina individual
            </Link>
          </div>
        </header>
        <div className="mt-4 flex flex-wrap gap-2">
          {mine.map((g) => (
            <Link key={g.id} to={`/app/grupos/${g.id}`} className="rounded-full px-3 py-1 text-sm font-semibold text-white" style={{ background: g.color }}>
              {g.name}
            </Link>
          ))}
        </div>
        {player.notes && <p className="mt-3 rounded-xl bg-gold/30 p-3">{player.notes}</p>}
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
          <section className="card">
            <WeekBars weeks={st.weeks} />
          </section>
        </div>
        <LinkCard player={player} mode={mode} onChange={reload} />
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
        <h2 className="mb-1 text-2xl font-bold">Su plan</h2>
        <p className="mb-3 text-sm text-soft">Lo que le asignaste a él y a sus grupos, con lo que registró.</p>
        {sessions.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {sessions.map((s) => {
              const l = byLog.get(s.id);
              return (
                <li key={s.id} className="flex flex-col gap-1">
                  <SessionRow s={s} groups={groups} players={players} />
                  {l && (
                    <p className="px-2 text-sm text-soft">
                      {l.done ? `✓ Hecho ${formatDate(l.date)} · esfuerzo ${l.rpe}/10 · ${l.minutes} min` : "✗ No lo pudo hacer"}
                      {l.notes && ` · “${l.notes}”`}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-2xl bg-white p-4 text-soft">Todavía no tiene entrenamientos asignados.</p>
        )}
      </section>
    </div>
  );
}
