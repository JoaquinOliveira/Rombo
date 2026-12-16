import { getStore, inClub } from "./store";
import type { Group, Player, TrainingSession } from "./types";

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
