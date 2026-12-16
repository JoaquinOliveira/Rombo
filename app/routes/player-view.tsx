import { Link } from "react-router";
import type { Route } from "./+types/player-view";
import { useAppData } from "./app-layout";
import { AthleteHome } from "~/components/AthleteHome";
import { BASE_EXERCISES } from "~/lib/base-exercises";
import { getStore } from "~/lib/store";
import type { Exercise } from "~/lib/types";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [players, sessions, logs, mine, allNotices, tests] = await Promise.all([store.listPlayers(), store.listSessions(), store.listLogs(), store.listMyExercises(), store.listNotices(), store.listTests()]);
  const player = players.find((p) => p.id === params.id);
  if (!player) throw new Response("No encontrado", { status: 404 });
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString();
  const notices = allNotices.filter((n) => n.createdAt > monthAgo && (!n.groupIds.length || n.groupIds.some((g) => player.groupIds.includes(g))));
  return { player, sessions, logs, notices, tests: tests.filter((t) => t.playerId === player.id), exercises: new Map<string, Exercise>([...mine, ...BASE_EXERCISES].map((e) => [e.id, e])) };
}

/** El entrenador ve exactamente lo que ve el jugador. Es solo lectura, igual que para él. */
export default function PlayerView({ loaderData }: Route.ComponentProps) {
  const { player, sessions, logs, exercises, notices, tests } = loaderData;
  const { profile } = useAppData();
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-sand p-3">
        <p className="text-sm">
          <b>Así ve {player.name} su link.</b> Lo que confirmás en la asistencia (presencia, esfuerzo, pesos, minutos y goles) y sus tests le aparecen acá.
        </p>
        <Link viewTransition to={`/app/jugadores/${player.id}`} className="btn-ghost">
          Volver a su ficha
        </Link>
      </div>
      <div className="mx-auto max-w-2xl">
        <AthleteHome
          player={player}
          coachName={profile.fullName}
          sessions={sessions}
          logs={logs}
          exercises={exercises}
          notices={notices}
          tests={tests}
        />
      </div>
    </div>
  );
}
