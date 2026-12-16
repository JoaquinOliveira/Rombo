import { useState } from "react";
import { Link } from "react-router";
import { Fab, newActions } from "~/components/Fab";
import type { Route } from "./+types/sessions";
import { Empty, PageHeader } from "~/components/bits";
import { SessionRow } from "~/components/SessionRow";
import { BackLink } from "~/components/BackLink";
import { inArea, scoped } from "~/lib/scope";
import { getStore } from "~/lib/store";
import type { TrainingSession } from "~/lib/types";
import { todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [s0, g0, p0] = await Promise.all([store.listSessions(), store.listGroups(), store.listPlayers()]);
  const { sessions, groups, players, area } = await inArea(await scoped({ sessions: s0, groups: g0, players: p0 }));
  return { sessions, groups, players, area };
}

type Kind = "" | "field" | "gym" | "match";

export default function Sessions({ loaderData }: Route.ComponentProps) {
  const { sessions, groups, players, area } = loaderData;
  const [kind, setKind] = useState<Kind>("");
  const [group, setGroup] = useState("");
  const isMatch = (s: TrainingSession) => s.kind === "match";
  // Solo los filtros que tienen sentido para lo que trabaja este entrenador.
  const kinds = (
    [
      ["", "Todas"],
      ["field", "Con cancha"],
      ["gym", "Con gimnasio"],
      ["match", "Partidos"],
    ] as [Kind, string][]
  ).filter(([k]) => !k || area === "both" || (area === "gym" ? k === "gym" : k !== "gym"));
  const list = sessions.filter(
    (s) =>
      (kind !== "field" || (!isMatch(s) && s.items.length > 0)) &&
      (kind !== "gym" || (!isMatch(s) && s.gym.length > 0)) &&
      (kind !== "match" || isMatch(s)) &&
      (!group || s.groupIds.includes(group)),
  );
  // En la lista: lo que viene arriba (lo más cercano primero), después lo que ya pasó y al final lo que no tiene fecha.
  const today = todayLocal();
  const rank = (s: TrainingSession) => (!s.date ? 2 : s.date >= today ? 0 : 1);
  const ordered = [...list].sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? a.date!.localeCompare(b.date!) : (b.date ?? "").localeCompare(a.date ?? "")));
  return (
    <div className="mx-auto max-w-4xl">
      <Fab label="Nueva" actions={newActions(area)} />
      <BackLink to="/app/calendario">Calendario</BackLink>
      <PageHeader eyebrow="Planificación" title="Todas las sesiones" fab>
        {area !== "gym" && (
          <Link viewTransition to="/app/partidos/nuevo" className="btn-ghost">
            + Partido
          </Link>
        )}
        {area !== "field" && (
          <Link viewTransition to="/app/sesiones/nueva?tipo=gimnasio" className={area === "gym" ? "btn-accent" : "btn-ghost"}>
            + Gimnasio
          </Link>
        )}
        {area !== "gym" && (
          <Link viewTransition to="/app/sesiones/nueva" className="btn-accent">
            + Sesión de cancha
          </Link>
        )}
      </PageHeader>
      {sessions.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center">
          {/* Las fichas en una sola fila que se desliza, como en las apps. */}
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0" role="group" aria-label="Tipo">
            {kinds.map(([k, l]) => (
              <button key={k} className="chip flex-none whitespace-nowrap" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {l}
              </button>
            ))}
          </div>
          {groups.length > 1 && (
            <select className="field md:ml-auto md:w-56" id="ses-group" aria-label="Filtrar por grupo" value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">Todos los grupos</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {list.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {ordered.map((s) => (
            <li key={s.id}>
              <SessionRow s={s} groups={groups} players={players} />
            </li>
          ))}
        </ul>
      ) : sessions.length ? (
        <Empty title="No hay sesiones con ese filtro" />
      ) : (
        <Empty title="Todavía no hay sesiones">
          <Link viewTransition to="/app/sesiones/nueva" className="font-semibold text-rust">
            Armá la primera
          </Link>{" "}
          en dos minutos: de cancha, de gimnasio o las dos.
        </Empty>
      )}
    </div>
  );
}
