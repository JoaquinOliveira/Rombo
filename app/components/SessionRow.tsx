import { Link } from "react-router";
import { KindBadges } from "./GymBits";
import { routineMinutes } from "~/lib/gym";
import { assigneeNames } from "~/lib/session-text";
import type { Group, Player, TrainingSession } from "~/lib/types";
import { formatDate } from "~/lib/util";

export function SessionRow({ s, groups, players }: { s: TrainingSession; groups: Group[]; players: Player[] }) {
  const total = s.items.reduce((t, i) => t + i.minutes, 0) + routineMinutes(s.gym);
  const who = assigneeNames(s, groups, players);
  return (
    <Link to={`/app/sesiones/${s.id}`} className="card flex items-center justify-between gap-4 hover:ring-2 hover:ring-sand">
      <div className="min-w-0">
        <KindBadges field={s.items.length > 0} gym={s.gym.length > 0} />
        <p className="mt-1.5 font-display text-xl font-bold">{s.title || "Sesión sin nombre"}</p>
        <p className="text-sm text-soft">{[s.category, s.goal, formatDate(s.date)].filter(Boolean).join(" · ") || "Sin datos"}</p>
        {who.length > 0 && <p className="mt-1 truncate text-sm font-medium">Para: {who.join(", ")}</p>}
      </div>
      <p className="flex-none text-right">
        <span className="font-display text-3xl font-bold">{total}</span>
        <span className="block text-xs text-soft">min</span>
      </p>
    </Link>
  );
}

/** Entrenamientos que le llegan a un jugador: los suyos y los de sus grupos. */
export function sessionsFor(player: Player, sessions: TrainingSession[]) {
  return sessions.filter((s) => s.playerIds.includes(player.id) || s.groupIds.some((g) => player.groupIds.includes(g)));
}
