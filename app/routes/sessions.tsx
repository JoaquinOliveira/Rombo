import { useState } from "react";
import { Link } from "react-router";
import { Fab } from "~/components/Fab";
import type { Route } from "./+types/sessions";
import { Empty, PageHeader } from "~/components/bits";
import { SessionRow } from "~/components/SessionRow";
import { SessionBadges } from "~/components/GymBits";
import { cycleOf, newSessionHref, SLOT_KIND, slotsBetween } from "~/lib/schedule";
import { CycleChip } from "~/components/ScheduleBits";
import { sessionHref, VENUES } from "~/lib/session-text";
import { addDays, sessionMinutes, weekStart } from "~/lib/stats";
import { scoped } from "~/lib/scope";
import { getStore } from "~/lib/store";
import type { Group, TrainingSession } from "~/lib/types";
import { cx, todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [s0, g0, p0] = await Promise.all([store.listSessions(), store.listGroups(), store.listPlayers()]);
  const { sessions, groups, players } = await scoped({ sessions: s0, groups: g0, players: p0 });
  return { sessions, groups, players };
}

type Kind = "" | "field" | "gym" | "match";

const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const dayLabel = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return `${d}/${m}`;
};

/** Semana de lunes a domingo, con lo planificado cada día. */
function WeekView({ list, groups, all, showSlots }: { list: TrainingSession[]; groups: Group[]; all: TrainingSession[]; showSlots: Group[] | null }) {
  const today = todayLocal();
  const [start, setStart] = useState(weekStart(today));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const gById = new Map(groups.map((g) => [g.id, g]));
  const undated = list.filter((s) => !s.date);
  // Horarios fijos sin sesión armada (de hoy en adelante).
  const weekCycles = (showSlots ?? groups).flatMap((g) => {
    const c = cycleOf(g, start);
    return c ? [{ g, c }] : [];
  });
  const slots = showSlots ? slotsBetween(showSlots, all, days[0]! < today ? today : days[0]!, days[6]!).filter((x) => !x.session) : [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button className="btn-icon" aria-label="Semana anterior" onClick={() => setStart(addDays(start, -7))}>
          ←
        </button>
        <p className="min-w-40 text-center font-display text-lg font-bold">
          {dayLabel(days[0]!)} al {dayLabel(days[6]!)}
        </p>
        <button className="btn-icon" aria-label="Semana siguiente" onClick={() => setStart(addDays(start, 7))}>
          →
        </button>
        {start !== weekStart(today) && (
          <button className="text-sm font-semibold text-rust" onClick={() => setStart(weekStart(today))}>
            Esta semana
          </button>
        )}
      </div>
      {weekCycles.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Tipo de semana">
          {weekCycles.map(({ g, c }) => (
            <li key={g.id}>
              <Link viewTransition to={`/app/grupos/${g.id}#semanas`}>
                <CycleChip cycle={c} prefix={weekCycles.length > 1 || groups.length > 1 ? g.name : "Semana de"} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ol className="grid gap-2 md:grid-cols-7">
        {days.map((d, i) => {
          const items = list.filter((s) => s.date === d);
          return (
            <li key={d} className={cx("flex min-h-32 flex-col gap-2 rounded-2xl p-2", d === today ? "bg-white ring-2 ring-orange" : "bg-paper-2")}>
              <div className="flex items-center justify-between px-1">
                <p className="text-sm font-semibold">
                  {DAY_NAMES[i]} <span className="text-soft">{dayLabel(d)}</span>
                </p>
                <Link viewTransition to={`/app/sesiones/nueva?fecha=${d}`} className="grid size-7 place-items-center rounded-full text-lg font-bold text-soft hover:bg-white hover:text-ink" aria-label={`Nueva sesión el ${DAY_NAMES[i]} ${dayLabel(d)}`}>
                  +
                </Link>
              </div>
              {slots
                .filter((x) => x.date === d)
                .map((x) => (
                  <Link viewTransition
                    key={`${x.group.id}-${x.slot.time}`}
                    to={newSessionHref(x)}
                    className="rounded-xl border-2 border-dashed border-sand p-2 text-sm text-soft hover:border-soft hover:text-ink"
                  >
                    <p className="font-semibold text-ink">
                      {x.slot.time} · {x.group.name}
                    </p>
                    <p className="text-xs">{SLOT_KIND[x.slot.kind]} · por armar</p>
                  </Link>
                ))}
              {items.map((s) => (
                <Link viewTransition key={s.id} to={sessionHref(s)} className="rounded-xl bg-white p-2 text-sm shadow-sm hover:ring-2 hover:ring-sand">
                  <SessionBadges s={s} />
                  <p className="mt-1 font-semibold leading-tight">{s.kind === "match" ? `vs ${s.rival || "rival"}` : s.title || "Sesión"}</p>
                  <p className="text-xs text-soft">{s.kind === "match" ? s.result || (s.venue ? VENUES[s.venue] : "Partido") : `${sessionMinutes(s)} min`}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {s.groupIds.map((g) => gById.get(g)).filter(Boolean).map((g) => (
                      <span key={g!.id} className="size-2.5 rounded-full" style={{ background: g!.color }} title={g!.name} />
                    ))}
                  </div>
                </Link>
              ))}
            </li>
          );
        })}
      </ol>
      {undated.length > 0 && <p className="text-sm text-soft">{undated.length === 1 ? "1 sesión sin fecha" : `${undated.length} sesiones sin fecha`}: están en la vista de lista.</p>}
    </div>
  );
}

export default function Sessions({ loaderData }: Route.ComponentProps) {
  const { sessions, groups, players } = loaderData;
  const [kind, setKind] = useState<Kind>("");
  const [group, setGroup] = useState("");
  const [view, setView] = useState<"week" | "list">("list");
  const isMatch = (s: TrainingSession) => s.kind === "match";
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
    <div>
      <Fab label="Nueva" actions={[{ to: "/app/sesiones/nueva", label: "Sesión de cancha", hint: "Ejercicios, minutos y objetivo" }, { to: "/app/sesiones/nueva?tipo=gimnasio", label: "Rutina de gimnasio", hint: "Series, repeticiones y carga" }, { to: "/app/partidos/nuevo", label: "Partido", hint: "Rival, convocados y resultado" }]} />
      <PageHeader eyebrow="Planificación" title="Sesiones" fab>
        <Link viewTransition to="/app/partidos/nuevo" className="btn-ghost">
          + Partido
        </Link>
        <Link viewTransition to="/app/sesiones/nueva?tipo=gimnasio" className="btn-ghost">
          + Gimnasio
        </Link>
        <Link viewTransition to="/app/sesiones/nueva" className="btn-accent">
          + Sesión de cancha
        </Link>
      </PageHeader>
      {sessions.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <div className="mr-2 grid grid-cols-2 rounded-xl bg-paper-2 p-1" role="tablist" aria-label="Vista">
            {(
              [
                ["week", "Semana"],
                ["list", "Lista"],
              ] as const
            ).map(([v, l]) => (
              <button key={v} role="tab" aria-selected={view === v} className={cx("rounded-lg px-3 py-1.5 text-sm font-semibold", view === v ? "bg-white shadow-sm" : "text-soft")} onClick={() => setView(v)}>
                {l}
              </button>
            ))}
          </div>
          {(
            [
              ["", "Todas"],
              ["field", "Con cancha"],
              ["gym", "Con gimnasio"],
              ["match", "Partidos"],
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
      {sessions.length > 0 && view === "week" ? (
        <WeekView list={list} groups={groups} all={sessions} showSlots={kind === "" ? groups.filter((g) => !group || g.id === group) : null} />
      ) : list.length ? (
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
