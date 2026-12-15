import { useState } from "react";
import { Link, useNavigate, useRevalidator } from "react-router";
import type { Route } from "./+types/player-detail";
import { SessionRow, sessionsFor } from "~/components/SessionRow";
import { PlayerForm } from "~/components/TeamForms";
import { getStore } from "~/lib/store";
import { initials } from "~/lib/util";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [groups, players, sessions] = await Promise.all([store.listGroups(), store.listPlayers(), store.listSessions()]);
  const player = players.find((p) => p.id === params.id);
  if (!player) throw new Response("No encontrado", { status: 404 });
  return { player, groups, players, sessions: sessionsFor(player, sessions) };
}

export default function PlayerDetail({ loaderData }: Route.ComponentProps) {
  const { player, groups, players, sessions } = loaderData;
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const mine = groups.filter((g) => player.groupIds.includes(g.id));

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
              if (!window.confirm?.(`¿Borrar a ${player.name}?`)) return;
              await getStore().deletePlayer(player.id);
              navigate("/app/grupos");
            }}
          >
            Borrar jugador
          </button>
        </div>
      )}

      <section>
        <h2 className="mb-1 text-2xl font-bold">Su plan</h2>
        <p className="mb-3 text-sm text-soft">Lo que le asignaste a él y a sus grupos.</p>
        {sessions.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {sessions.map((s) => (
              <li key={s.id}>
                <SessionRow s={s} groups={groups} players={players} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-white p-4 text-soft">Todavía no tiene entrenamientos asignados.</p>
        )}
      </section>
    </div>
  );
}
