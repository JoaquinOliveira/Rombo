import type { Group, ScheduleSlot, TrainingSession } from "./types";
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

export interface SlotOnDay {
  date: string;
  slot: ScheduleSlot;
  group: Group;
  /** La sesión ya armada para ese grupo ese día, si hay. */
  session: TrainingSession | null;
}

/** Lo que toca según los horarios entre dos fechas (inclusive), con la sesión ya armada si existe. */
export function slotsBetween(groups: Group[], sessions: TrainingSession[], from: string, to: string): SlotOnDay[] {
  const out: SlotOnDay[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = isoDay(date);
    for (const group of groups)
      for (const slot of group.schedule ?? [])
        if (slot.day === day) {
          const session =
            sessions.find((s) => s.date === date && s.kind !== "match" && s.groupIds.includes(group.id) && matchesKind(s, slot.kind)) ??
            sessions.find((s) => s.date === date && s.kind !== "match" && s.groupIds.includes(group.id)) ??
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
export function newSessionHref(x: { date: string; slot: ScheduleSlot; group: Group }) {
  return `/app/sesiones/nueva?grupo=${x.group.id}&fecha=${x.date}&tipo=${TIPO[x.slot.kind]}`;
}
