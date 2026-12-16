import { Link } from "react-router";
import { SessionBadges } from "./GymBits";
import { assigneeNames, matchLine, sessionHref } from "~/lib/session-text";
import { sessionMinutes } from "~/lib/stats";
import type { Group, Player, TrainingSession } from "~/lib/types";
import { formatDate } from "~/lib/util";
import { useOwnerName } from "~/routes/app-layout";

export function SessionRow({ s, groups, players }: { s: TrainingSession; groups: Group[]; players: Player[] }) {
  const total = sessionMinutes(s);
  const match = s.kind === "match";
  const who = assigneeNames(s, groups, players);
  const by = useOwnerName()(s.ownerId);
  return (
    <Link viewTransition to={sessionHref(s)} className="card flex items-center justify-between gap-4 hover:ring-2 hover:ring-sand">
      <div className="min-w-0">
        <SessionBadges s={s} />
        <p className="mt-1.5 font-display text-xl font-bold">{match ? matchLine({ ...s, result: "" }) : s.title || "Sesión sin nombre"}</p>
        <p className="text-sm text-soft">{[match ? s.goal : s.category, match ? "" : s.goal, formatDate(s.date)].filter(Boolean).join(" · ") || "Sin datos"}</p>
        {who.length > 0 && <p className="mt-1 truncate text-sm font-medium">Para: {who.join(", ")}</p>}
        {by && <p className="mt-0.5 text-xs text-soft">Armada por {by}</p>}
      </div>
      {match ? (
        <p className="flex-none text-right">
          <span className="font-display text-3xl font-bold">{s.result || "–"}</span>
          <span className="block text-xs text-soft">resultado</span>
        </p>
      ) : (
        <p className="flex-none text-right">
          <span className="font-display text-3xl font-bold">{total}</span>
          <span className="block text-xs text-soft">min</span>
        </p>
      )}
    </Link>
  );
}

export { sessionsFor } from "~/lib/stats";
