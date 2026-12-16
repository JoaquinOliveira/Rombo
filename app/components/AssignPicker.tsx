import { Link } from "react-router";
import type { Group, Player } from "~/lib/types";

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** Elegir a qué grupos y a qué jugadores va un entrenamiento. */
export function AssignPicker({
  groups,
  players,
  groupIds,
  playerIds,
  onChange,
}: {
  groups: Group[];
  players: Player[];
  groupIds: string[];
  playerIds: string[];
  onChange: (v: { groupIds: string[]; playerIds: string[] }) => void;
}) {
  if (!groups.length && !players.length)
    return (
      <p className="rounded-xl bg-paper p-3 text-sm text-soft">
        Todavía no cargaste grupos ni jugadores.{" "}
        <Link viewTransition to="/app/grupos" className="font-semibold text-rust">
          Crealos acá
        </Link>{" "}
        para asignarles entrenamientos.
      </p>
    );
  // Jugadores que ya reciben el entrenamiento por estar en un grupo elegido.
  const viaGroup = new Set(players.filter((p) => p.groupIds.some((g) => groupIds.includes(g))).map((p) => p.id));
  return (
    <div className="flex flex-col gap-3">
      {groups.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Grupos">
          {groups.map((g) => (
            <button key={g.id} type="button" className="chip gap-2" aria-pressed={groupIds.includes(g.id)} onClick={() => onChange({ groupIds: toggle(groupIds, g.id), playerIds })}>
              <span className="size-2.5 rounded-full ring-1 ring-white/70" style={{ background: g.color }} />
              {g.name}
            </button>
          ))}
        </div>
      )}
      {players.length > 0 && (
        <details className="group" open={playerIds.length > 0}>
          <summary className="cursor-pointer text-sm font-semibold text-soft">Jugadores sueltos {playerIds.length ? `(${playerIds.length})` : ""}</summary>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Jugadores">
            {players.map((p) =>
              viaGroup.has(p.id) && !playerIds.includes(p.id) ? (
                <span key={p.id} className="chip cursor-default opacity-60" title="Ya lo recibe por su grupo">
                  {p.name} ✓
                </span>
              ) : (
                <button key={p.id} type="button" className="chip" aria-pressed={playerIds.includes(p.id)} onClick={() => onChange({ groupIds, playerIds: toggle(playerIds, p.id) })}>
                  {p.name}
                </button>
              ),
            )}
          </div>
        </details>
      )}
    </div>
  );
}
