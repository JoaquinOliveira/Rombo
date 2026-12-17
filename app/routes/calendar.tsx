import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/calendar";
import { Fab, NewButtons, newActions } from "~/components/Fab";
import { CycleChip } from "~/components/ScheduleBits";
import { CYCLES, cycleOf, newSessionHref, SLOT_KIND, slotsBetween, type SlotOnDay } from "~/lib/schedule";
import { inArea, scoped } from "~/lib/scope";
import { matchLine, sessionHref } from "~/lib/session-text";
import { addDays, sessionMinutes, weekStart } from "~/lib/stats";
import { getStore } from "~/lib/store";
import type { Group, Player, TrainingSession } from "~/lib/types";
import { cx, todayLocal } from "~/lib/util";

export async function clientLoader() {
  const store = getStore();
  const [s0, g0, p0] = await Promise.all([store.listSessions(), store.listGroups(), store.listPlayers()]);
  return inArea(await scoped({ sessions: s0, groups: g0, players: p0 }));
}

export function meta() {
  return [{ title: "Calendario · Rombo" }];
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];
const WEEKDAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const dayNum = (iso: string) => Number(iso.slice(8, 10));
const longDay = (iso: string) => {
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, dayNum(iso));
  return `${WEEKDAY_NAMES[(d.getDay() + 6) % 7]} ${dayNum(iso)} de ${MONTHS[d.getMonth()]}`;
};

type Kind = "field" | "gym" | "match";
const KIND_COLOR: Record<Kind, string> = { field: "var(--color-pitch)", gym: "var(--color-ink)", match: "#D9480F" };
const KIND_LABEL: Record<Kind, string> = { field: "Cancha", gym: "Gimnasio", match: "Partido" };
const kindsOf = (s: TrainingSession): Kind[] => (s.kind === "match" ? ["match"] : [...(s.items.length ? (["field"] as const) : []), ...(s.gym.length ? (["gym"] as const) : [])]);

/** Una cosa del día: una sesión armada, o un horario fijo que todavía no tiene sesión. */
type Entry = { time: string; session: TrainingSession | null; slot: SlotOnDay | null };

function entriesFor(date: string, sessions: TrainingSession[], slots: SlotOnDay[], today: string): Entry[] {
  const daySlots = slots.filter((x) => x.date === date);
  const used = new Set(daySlots.map((x) => x.session?.id).filter(Boolean));
  const out: Entry[] = daySlots.filter((x) => x.session || date >= today).map((x) => ({ time: x.slot.time, session: x.session, slot: x }));
  for (const s of sessions) if (s.date === date && !used.has(s.id)) out.push({ time: "", session: s, slot: null });
  return out.sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
}

export default function Calendar({ loaderData }: Route.ComponentProps) {
  const { sessions: all, groups, players, area } = loaderData;
  const today = todayLocal();
  const [sp, setSp] = useSearchParams();
  const selected = /^\d{4}-\d{2}-\d{2}$/.test(sp.get("dia") ?? "") ? sp.get("dia")! : today;
  const view = sp.get("vista") === "semana" ? "week" : "month";
  const groupId = groups.some((g) => g.id === sp.get("grupo")) ? sp.get("grupo")! : "";
  const month = /^\d{4}-\d{2}$/.test(sp.get("mes") ?? "") ? sp.get("mes")! : selected.slice(0, 7);

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    setSp(next, { replace: true, preventScrollReset: true });
  };

  // Solo lo del grupo elegido (sus sesiones y las de sus jugadores).
  const group = groups.find((g) => g.id === groupId) ?? null;
  const members = new Set(group ? players.filter((p) => p.groupIds.includes(group.id)).map((p) => p.id) : []);
  const sessions = group ? all.filter((s) => s.groupIds.includes(group.id) || s.playerIds.some((id) => members.has(id))) : all;
  const shownGroups = group ? [group] : groups;

  // Grilla del mes: de lunes a domingo, semanas completas.
  const first = `${month}-01`;
  const gridStart = weekStart(first);
  const nextMonth = addDays(first, 32).slice(0, 7);
  const weeks: string[] = [];
  for (let w = gridStart; w.slice(0, 7) <= month && weeks.length < 6; w = addDays(w, 7)) weeks.push(w);
  const weekFrom = weekStart(selected);
  const range = view === "month" ? [gridStart, addDays(weeks[weeks.length - 1]!, 6)] : [weekFrom, addDays(weekFrom, 6)];
  const slots = slotsBetween(shownGroups, all, range[0]!, range[1]!, group ? players.filter((p) => members.has(p.id)) : players);

  const monthLabel = `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
  const shift = (n: number) => {
    if (view === "month") {
      const m = n > 0 ? nextMonth : addDays(first, -1).slice(0, 7);
      set({ mes: m, dia: m === today.slice(0, 7) ? today : `${m}-01` });
    } else {
      const d = addDays(selected, n * 7);
      set({ dia: d, mes: d.slice(0, 7) });
    }
  };
  const cyclesOfWeek = (monday: string) => shownGroups.flatMap((g) => (cycleOf(g, monday) ? [{ g, c: cycleOf(g, monday)! }] : []));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Fab label={`Nuevo · ${longDay(selected)}`} actions={newActions(area, { fecha: selected, grupo: group?.id })} />

      <div className="flex items-center gap-2">
        <h1 className="min-w-0 flex-1 truncate font-display text-2xl font-bold leading-none sm:text-[1.75rem] md:text-4xl">{view === "month" ? monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1) : `Semana del ${dayNum(weekFrom)}`}</h1>
        {selected !== today && (
          <button type="button" className="tap rounded-full bg-paper-2 px-3 py-2 text-sm font-semibold" onClick={() => set({ dia: today, mes: today.slice(0, 7) })}>
            Hoy
          </button>
        )}
        <button type="button" className="btn-icon tap" aria-label={view === "month" ? "Mes anterior" : "Semana anterior"} onClick={() => shift(-1)} data-swipe="prev" data-nav="back">
          ‹
        </button>
        <button type="button" className="btn-icon tap" aria-label={view === "month" ? "Mes siguiente" : "Semana siguiente"} onClick={() => shift(1)} data-swipe="next" data-nav="forward">
          ›
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="grid grid-cols-2 rounded-xl bg-paper-2 p-1" role="tablist" aria-label="Vista">
          {(
            [
              ["month", "Mes"],
              ["week", "Semana"],
            ] as const
          ).map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} className={cx("tap rounded-lg px-4 py-1.5 text-sm font-semibold", view === v ? "seg-on shadow-sm" : "text-soft")} onClick={() => set({ vista: v === "week" ? "semana" : null })}>
              {l}
            </button>
          ))}
        </div>
        {groups.length > 1 && (
          <div className="-mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
            {[{ id: "", name: "Todos", color: "" } as Pick<Group, "id" | "name" | "color">, ...groups].map((g) => (
              <button key={g.id || "all"} type="button" className="chip flex-none" aria-pressed={groupId === g.id} onClick={() => set({ grupo: g.id || null })}>
                {g.color && <span className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: g.color }} />}
                {g.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="hidden items-center gap-3 md:flex">
        <span className="text-sm text-soft">Para el {longDay(selected).toLowerCase()}:</span>
        <NewButtons actions={newActions(area, { fecha: selected, grupo: group?.id })} />
      </div>

      {view === "month" ? (
        <section className="card p-3 md:p-4" data-swipe-zone aria-label={`Calendario de ${monthLabel}`}>
          <div className="grid grid-cols-[6px_repeat(7,1fr)] gap-x-1 pb-1 text-center text-xs font-semibold text-mute">
            <span />
            {WEEKDAYS.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          {weeks.map((w) => {
            const cyc = cyclesOfWeek(w);
            return (
              <div key={w} className="grid grid-cols-[6px_repeat(7,1fr)] gap-x-1">
                <span className="my-1 flex flex-col gap-0.5 overflow-hidden rounded-full" title={cyc.map(({ g, c }) => `${g.name}: ${CYCLES[c].name}`).join(" · ")}>
                  {cyc.map(({ g, c }) => (
                    <span key={g.id} className="flex-1" style={{ background: CYCLES[c].color }} />
                  ))}
                </span>
                {Array.from({ length: 7 }, (_, i) => {
                  const d = addDays(w, i);
                  const inMonth = d.slice(0, 7) === month;
                  const daySessions = sessions.filter((s) => s.date === d);
                  const kinds = [...new Set(daySessions.flatMap(kindsOf))];
                  const pending = d >= today && slots.some((x) => x.date === d && !x.session);
                  const isSel = d === selected;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => set({ dia: d, mes: d.slice(0, 7) })}
                      aria-label={`${longDay(d)}${kinds.length ? `: ${kinds.map((k) => KIND_LABEL[k]).join(", ")}` : ""}${pending ? ", hay algo por armar" : ""}`}
                      aria-pressed={isSel}
                      className={cx("tap flex aspect-square min-h-11 flex-col items-center justify-center gap-1 rounded-xl md:aspect-auto md:h-16", isSel ? "bg-ink text-paper" : d === today ? "bg-orange/15" : "", !inMonth && !isSel && "opacity-35")}
                    >
                      <span className={cx("text-sm font-semibold leading-none md:text-base", d === today && !isSel && "text-rust")}>{dayNum(d)}</span>
                      <span className="flex h-1.5 items-center gap-0.5">
                        {kinds.map((k) => (
                          <span key={k} className="size-1.5 rounded-full" style={{ background: isSel && k === "gym" ? "var(--color-paper)" : KIND_COLOR[k] }} />
                        ))}
                        {pending && <span className={cx("size-1.5 rounded-full border", isSel ? "border-paper" : "border-soft")} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-sand pt-3 text-xs text-soft">
            {(Object.keys(KIND_LABEL) as Kind[]).filter((k) => area === "both" || (area === "gym" ? k === "gym" : k !== "gym")).map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: KIND_COLOR[k] }} />
                {KIND_LABEL[k]}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full border border-soft" />
              Por armar
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-3 w-1 rounded-full bg-[#E0322B]" />
              Tipo de semana
            </li>
          </ul>
        </section>
      ) : (
        <WeekStrip from={weekFrom} selected={selected} today={today} sessions={sessions} slots={slots} onPick={(d) => set({ dia: d, mes: d.slice(0, 7) })} />
      )}

      {cyclesOfWeek(weekFrom).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-soft">
          {view === "month" ? `Semana del ${dayNum(weekFrom)}:` : "Esta semana es de"}
          {cyclesOfWeek(weekFrom).map(({ g, c }) => (
            <Link viewTransition key={g.id} to={`/app/grupos/${g.id}?ver=planificacion`}>
              <CycleChip cycle={c} prefix={shownGroups.length > 1 ? g.name : undefined} />
            </Link>
          ))}
        </div>
      )}

      {view === "month" ? (
        <DayAgenda date={selected} today={today} entries={entriesFor(selected, sessions, slots, today)} groups={groups} players={players} />
      ) : (
        Array.from({ length: 7 }, (_, i) => addDays(weekFrom, i)).map((d) => <DayAgenda key={d} date={d} today={today} entries={entriesFor(d, sessions, slots, today)} groups={groups} players={players} compact />)
      )}
    </div>
  );
}

/** La semana en una tira: el día, su número y los puntos de lo que hay. */
function WeekStrip({ from, selected, today, sessions, slots, onPick }: { from: string; selected: string; today: string; sessions: TrainingSession[]; slots: SlotOnDay[]; onPick: (d: string) => void }) {
  return (
    <div className="card grid grid-cols-7 gap-1 p-2" data-swipe-zone>
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(from, i);
        const kinds = [...new Set(sessions.filter((s) => s.date === d).flatMap(kindsOf))];
        const pending = d >= today && slots.some((x) => x.date === d && !x.session);
        return (
          <a key={d} href={`#dia-${d}`} onClick={() => onPick(d)} className={cx("tap flex flex-col items-center gap-1 rounded-xl py-2", d === selected ? "bg-ink text-paper" : d === today ? "bg-orange/15" : "")}>
            <span className="text-[11px] font-semibold uppercase opacity-70">{WEEKDAYS[i]}</span>
            <span className="text-lg font-bold leading-none">{dayNum(d)}</span>
            <span className="flex h-1.5 gap-0.5">
              {kinds.map((k) => (
                <span key={k} className="size-1.5 rounded-full" style={{ background: d === selected && k === "gym" ? "var(--color-paper)" : KIND_COLOR[k] }} />
              ))}
              {pending && <span className="size-1.5 rounded-full border border-current opacity-60" />}
            </span>
          </a>
        );
      })}
    </div>
  );
}

/** Lo de un día: horarios y sesiones, cada uno con lo que se puede hacer. */
function DayAgenda({ date, today, entries, groups, players, compact = false }: { date: string; today: string; entries: Entry[]; groups: Group[]; players: Player[]; compact?: boolean }) {
  if (compact && !entries.length) return null;
  return (
    <section className="flex flex-col gap-2" id={`dia-${date}`} aria-label={longDay(date)}>
      <h2 className={cx("flex items-baseline gap-2 font-display font-bold", compact ? "text-lg" : "text-xl")}>
        {date === today ? "Hoy" : date === addDays(today, 1) ? "Mañana" : longDay(date)}
        {(date === today || date === addDays(today, 1)) && <span className="text-sm font-medium text-soft">{longDay(date)}</span>}
      </h2>
      {entries.length ? (
        <ul className="flex flex-col gap-2">
          {entries.map((e, i) => (
            <li key={e.session?.id ?? `${e.slot!.group.id}-${e.time}-${i}`}>
              <EntryCard e={e} date={date} today={today} groups={groups} players={players} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-paper-2 p-4 text-sm text-soft">{date < today ? "No hubo nada este día." : "Día libre. Con el + de abajo armás algo para este día."}</p>
      )}
    </section>
  );
}

function EntryCard({ e, date, today, groups, players }: { e: Entry; date: string; today: string; groups: Group[]; players: Player[] }) {
  const s = e.session;
  if (!s) {
    const x = e.slot!;
    return (
      <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-sand bg-paper p-3">
        <span className="w-14 flex-none text-center font-display font-bold">{e.time}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{x.group.name}</span>
          <span className="block text-sm text-soft">{x.group.player ? "Individual · " : ""}{SLOT_KIND[x.slot.kind]} · por armar</span>
        </span>
        <Link viewTransition to={newSessionHref(x)} className="btn-accent tap flex-none px-4 py-2 text-sm">
          Armar
        </Link>
      </div>
    );
  }
  const kinds = kindsOf(s);
  const who = [...s.groupIds.map((id) => groups.find((g) => g.id === id)?.name), ...(s.playerIds.length ? [s.playerIds.length === 1 ? players.find((p) => p.id === s.playerIds[0])?.name : `${s.playerIds.length} jugadores`] : [])].filter(Boolean);
  const mins = s.kind === "match" ? 0 : sessionMinutes(s);
  const canTake = s.kind !== "match" && date <= today;
  return (
    <div className="card tap flex items-stretch gap-3 p-0">
      <Link viewTransition to={sessionHref(s)} className="flex min-w-0 flex-1 items-center gap-3 p-3">
        <span className="flex w-14 flex-none flex-col items-center gap-1">
          <span className="font-display font-bold">{e.time || "—"}</span>
          <span className="flex gap-0.5">
            {kinds.map((k) => (
              <span key={k} className="h-1.5 w-3 rounded-full" style={{ background: KIND_COLOR[k] }} />
            ))}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{s.kind === "match" ? matchLine(s) : s.title || "Sesión sin nombre"}</span>
          <span className="block truncate text-sm text-soft">{[kinds.map((k) => KIND_LABEL[k]).join(" + "), who.join(", "), mins ? `${mins} min` : ""].filter(Boolean).join(" · ")}</span>
        </span>
      </Link>
      {canTake && (
        <Link viewTransition to={`/app/sesiones/${s.id}/asistencia`} className="flex flex-none items-center border-l border-sand px-3 text-sm font-semibold text-rust">
          Asistencia
        </Link>
      )}
    </div>
  );
}
