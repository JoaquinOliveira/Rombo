import { useState } from "react";
import { StatusBadge } from "~/components/PlayerBits";
import { Link, useRevalidator } from "react-router";
import type { Route } from "./+types/teams";
import { useAppData } from "./app-layout";
import { Empty, PageHeader } from "~/components/bits";
import { GroupForm, PlayerForm } from "~/components/TeamForms";
import { scoped } from "~/lib/scope";
import { getStore } from "~/lib/store";
import { initials, norm } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [g0, p0] = await Promise.all([store.listGroups(), store.listPlayers()]);
  const { groups, players } = await scoped({ groups: g0, players: p0 });
  return { groups, players };
}

export default function Teams({ loaderData }: Route.ComponentProps) {
  const { groups, players } = loaderData;
  const { profile } = useAppData();
  const { revalidate } = useRevalidator();
  const [adding, setAdding] = useState<"group" | "player" | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState("");
  const nq = norm(q);
  const shown = players.filter((p) => (!nq || norm(`${p.name} ${p.position}`).includes(nq)) && (!only || p.groupIds.includes(only)));
  const gById = new Map(groups.map((g) => [g.id, g]));

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-10">
      <PageHeader eyebrow="Plantel" title="Grupos y jugadores" />
      {!groups.length && !players.length && (
        <Link viewTransition to="/app/empezar" className="card tap flex items-center gap-4 ring-2 ring-orange/40">
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg font-bold">Armá tu plantel en un paso</span>
            <span className="block text-sm text-soft">Tu equipo o tus jugadores individuales, con los días y horarios que entrenan.</span>
          </span>
          <span aria-hidden="true" className="text-soft">›</span>
        </Link>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">Grupos</h2>
          {adding !== "group" && (
            <button className="btn-accent" onClick={() => setAdding("group")}>
              + Nuevo grupo
            </button>
          )}
        </div>
        {adding === "group" && (
          <div className="card mb-4">
            <GroupForm
              categories={profile.categories}
              onCancel={() => setAdding(null)}
              submit="Crear grupo"
              onSave={async (g) => {
                await getStore().saveGroup(g);
                setAdding(null);
                await revalidate();
              }}
            />
          </div>
        )}
        {groups.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => {
              const n = players.filter((p) => p.groupIds.includes(g.id)).length;
              return (
                <li key={g.id}>
                  <Link viewTransition to={`/app/grupos/${g.id}`} className="card flex items-center gap-4 hover:ring-2 hover:ring-sand">
                    <span className="grid size-12 flex-none place-items-center rounded-2xl font-display text-lg font-bold text-[#fff]" style={{ background: g.color }}>
                      {initials(g.name)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-display text-lg font-bold">{g.name}</span>
                      <span className="text-sm text-soft">{[g.category, n === 1 ? "1 jugador" : `${n} jugadores`].filter(Boolean).join(" · ")}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          adding !== "group" && <Empty title="Sin grupos todavía">Armá grupos por categoría, por puesto o como quieras (ej.: "Sub-14", "Defensores", "Lesionados") y asignales entrenamientos.</Empty>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">Jugadores</h2>
          {adding !== "player" && (
            <button className="btn-ghost" onClick={() => setAdding("player")}>
              + Agregar jugador
            </button>
          )}
        </div>
        {adding === "player" && (
          <div className="card mb-4">
            <PlayerForm
              key={formKey}
              groups={groups}
              onCancel={() => setAdding(null)}
              submit="Agregar y seguir"
              onSave={async (p) => {
                await getStore().savePlayer(p);
                setFormKey((k) => k + 1); // deja el formulario vacío para cargar el siguiente
                await revalidate();
              }}
            />
          </div>
        )}
        {players.length > 6 && (
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <input className="field sm:max-w-xs" type="search" id="players-q" placeholder="Buscar por nombre o puesto" aria-label="Buscar jugador" value={q} onChange={(e) => setQ(e.target.value)} />
            {groups.length > 1 && (
              <select className="field sm:w-auto" id="players-group" aria-label="Filtrar por grupo" value={only} onChange={(e) => setOnly(e.target.value)}>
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
        {players.length > 0 && !shown.length && <p className="rounded-2xl bg-white p-4 text-soft">Nadie coincide con “{q}”.</p>}
        {shown.length ? (
          <ul className="divide-y divide-sand rounded-2xl bg-white">
            {shown.map((p) => (
              <li key={p.id}>
                <Link viewTransition to={`/app/jugadores/${p.id}`} className="flex items-center gap-3 p-3 hover:bg-paper">
                  <span className="grid size-10 flex-none place-items-center rounded-full bg-paper-2 font-bold">{initials(p.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-semibold">
                      {p.name} <StatusBadge status={p.status} />
                    </span>
                    <span className="text-sm text-soft">{p.position || "Sin posición"}</span>
                  </span>
                  <span className="hidden flex-wrap justify-end gap-1.5 sm:flex">
                    {p.groupIds.map((id) => gById.get(id)).filter((g) => g !== undefined).map((g) => (
                      <span key={g.id} className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-[#fff]" style={{ background: g.color }}>
                        {g.name}
                      </span>
                    ))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          !players.length && adding !== "player" && <Empty title="Sin jugadores todavía">Cargalos para asignarles rutinas individuales, por ejemplo a quien vuelve de una lesión.</Empty>
        )}
      </section>
    </div>
  );
}
