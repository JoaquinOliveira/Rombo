import { getStore, inClub, myArea, type Area } from "./store";
import type { Group, Player, ScheduleSlot, TrainingSession } from "./types";

// Qué ve el entrenador cuando está en un club: lo suyo (por defecto) o todo el club.
const KEY = "rombo.scope";
export type Scope = "mine" | "club";

export function getScope(): Scope {
  try {
    return localStorage.getItem(KEY) === "club" ? "club" : "mine";
  } catch {
    return "mine";
  }
}
export function setScope(s: Scope) {
  try {
    localStorage.setItem(KEY, s);
  } catch {}
}

/** Lo propio: mis grupos, los jugadores míos o de mis grupos y las sesiones mías o para ellos. */
export function onlyMine<T extends { sessions?: TrainingSession[]; groups?: Group[]; players?: Player[] }>(data: T, me: string): T {
  const groups = data.groups?.filter((g) => g.ownerId === me);
  const gIds = new Set((data.groups ?? []).filter((g) => g.ownerId === me).map((g) => g.id));
  const players = data.players?.filter((p) => p.ownerId === me || p.groupIds.some((g) => gIds.has(g)));
  const pIds = new Set(players?.map((p) => p.id));
  const sessions = data.sessions?.filter((s) => s.ownerId === me || s.groupIds.some((g) => gIds.has(g)) || s.playerIds.some((p) => pIds.has(p)));
  return { ...data, ...(groups && { groups }), ...(players && { players }), ...(sessions && { sessions }) };
}

/** Aplica el alcance elegido a lo que lee una pantalla. */
export async function scoped<T extends { sessions?: TrainingSession[]; groups?: Group[]; players?: Player[] }>(data: T): Promise<T> {
  if (getScope() === "club" || !(await inClub())) return data;
  const me = (await getStore().getUser())?.id;
  return me ? onlyMine(data, me) : data;
}

/** ¿Esta sesión le toca a un entrenador de esta área? Los partidos son de cancha; una sesión vacía, de todos. */
export function sessionInArea(s: TrainingSession, area: Area) {
  if (area === "both") return true;
  if (s.kind === "match") return area === "field";
  if (!s.items.length && !s.gym.length) return true;
  return area === "gym" ? s.gym.length > 0 : s.items.length > 0;
}
export const slotInArea = (kind: ScheduleSlot["kind"], area: Area) => area === "both" || kind === "both" || kind === area;

/** Deja solo lo del área del entrenador (cancha, gimnasio o ambos): sesiones y horarios. */
export async function inArea<T extends { sessions?: TrainingSession[]; groups?: Group[]; players?: Player[] }>(data: T): Promise<T & { area: Area }> {
  const area = await myArea();
  if (area === "both") return { ...data, area };
  return {
    ...data,
    area,
    ...(data.sessions && { sessions: data.sessions.filter((s) => sessionInArea(s, area)) }),
    ...(data.groups && { groups: data.groups.map((g) => ({ ...g, schedule: g.schedule.filter((x) => slotInArea(x.kind, area)) })) }),
    ...(data.players && { players: data.players.map((p) => ({ ...p, schedule: (p.schedule ?? []).filter((x) => slotInArea(x.kind, area)) })) }),
  };
}
