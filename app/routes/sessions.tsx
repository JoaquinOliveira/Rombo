import { useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/sessions";
import { Empty, PageHeader } from "~/components/bits";
import { SessionRow } from "~/components/SessionRow";
import { getStore } from "~/lib/store";

export async function clientLoader() {
  const store = getStore();
  const [sessions, groups, players] = await Promise.all([store.listSessions(), store.listGroups(), store.listPlayers()]);
  return { sessions, groups, players };
}

type Kind = "" | "field" | "gym";

export default function Sessions({ loaderData }: Route.ComponentProps) {
  const { sessions, groups, players } = loaderData;
  const [kind, setKind] = useState<Kind>("");
  const [group, setGroup] = useState("");
  const list = sessions.filter((s) => (kind !== "field" || s.items.length > 0) && (kind !== "gym" || s.gym.length > 0) && (!group || s.groupIds.includes(group)));
  return (
    <div>
      <PageHeader eyebrow="Planificación" title="Sesiones">
        <Link to="/app/sesiones/nueva?tipo=gimnasio" className="btn-ghost">
          + Rutina de gimnasio
        </Link>
        <Link to="/app/sesiones/nueva" className="btn-accent">
          + Sesión de cancha
        </Link>
      </PageHeader>
      {sessions.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {(
            [
              ["", "Todas"],
              ["field", "Con cancha"],
              ["gym", "Con gimnasio"],
            ] as [Kind, string][]
          ).map(([k, l]) => (
            <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {l}
            </button>
          ))}
          {groups.length > 0 && (
            <select className="field ml-auto w-auto" id="ses-group" aria-label="Filtrar por grupo" value={group} onChange={(e) => setGroup(e.target.value)}>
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
          {list.map((s) => (
            <li key={s.id}>
              <SessionRow s={s} groups={groups} players={players} />
            </li>
          ))}
        </ul>
      ) : sessions.length ? (
        <Empty title="No hay sesiones con ese filtro" />
      ) : (
        <Empty title="Todavía no hay sesiones">
          <Link to="/app/sesiones/nueva" className="font-semibold text-rust">
            Armá la primera
          </Link>{" "}
          en dos minutos: de cancha, de gimnasio o las dos.
        </Empty>
      )}
    </div>
  );
}
