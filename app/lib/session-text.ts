import { PHASES } from "./catalog";
import { gymById, routineMinutes } from "./gym";
import type { Exercise, Group, Player, RoutineItem, SessionItem } from "./types";
import { formatDate } from "./util";

interface TextSession {
  title: string;
  category: string;
  goal: string;
  date: string | null;
  items: SessionItem[];
  gym: RoutineItem[];
  period: string;
  groupIds: string[];
  playerIds: string[];
}

/** Nombres de los grupos y jugadores a los que va dirigido el entrenamiento. */
export function assigneeNames(s: Pick<TextSession, "groupIds" | "playerIds">, groups: Group[], players: Player[]) {
  return [
    ...groups.filter((g) => s.groupIds.includes(g.id)).map((g) => g.name),
    ...players.filter((p) => s.playerIds.includes(p.id)).map((p) => p.name),
  ];
}

/** Texto listo para pegar en WhatsApp. */
export function sessionText(s: TextSession, byId: Map<string, Exercise>, groups: Group[] = [], players: Player[] = []) {
  const field = s.items.reduce((t, i) => t + i.minutes, 0);
  const gym = routineMinutes(s.gym);
  const who = assigneeNames(s, groups, players);
  const head = [
    [s.title || "Entrenamiento", formatDate(s.date)].filter(Boolean).join(" · "),
    who.length ? `Para: ${who.join(", ")}` : "",
    s.category && `Categoría: ${s.category}`,
    s.goal && `Objetivo: ${s.goal}`,
    [s.items.length && `Cancha ${field} min`, s.gym.length && `Gimnasio ~${gym} min`].filter(Boolean).join(" + "),
  ].filter(Boolean);

  const parts: string[] = [head.join("\n")];
  if (s.items.length) {
    const body = s.items.map((it, i) => {
      const e = byId.get(it.exerciseId);
      if (!e) return `${i + 1}. (ejercicio borrado) · ${it.minutes} min`;
      const lines = [`${i + 1}. ${e.title} · ${it.minutes} min (${PHASES[e.phase].name})`];
      if (e.steps.length) lines.push(`   ${e.steps.slice(0, 2).join(" ")}`);
      if (e.materials) lines.push(`   Materiales: ${e.materials}`);
      return lines.join("\n");
    });
    parts.push(`*CANCHA*\n${body.join("\n\n")}`);
  }
  if (s.gym.length) {
    const body = s.gym.map((it, i) => {
      const e = gymById.get(it.exerciseId);
      if (!e) return `${i + 1}. (ejercicio borrado)`;
      return `${i + 1}. ${e.title}: ${it.sets} x ${it.reps}${it.load && it.load !== "—" ? ` · ${it.load}` : ""} · pausa ${e.rest} s`;
    });
    parts.push(`*GIMNASIO*${s.period ? ` (${s.period})` : ""}\n${body.join("\n")}`);
  }
  return parts.join("\n\n");
}

/** A dónde lleva tocar una sesión: los partidos tienen su propia pantalla. */
export const sessionHref = (s: { id: string; kind?: string }) => (s.kind === "match" ? `/app/partidos/${s.id}` : `/app/sesiones/${s.id}`);

export const VENUES = { local: "Local", visitante: "Visitante", neutral: "Cancha neutral" } as const;

/** "vs Rival FC · 2-1". */
export function matchLine(s: { rival: string; venue: string; result: string }) {
  return [`vs ${s.rival || "rival a definir"}`, s.venue ? VENUES[s.venue as keyof typeof VENUES] : "", s.result].filter(Boolean).join(" · ");
}

/** Ganado, empatado o perdido, a partir de "2-1". */
export function matchOutcome(result: string): "G" | "E" | "P" | null {
  const m = result.match(/^(\d+)\s*-\s*(\d+)$/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a > b ? "G" : a === b ? "E" : "P";
}
