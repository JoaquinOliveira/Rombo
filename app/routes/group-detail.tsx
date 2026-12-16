import { useState } from "react";
import { StatusBadge } from "~/components/PlayerBits";
import { BackLink } from "~/components/BackLink";
import { todayLocal } from "~/lib/util";
import { Link, useNavigate, useRevalidator } from "react-router";
import type { Route } from "./+types/group-detail";
import { useAppData } from "./app-layout";
import { CycleCard, ScheduleCard } from "~/components/ScheduleBits";
import { SessionRow } from "~/components/SessionRow";
import { GroupForm } from "~/components/TeamForms";
import { getStore } from "~/lib/store";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [groups, players, sessions] = await Promise.all([store.listGroups(), store.listPlayers(), store.listSessions()]);
  const group = groups.find((g) => g.id === params.id);
  if (!group) throw new Response("No encontrado", { status: 404 });
  const today = todayLocal();
  const mine = sessions.filter((s) => s.groupIds.includes(group.id));
  // Lo que viene (lo más cercano primero) y después lo último que pasó.
  const upcoming = mine.filter((s) => !s.date || s.date >= today).sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
  const past = mine.filter((s) => s.date && s.date < today).sort((a, b) => b.date!.localeCompare(a.date!));
  return { group, groups, players, upcoming, past };
}

export default function GroupDetail({ loaderData }: Route.ComponentProps) {
  const { group, groups, players, upcoming, past } = loaderData;
  const { profile } = useAppData();
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const members = players.filter((p) => p.groupIds.includes(group.id));
  const others = players.filter((p) => !p.groupIds.includes(group.id));

  const setMember = async (id: string, on: boolean) => {
    const p = players.find((x) => x.id === id);
    if (!p) return;
    await getStore().savePlayer({ ...p, groupIds: on ? [...p.groupIds, group.id] : p.groupIds.filter((g) => g !== group.id) });
    await revalidate();
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <BackLink to="/app/grupos">Grupos</BackLink>
        <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="size-12 rounded-2xl" style={{ background: group.color }} />
            <div>
              <p className="eyebrow">{group.category && group.category !== group.name ? group.category : "Grupo"}</p>
              <h1 className="text-4xl font-bold md:text-5xl">{group.name}</h1>
            </div>
          </div>
          <div className="actions w-full sm:w-auto">
            <button className="btn-ghost" onClick={() => setEditing((x) => !x)}>
              Editar
            </button>
            <Link viewTransition to={`/app/avisos?grupo=${group.id}`} className="btn-ghost">
              Mandar aviso
            </Link>
            <Link viewTransition to={`/app/tests?grupo=${group.id}`} className="btn-ghost">
              Tests físicos
            </Link>
            <Link viewTransition to={`/app/sesiones/nueva?grupo=${group.id}`} className="btn-accent">
              + Sesión
            </Link>
          </div>
        </header>
      </div>

      {editing && (
        <div className="card">
          <GroupForm
            initial={group}
            categories={profile.categories}
            onCancel={() => setEditing(false)}
            onSave={async (g) => {
              await getStore().saveGroup({ ...g, id: group.id });
              setEditing(false);
              await revalidate();
            }}
          />
          <button
            className="mt-4 text-sm font-semibold text-rival hover:underline"
            onClick={async () => {
              if (!window.confirm?.(`¿Borrar el grupo ${group.name}? Los jugadores no se borran.`)) return;
              await getStore().deleteGroup(group.id);
              navigate("/app/grupos");
            }}
          >
            Borrar grupo
          </button>
        </div>
      )}

      <ScheduleCard
        slots={group.schedule}
        onChange={async (schedule) => {
          await getStore().saveGroup({ id: group.id, name: group.name, category: group.category, color: group.color, schedule });
          await revalidate();
        }}
      />

      <CycleCard
        cycle={group.cycle}
        onChange={async (cycle) => {
          await getStore().saveGroup({ id: group.id, name: group.name, category: group.category, color: group.color, cycle });
          await revalidate();
        }}
      />

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-2xl font-bold">Jugadores ({members.length})</h2>
          <ul className="divide-y divide-sand rounded-2xl bg-white">
            {members.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3">
                <Link viewTransition to={`/app/jugadores/${p.id}`} className="min-w-0 flex-1 font-semibold hover:underline">
                  {p.name} <span className="font-normal text-soft">{p.position && `· ${p.position}`}</span>
                </Link>
                <StatusBadge status={p.status} />
                <button className="btn-icon" onClick={() => setMember(p.id, false)} aria-label={`Sacar a ${p.name} del grupo`}>
                  ✕
                </button>
              </li>
            ))}
            {!members.length && <li className="p-4 text-soft">El grupo no tiene jugadores.</li>}
          </ul>
          {others.length > 0 && (
            <div className="mt-4">
              <p className="label">Sumar al grupo</p>
              <div className="flex flex-wrap gap-2">
                {others.map((p) => (
                  <button key={p.id} className="chip" onClick={() => setMember(p.id, true)}>
                    + {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Link viewTransition to="/app/grupos" className="mt-3 inline-block text-sm font-semibold text-rust">
            Cargar jugadores nuevos
          </Link>
        </section>
        <section>
          <h2 className="mb-3 text-2xl font-bold">Lo que viene</h2>
          {upcoming.length ? (
            <ul className="flex flex-col gap-3">
              {upcoming.slice(0, 4).map((s) => (
                <li key={s.id}>
                  <SessionRow s={s} groups={groups} players={players} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-white p-4 text-soft">No tiene nada planificado para los próximos días.</p>
          )}
          {past.length > 0 && (
            <>
              <h2 className="mt-8 mb-3 text-2xl font-bold">Lo último</h2>
              <ul className="flex flex-col gap-3">
                {past.slice(0, 4).map((s) => (
                  <li key={s.id}>
                    <SessionRow s={s} groups={groups} players={players} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <Link viewTransition to="/app/sesiones" className="mt-4 inline-block text-sm font-semibold text-rust">
            Ver todas las sesiones
          </Link>
        </section>
      </div>
    </div>
  );
}
