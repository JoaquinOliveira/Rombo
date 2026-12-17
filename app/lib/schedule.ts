import type { Microcycle, Group, Player, ScheduleSlot, TrainingSession } from "./types";
import { addDays } from "./stats";

export const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
export const DAYS_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;
export const SLOT_KIND: Record<ScheduleSlot["kind"], string> = { field: "Cancha", gym: "Gimnasio", both: "Cancha y gimnasio" };
const TIPO: Record<ScheduleSlot["kind"], string> = { field: "cancha", gym: "gimnasio", both: "ambos" };

/** 1 = lunes … 7 = domingo, para una fecha YYYY-MM-DD. */
export function isoDay(date: string) {
  const d = new Date(`${date}T12:00:00`).getDay();
  return d === 0 ? 7 : d;
}

export function sortSlots(slots: ScheduleSlot[]) {
  return [...slots].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
}

/** De quién es el horario: un grupo o un jugador suelto. */
export interface SlotOwner {
  id: string;
  name: string;
  color: string;
  schedule: ScheduleSlot[];
  /** true si es el horario propio de un jugador (no de un grupo). */
  player?: boolean;
}

export const PLAYER_SLOT_COLOR = "#6B7280";

export interface SlotOnDay {
  date: string;
  slot: ScheduleSlot;
  group: SlotOwner;
  /** La sesión ya armada para ese grupo ese día, si hay. */
  session: TrainingSession | null;
}

/**
 * Lo que toca según los horarios entre dos fechas (inclusive), con la sesión ya armada si existe.
 * Suma los horarios propios de los jugadores sueltos (entrenan individual o vuelven de una lesión).
 */
export function slotsBetween(groups: Group[], sessions: TrainingSession[], from: string, to: string, players: Player[] = []): SlotOnDay[] {
  const out: SlotOnDay[] = [];
  const owners: SlotOwner[] = [...groups, ...players.filter((p) => p.schedule?.length).map((p) => ({ id: p.id, name: p.name, color: PLAYER_SLOT_COLOR, schedule: p.schedule, player: true }))];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = isoDay(date);
    for (const group of owners)
      for (const slot of group.schedule ?? [])
        if (slot.day === day) {
          const mine = (s: TrainingSession) => (group.player ? s.playerIds.includes(group.id) : s.groupIds.includes(group.id));
          const session =
            sessions.find((s) => s.date === date && s.kind !== "match" && mine(s) && matchesKind(s, slot.kind)) ??
            sessions.find((s) => s.date === date && s.kind !== "match" && mine(s)) ??
            null;
          out.push({ date, slot, group, session });
        }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.slot.time.localeCompare(b.slot.time));
}

function matchesKind(s: TrainingSession, kind: ScheduleSlot["kind"]) {
  const field = s.items.length > 0;
  const gym = s.gym.length > 0;
  return kind === "both" ? field && gym : kind === "gym" ? gym : field;
}

/** Link para armar la sesión de ese horario, con grupo, fecha y tipo ya puestos. */
export function newSessionHref(x: { date: string; slot: ScheduleSlot; group: SlotOwner }) {
  return `/app/sesiones/nueva?${x.group.player ? "jugador" : "grupo"}=${x.group.id}&fecha=${x.date}&tipo=${TIPO[x.slot.kind]}`;
}

/** Tipos de semana (microciclo), en el orden en que se suelen usar. */
export const CYCLES: Record<Microcycle, { name: string; hint: string; color: string; text: string }> = {
  adaptacion: { name: "Adaptación", hint: "Volver al ritmo: carga baja, técnica y movilidad.", color: "#2F6FDB", text: "#FFFFFF" },
  ajuste: { name: "Ajuste", hint: "Carga media: afinar lo táctico y corregir.", color: "#0F9F8F", text: "#FFFFFF" },
  choque: { name: "Choque", hint: "Semana de carga: la más exigente del ciclo.", color: "#E0322B", text: "#FFFFFF" },
  descarga: { name: "Descarga", hint: "Bajar el volumen para recuperar y asimilar.", color: "#8A9AA6", text: "#111111" },
  competencia: { name: "Competencia", hint: "Mantenimiento: llegar bien al partido.", color: "#F2A623", text: "#231800" },
};
export const CYCLE_KEYS = Object.keys(CYCLES) as Microcycle[];

/** Qué semana es para un grupo (por cualquier fecha de esa semana). */
export function cycleOf(group: Pick<Group, "cycle">, monday: string): Microcycle | null {
  const c = group.cycle?.[monday];
  return c && c in CYCLES ? c : null;
}
