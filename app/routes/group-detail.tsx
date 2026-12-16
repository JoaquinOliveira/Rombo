import { useState } from "react";
import { Link, useNavigate, useRevalidator } from "react-router";
import type { Route } from "./+types/group-detail";
import { useAppData } from "./app-layout";
import { BackLink } from "~/components/BackLink";
import { AlertList, Meter, Stat, WeekBars } from "~/components/Charts";
import { Fab, NewButtons, newActions } from "~/components/Fab";
import { StatusBadge } from "~/components/PlayerBits";
import { CycleCard, CycleChip, ScheduleCard } from "~/components/ScheduleBits";
import { SessionRow } from "~/components/SessionRow";
import { Block, SectionTabs, useSection, type Tab } from "~/components/Tabs";
import { GroupForm } from "~/components/TeamForms";
import { cycleOf } from "~/lib/schedule";
import { myArea } from "~/lib/store";
import { addDays, playerAlerts, playerStats, weekStart, weeklyLoads } from "~/lib/stats";
import { getStore } from "~/lib/store";
import type { TrainingSession } from "~/lib/types";
import { todayLocal } from "~/lib/util";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const store = getStore();
  const [groups, players, sessions, logs, area] = await Promise.all([store.listGroups(), store.listPlayers(), store.listSessions(), store.listLogs(), myArea()]);
  const group = groups.find((g) => g.id === params.id);
  if (!group) throw new Response("No encontrado", { status: 404 });
  return { group, groups, players, sessions, logs, area };
}

type Key = "resumen" | "cancha" | "gimnasio" | "jugadores" | "planificacion";

const isField = (s: TrainingSession) => s.kind === "match" || s.items.length > 0;
const isGym = (s: TrainingSession) => s.kind !== "match" && s.gym.length > 0;

export default function GroupDetail({ loaderData }: Route.ComponentProps) {
  const { group, groups, players, sessions, logs, area } = loaderData;
  const { profile } = useAppData();
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const today = todayLocal();

  const members = players.filter((p) => p.groupIds.includes(group.id));
  const others = players.filter((p) => !p.groupIds.includes(group.id));
  const memberIds = new Set(members.map((p) => p.id));
  const mine = sessions.filter((s) => s.groupIds.includes(group.id));
  const upcoming = (list: TrainingSession[]) => list.filter((s) => !s.date || s.date >= today).sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
  const past = (list: TrainingSession[]) => list.filter((s) => s.date && s.date < today).sort((a, b) => b.date!.localeCompare(a.date!));
  const field = mine.filter(isField);
  const gym = mine.filter(isGym);

  // Números del grupo: cumplimiento promedio, carga y a quién mirar.
  const stats = members.map((p) => ({ p, st: playerStats(p, sessions, logs, today) }));
  const withAdh = stats.filter((x) => x.st.adherence !== null);
  const adherence = withAdh.length ? Math.round(withAdh.reduce((t, x) => t + x.st.adherence!, 0) / withAdh.length) : null;
  const injured = members.filter((p) => p.status === "injured").length;
  const weeks = weeklyLoads(logs.filter((l) => memberIds.has(l.playerId)), today, 8);
  const watch = stats.flatMap(({ p, st }) => playerAlerts(st).map((a) => ({ ...a, text: `${p.name}: ${a.text}` })));
  const cycle = cycleOf(group, weekStart(today));

  const tabs: Tab<Key>[] = [
    { key: "resumen", label: "Resumen" },
    ...(area !== "gym" ? [{ key: "cancha" as const, label: "Cancha", count: upcoming(field).length || undefined }] : []),
    ...(area !== "field" ? [{ key: "gimnasio" as const, label: "Gimnasio", count: upcoming(gym).length || undefined }] : []),
    { key: "jugadores", label: "Jugadores", count: members.length },
    { key: "planificacion", label: "Planificación" },
  ];
  const tab = useSection(tabs);

  const setMember = async (id: string, on: boolean) => {
    const p = players.find((x) => x.id === id);
    if (!p) return;
    await getStore().savePlayer({ ...p, groupIds: on ? [...p.groupIds, group.id] : p.groupIds.filter((g) => g !== group.id) });
    await revalidate();
  };
  const sessionList = (list: TrainingSession[], empty: string) =>
    list.length ? (
      <ul className="flex flex-col gap-3">
        {list.map((s) => (
          <li key={s.id}>
            <SessionRow s={s} groups={groups} players={players} />
          </li>
        ))}
      </ul>
    ) : (
      <p className="rounded-2xl bg-white p-4 text-soft">{empty}</p>
    );

  return (
    <div className="mx-auto flex max-w-4xl flex-col">
      <Fab label={`Nuevo para ${group.name}`} actions={newActions(area, { grupo: group.id })} />
      <BackLink to="/app/grupos">Plantel</BackLink>
      <header className="mt-3 mb-5 flex flex-wrap items-center gap-4">
        <span className="grid size-14 flex-none place-items-center rounded-2xl font-display text-2xl font-bold text-[#fff]" style={{ background: group.color }}>
          {group.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.75rem] font-bold leading-tight [overflow-wrap:anywhere] md:text-5xl">{group.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-soft">
            {members.length === 1 ? "1 jugador" : `${members.length} jugadores`}
            {group.category && group.category !== group.name && ` · ${group.category}`}
            {cycle && <CycleChip cycle={cycle} />}
          </p>
        </div>
        <NewButtons actions={newActions(area, { grupo: group.id })} />
        <button type="button" className="btn-ghost min-h-10 px-4 text-sm" onClick={() => setEditing((x) => !x)} aria-expanded={editing}>
          {editing ? "Cerrar" : "Editar"}
        </button>
      </header>

      {editing && (
        <div className="card mb-6">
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

      <SectionTabs tabs={tabs} current={tab} label={`Secciones de ${group.name}`} />

      {tab === "resumen" && (
        <div className="flex flex-col gap-8">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="card flex flex-col gap-2">
              <Meter value={adherence} />
              <p className="text-sm text-soft">cumplimiento · 28 días</p>
            </div>
            <Stat value={members.length} label="jugadores" hint={injured ? `${injured} lesionado${injured > 1 ? "s" : ""}` : "todos disponibles"} />
            <Stat value={upcoming(mine).filter((s) => s.date && s.date <= addDays(today, 6)).length} label="sesiones" hint="próximos 7 días" />
            <Stat value={weeks[weeks.length - 1]!.sessions} label="entrenamientos hechos" hint="esta semana" />
          </div>

          <Block title="A quién mirar" hint={watch.length ? undefined : "Nadie con carga alta ni faltando mucho."}>
            {watch.length > 0 && <AlertList alerts={watch.slice(0, 6)} />}
          </Block>

          <Block
            title="Lo que viene"
            action={
              <Link viewTransition to={`/app/calendario?grupo=${group.id}&vista=semana`} className="text-sm font-semibold text-rust">
                Ver semana
              </Link>
            }
          >
            {sessionList(upcoming(mine).slice(0, 3), group.schedule.length ? "Nada armado todavía para los próximos días." : "Nada planificado. Cargá los horarios en Planificación y te avisa qué armar.")}
          </Block>

          <div className="card">
            <WeekBars weeks={weeks} label="Carga semanal del grupo" />
          </div>

          <div className="actions">
            <Link viewTransition to={`/app/avisos?grupo=${group.id}`} className="btn-ghost">
              Mandar aviso
            </Link>
            <Link viewTransition to={`/app/tests?grupo=${group.id}`} className="btn-ghost">
              Tomar tests
            </Link>
          </div>
        </div>
      )}

      {tab === "cancha" && (
        <div className="flex flex-col gap-8">
          <Block
            title="Lo que viene"
            action={
              <Link viewTransition to={`/app/sesiones/nueva?grupo=${group.id}`} className="btn-accent min-h-10 px-4 text-sm max-md:hidden">
                + Sesión de cancha
              </Link>
            }
          >
            {sessionList(upcoming(field).slice(0, 6), "No hay sesiones de cancha planificadas.")}
          </Block>
          <Block title="Lo último">{sessionList(past(field).slice(0, 6), "Todavía no hubo sesiones de cancha.")}</Block>
        </div>
      )}

      {tab === "gimnasio" && (
        <div className="flex flex-col gap-8">
          <Block
            title="Lo que viene"
            action={
              <Link viewTransition to={`/app/sesiones/nueva?tipo=gimnasio&grupo=${group.id}`} className="btn-accent min-h-10 px-4 text-sm max-md:hidden">
                + Rutina
              </Link>
            }
          >
            {sessionList(upcoming(gym).slice(0, 6), "No hay rutinas de gimnasio planificadas.")}
          </Block>
          <Block title="Lo último">{sessionList(past(gym).slice(0, 6), "Todavía no hubo rutinas de gimnasio.")}</Block>
        </div>
      )}

      {tab === "jugadores" && (
        <div className="flex flex-col gap-6">
          <ul className="divide-y divide-sand overflow-hidden rounded-2xl bg-white">
            {stats.map(({ p, st }) => (
              <li key={p.id} className="flex items-center gap-3 p-3">
                <Link viewTransition to={`/app/jugadores/${p.id}`} className="tap flex min-w-0 flex-1 items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block text-sm text-soft">{[p.position, st.adherence !== null && `${st.adherence}% cumplimiento`].filter(Boolean).join(" · ") || "Sin datos todavía"}</span>
                  </span>
                  <StatusBadge status={p.status} />
                </Link>
                <button className="btn-icon size-9" onClick={() => setMember(p.id, false)} aria-label={`Sacar a ${p.name} del grupo`}>
                  ✕
                </button>
              </li>
            ))}
            {!members.length && <li className="p-4 text-soft">El grupo no tiene jugadores.</li>}
          </ul>
          {others.length > 0 && (
            <Block title="Sumar al grupo">
              <div className="flex flex-wrap gap-2">
                {others.map((p) => (
                  <button key={p.id} className="chip" onClick={() => setMember(p.id, true)}>
                    + {p.name}
                  </button>
                ))}
              </div>
            </Block>
          )}
          <Link viewTransition to="/app/grupos" className="text-sm font-semibold text-rust">
            Cargar jugadores nuevos
          </Link>
        </div>
      )}

      {tab === "planificacion" && (
        <div className="flex flex-col gap-6">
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
        </div>
      )}
    </div>
  );
}

